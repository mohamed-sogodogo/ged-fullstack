import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl, SafeHtml } from '@angular/platform-browser';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzCollapseModule } from 'ng-zorro-antd/collapse';
import { NzOutletModule } from 'ng-zorro-antd/core/outlet';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzProgressModule } from 'ng-zorro-antd/progress';
import { NzResultModule } from 'ng-zorro-antd/result';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzTypographyModule } from 'ng-zorro-antd/typography';

@Component({
  selector: 'app-documents-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    NzModalModule,
    NzButtonModule,
    NzIconModule,
    NzSpaceModule,
    NzAvatarModule,
    NzTypographyModule,
    NzBadgeModule,
    NzSpinModule,
    NzProgressModule,
    NzCollapseModule,
    NzCardModule,
    NzResultModule,
    NzDescriptionsModule,
  ],
  templateUrl: './documents-preview.component.html',
  styleUrls: ['./documents-preview.component.css'],
})
export class DocumentsPreviewComponent implements OnInit, OnDestroy, OnChanges {
  @Input() isVisible = false;
  @Input() file: File | null = null;
  @Input() fileName = '';
  @Input() fileType = '';
  @Input() fileSize = 0;
  @Output() close = new EventEmitter<void>();

  officeFeatures: string[] = [
    'Navigation complète',
    'Zoom intégré',
    'Recherche dans le document',
  ];
  isLoading = false;
  hasError = false;
  errorMessage = '';
  errorDetails = '';
  canRetry = false;
  documentUrl: SafeResourceUrl | null = '';
  zoom = 1;
  rotation = 0;
  isPdf = false;
  isOfficeDocument = false;
  isImage = false;
  isTextDocument = false;
  showOfficeInfo = false;
  isFullscreen = false;
  showFloatingToolbar = false;
  showZoomIndicator = false;
  loadingProgress = 0;
  loadingMessage = 'Initialisation...';
  wordContent: SafeHtml | null = null;
  excelSheets: { name: string; html: string }[] = [];
  currentExcelSheet = 0;
  pptSlides: { title: string; content: string[]; slideNumber: number }[] = [];
  currentSlide = 0;

  // référence Math pour le template
  Math = Math;

  private toolbarTimer: ReturnType<typeof setTimeout> | null = null;
  private zoomTimer: ReturnType<typeof setTimeout> | null = null;
  private cdr = inject(ChangeDetectorRef);
  // Référence stable pour pouvoir retirer le listener dans ngOnDestroy
  private readonly onFullscreenChangeBound = this.onFullscreenChange.bind(this);

  private readonly officeTypes = {
    'application/msword': 'word',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      'word',
    'application/vnd.ms-excel': 'excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      'excel',
    'application/vnd.ms-powerpoint': 'powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      'powerpoint',
  };

  constructor(private sanitizer: DomSanitizer) {}

  @HostListener('document:keydown', ['$event'])
  handleKeyboardShortcuts(event: KeyboardEvent): void {
    if (!this.isVisible) return;
    switch (event.key) {
      case 'Escape':
        this.closePreview();
        break;
      case 'F11':
        event.preventDefault();
        this.toggleFullscreen();
        break;
      case '+':
      case '=':
        if (event.ctrlKey && this.isPdf) {
          event.preventDefault();
          this.zoomIn();
        }
        break;
      case '-':
        if (event.ctrlKey && this.isPdf) {
          event.preventDefault();
          this.zoomOut();
        }
        break;
      case '0':
        if (event.ctrlKey && this.isPdf) {
          event.preventDefault();
          this.resetZoom();
        }
        break;
      case 'd':
        if (event.ctrlKey) {
          event.preventDefault();
          this.downloadFile();
        }
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        if (this.pptSlides.length > 0) {
          event.preventDefault();
          this.nextSlide();
        }
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        if (this.pptSlides.length > 0) {
          event.preventDefault();
          this.prevSlide();
        }
        break;
    }
  }

  ngOnInit(): void {
    document.addEventListener('fullscreenchange', this.onFullscreenChangeBound);
  }

  ngOnDestroy(): void {
    document.removeEventListener('fullscreenchange', this.onFullscreenChangeBound);
    this.cleanupUrl();
    this.clearTimers();
  }

  ngOnChanges(): void {
    if (this.isVisible && this.file) {
      this.loadDocument();
    } else {
      this.cleanupUrl();
      this.resetState();
    }
  }

  private clearTimers(): void {
    if (this.toolbarTimer) {
      clearTimeout(this.toolbarTimer);
    }
    if (this.zoomTimer) {
      clearTimeout(this.zoomTimer);
    }
  }

  private resetState(): void {
  this.isPdf = false;
  this.isOfficeDocument = false;
  this.isImage = false;
  this.isTextDocument = false;
  this.hasError = false;
  this.canRetry = false;
  this.errorMessage = '';
  this.documentUrl = '';
  this.wordContent = null;
  this.excelSheets = [];
  this.currentExcelSheet = 0;
  this.pptSlides = [];
  this.currentSlide = 0;

  this.zoom = 1;
  this.rotation = 0;
  this.isFullscreen = false;
  this.showFloatingToolbar = false;
  this.showZoomIndicator = false;
  this.showOfficeInfo = false;
  this.loadingProgress = 0;
  this.clearTimers();
}

  private onFullscreenChange(): void {
    this.isFullscreen = !!document.fullscreenElement;
    this.cdr.markForCheck();
  }

  onMouseMove(): void {
    if (this.isFullscreen) {
      this.showFloatingToolbar = true;
      this.clearTimers();
      this.toolbarTimer = setTimeout(() => {
        this.showFloatingToolbar = false;
        this.cdr.markForCheck();
      }, 3000);
    }
  }

  onMouseLeave(): void {
    if (this.isFullscreen) {
      this.clearTimers();
      this.toolbarTimer = setTimeout(() => {
        this.showFloatingToolbar = false;
        this.cdr.markForCheck();
      }, 1000);
    }
  }

  private loadDocument(): void {
    if (!this.file) return;

    this.isLoading = true;
    this.hasError = false;
    this.errorMessage = '';
    this.errorDetails = '';
    this.canRetry = false;
    this.zoom = 1;
    this.rotation = 0;
    this.showOfficeInfo = false;
    this.loadingProgress = 0;

    // Déterminer le type de document
    this.isPdf = this.file.type === 'application/pdf';
    this.isOfficeDocument = this.fileType in this.officeTypes;
    this.isImage = this.file.type.startsWith('image/');
    this.isTextDocument = this.file.type === 'text/plain' || 
                          this.file.type === 'application/xml' || 
                          this.file.type === 'text/xml';

    if (this.isPdf) {
      this.loadPdf();
    } else if (this.isOfficeDocument) {
      this.loadOfficeDocument();
    } else if (this.isImage) {
      this.loadImage();
    } else if (this.isTextDocument) {
      this.loadTextDocument();
    } else {
      this.isLoading = false;
    }
  }

  private loadPdf(): void {
    try {
      this.loadingMessage = 'Chargement du PDF...';
      this.simulateProgress();

      this.cleanupUrl();
      const blobUrl =
        URL.createObjectURL(this.file!) +
        '#toolbar=1&navpanes=1&scrollbar=1&view=FitH';
      this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
    } catch (error) {
      this.isLoading = false;
      this.hasError = true;
      this.errorMessage = 'Erreur lors du chargement du PDF';
      this.errorDetails =
        error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
      this.cdr.markForCheck();
    }
  }

  private loadImage(): void {
    try {
      this.loadingMessage = 'Chargement de l\'image...';
      this.simulateProgress();

      this.cleanupUrl();
      const blobUrl = URL.createObjectURL(this.file!);
      this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
    } catch (error) {
      this.isLoading = false;
      this.hasError = true;
      this.errorMessage = "Erreur lors du chargement de l'image";
      this.errorDetails = error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
      this.cdr.markForCheck();
    }
  }

  private async loadOfficeDocument(): Promise<void> {
    try {
      this.loadingMessage = 'Conversion du document Office...';
      this.simulateProgress();

      const officeType = this.officeTypes[this.fileType as keyof typeof this.officeTypes];

      if (officeType === 'word') {
        await this.loadWordDocument();
      } else if (officeType === 'excel') {
        await this.loadExcelDocument();
      } else if (officeType === 'powerpoint') {
        await this.loadPowerPointDocument();
      } else {
        this.isLoading = false;
      }
    } catch (error) {
      this.isLoading = false;
      this.hasError = true;
      this.errorMessage = 'Erreur lors du chargement du document Office';
      this.errorDetails =
        error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
      this.cdr.markForCheck();
    }
  }

  private async loadWordDocument(): Promise<void> {
    try {
      const arrayBuffer = await this.file!.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });

      const styles = `
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 2rem; background: #f8fafc; }
          .word-content { background: white; padding: 2rem; border-radius: 8px; max-width: 900px; margin: 0 auto; line-height: 1.6; }
          .word-content p { margin: 0.5rem 0; }
          .word-content h1, .word-content h2, .word-content h3, .word-content h4, .word-content h5, .word-content h6 { margin: 1.5rem 0 0.75rem 0; }
          .word-content table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
          .word-content td, .word-content th { border: 1px solid #e2e8f0; padding: 0.75rem; text-align: left; }
          .word-content th { background: #f1f5f9; font-weight: 600; }
          .word-content img { max-width: 100%; height: auto; }
          .word-content ul, .word-content ol { margin: 0.75rem 0; padding-left: 1.5rem; }
          .word-content li { margin: 0.25rem 0; }
        </style>
      `;

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          ${styles}
        </head>
        <body>
          <div class="word-content">
            ${result.value}
          </div>
        </body>
        </html>
      `;

      this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      );

      this.isLoading = false;
      this.cdr.markForCheck();
    } catch (error) {
      throw new Error(`Erreur conversion Word: ${error}`);
    }
  }

  private async loadExcelDocument(): Promise<void> {
    try {
      const arrayBuffer = await this.file!.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      this.excelSheets = [];
      const styles = `
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 2rem; background: #f8fafc; }
          .excel-content { background: white; padding: 2rem; border-radius: 8px; max-width: 1200px; margin: 0 auto; overflow-x: auto; }
          .excel-content table { border-collapse: collapse; width: 100%; margin: 0; }
          .excel-content td, .excel-content th { border: 1px solid #d1d5db; padding: 0.75rem; text-align: left; }
          .excel-content th { background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; font-weight: 600; }
          .excel-content tr:nth-child(even) { background: #f9fafb; }
          .excel-content tr:hover { background: #f0fdf4; }
        </style>
      `;

      workbook.SheetNames.forEach((sheetName) => {
        const worksheet = workbook.Sheets[sheetName];
        const html = XLSX.utils.sheet_to_html(worksheet);

        const fullHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            ${styles}
          </head>
          <body>
            <div class="excel-content">
              ${html}
            </div>
          </body>
          </html>
        `;

        this.excelSheets.push({
          name: sheetName,
          html: fullHtml,
        });
      });

      if (this.excelSheets.length > 0) {
        this.currentExcelSheet = 0;
        this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
          `data:text/html;charset=utf-8,${encodeURIComponent(
            this.excelSheets[0].html
          )}`
        );
      }

      this.isLoading = false;
      this.cdr.markForCheck();
    } catch (error) {
      throw new Error(`Erreur conversion Excel: ${error}`);
    }
  }

  private async loadPowerPointDocument(): Promise<void> {
    try {
      this.loadingMessage = 'Lecture des diapositives...';
      this.simulateProgress();

      const arrayBuffer = await this.file!.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);

      // Récupérer les fichiers slide triés par numéro
      const slideFiles = Object.keys(zip.files)
        .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/slide(\d+)/)?.[1] ?? '0', 10);
          const numB = parseInt(b.match(/slide(\d+)/)?.[1] ?? '0', 10);
          return numA - numB;
        });

      if (slideFiles.length === 0) {
        throw new Error('Aucune diapositive trouvée dans le fichier');
      }

      this.pptSlides = [];
      for (let i = 0; i < slideFiles.length; i++) {
        const xml = await zip.files[slideFiles[i]].async('string');
        this.pptSlides.push(this.parsePptSlide(xml, i + 1));
      }

      this.currentSlide = 0;
      this.isLoading = false;
      this.cdr.markForCheck();
    } catch (error) {
      this.isLoading = false;
      this.hasError = true;
      this.errorMessage = 'Erreur lors du chargement du fichier PowerPoint';
      this.errorDetails = error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
      this.cdr.markForCheck();
    }
  }

  private parsePptSlide(
    xml: string,
    slideNumber: number
  ): { title: string; content: string[]; slideNumber: number } {
    let title = '';
    const content: string[] = [];

    // Extraire chaque forme <p:sp>
    const shapeRegex = /<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g;
    let shapeMatch: RegExpExecArray | null;

    while ((shapeMatch = shapeRegex.exec(xml)) !== null) {
      const shapeXml = shapeMatch[1];

      // Détecter les placeholders titre
      const isTitle = /<p:ph[^>]*type="(?:title|ctrTitle)"/.test(shapeXml);

      // Extraire le texte paragraphe par paragraphe
      const paraRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
      let paraMatch: RegExpExecArray | null;
      const paraTexts: string[] = [];

      while ((paraMatch = paraRegex.exec(shapeXml)) !== null) {
        const paraXml = paraMatch[1];
        // Concaténer tous les <a:t> du paragraphe (gère les runs multiples)
        const runRegex = /<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g;
        let runMatch: RegExpExecArray | null;
        let paraText = '';

        while ((runMatch = runRegex.exec(paraXml)) !== null) {
          paraText += runMatch[1];
        }

        if (paraText.trim()) {
          paraTexts.push(paraText.trim());
        }
      }

      if (paraTexts.length > 0) {
        if (isTitle) {
          title = paraTexts.join(' ');
        } else {
          content.push(...paraTexts);
        }
      }
    }

    return {
      title: title || `Diapositive ${slideNumber}`,
      content: content.filter(c => c.trim().length > 0),
      slideNumber,
    };
  }

  nextSlide(): void {
    if (this.currentSlide < this.pptSlides.length - 1) {
      this.currentSlide++;
      this.cdr.markForCheck();
    }
  }

  prevSlide(): void {
    if (this.currentSlide > 0) {
      this.currentSlide--;
      this.cdr.markForCheck();
    }
  }

  selectSlide(index: number): void {
    if (index >= 0 && index < this.pptSlides.length) {
      this.currentSlide = index;
      this.cdr.markForCheck();
    }
  }

  selectExcelSheet(index: number): void {
    if (index >= 0 && index < this.excelSheets.length) {
      this.currentExcelSheet = index;
      this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        `data:text/html;charset=utf-8,${encodeURIComponent(
          this.excelSheets[index].html
        )}`
      );
    }
  }

  private async loadTextDocument(): Promise<void> {
    try {
      this.loadingMessage = 'Chargement du document texte...';
      this.simulateProgress();

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const escapedContent = this.escapeHtml(content);
        const stats = this.getTextStats(content);
        
        this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
          `data:text/html;charset=utf-8,${encodeURIComponent(
            this.generateTextPreviewHtml(escapedContent, stats)
          )}`
        );
        this.isLoading = false;
        this.cdr.markForCheck();
      };

      reader.onerror = () => {
        this.isLoading = false;
        this.hasError = true;
        this.errorMessage = 'Erreur lors de la lecture du fichier texte';
        this.canRetry = true;
        this.cdr.markForCheck();
      };
      
      reader.readAsText(this.file!);
    } catch (error) {
      this.isLoading = false;
      this.hasError = true;
      this.errorMessage = 'Erreur lors du chargement du document texte';
      this.errorDetails = error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
      console.error('Erreur Text:', error);
    }
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  private getTextStats(content: string): { lines: number; characters: number; words: number } {
    const lines = content.split('\n').length;
    const characters = content.length;
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    return { lines, characters, words };
  }

  private generateTextPreviewHtml(content: string, stats: { lines: number; characters: number; words: number }): string {
    const fileTypeLabel = this.getFileTypeLabel();
    const isXml = this.fileType.includes('xml');
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 0;
            background: #f8fafc;
            display: flex;
            flex-direction: column;
            min-height: 100vh;
          }
          .text-header {
            background: linear-gradient(135deg, ${isXml ? '#f97316' : '#3b82f6'}, ${isXml ? '#ea580c' : '#2563eb'});
            color: white;
            padding: 1.5rem;
            display: flex;
            align-items: center;
            gap: 1rem;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          .file-icon {
            width: 48px;
            height: 48px;
            background: rgba(255,255,255,0.2);
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.5rem;
            font-weight: bold;
          }
          .file-info h1 {
            margin: 0 0 0.25rem 0;
            font-size: 1.25rem;
            font-weight: 600;
          }
          .file-meta {
            opacity: 0.9;
            font-size: 0.875rem;
          }
          .content-area {
            flex: 1;
            padding: 1.5rem;
            overflow: auto;
          }
          .content-wrapper {
            background: white;
            border-radius: 8px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            overflow: hidden;
          }
          .content-text {
            padding: 1.5rem;
            font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            font-size: 0.875rem;
            line-height: 1.6;
            white-space: pre-wrap;
            word-wrap: break-word;
            color: #374151;
            max-height: 60vh;
            overflow: auto;
            border-bottom: 1px solid #e5e7eb;
          }
          .stats-bar {
            background: #f9fafb;
            padding: 1rem 1.5rem;
            display: flex;
            gap: 2rem;
            font-size: 0.875rem;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
          }
          .stat-item {
            display: flex;
            align-items: center;
            gap: 0.5rem;
          }
          .stat-value {
            font-weight: 600;
            color: #374151;
          }
          @media (max-width: 768px) {
            .text-header { padding: 1rem; }
            .content-area { padding: 1rem; }
            .stats-bar { flex-direction: column; gap: 0.5rem; }
          }
        </style>
      </head>
      <body>
        <div class="text-header">
          <div class="file-icon">${isXml ? 'XML' : 'TXT'}</div>
          <div class="file-info">
            <h1>${this.fileName}</h1>
            <div class="file-meta">
              ${fileTypeLabel} • ${this.formatFileSize(this.fileSize)} • ${this.getCurrentTime()}
            </div>
          </div>
        </div>
        
        <div class="content-area">
          <div class="content-wrapper">
            <div class="content-text">${content}</div>
            <div class="stats-bar">
              <div class="stat-item">
                📄 <span class="stat-value">${stats.lines}</span> ligne(s)
              </div>
              <div class="stat-item">
                🔤 <span class="stat-value">${stats.characters}</span> caractère(s)
              </div>
              <div class="stat-item">
                📝 <span class="stat-value">${stats.words}</span> mot(s)
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }
  private simulateProgress(): void {
    const interval = setInterval(() => {
      this.loadingProgress += Math.random() * 15;
      if (this.loadingProgress >= 100) {
        this.loadingProgress = 100;
        clearInterval(interval);
        setTimeout(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        }, 300);
      }
      this.cdr.markForCheck();
    }, 200);
  }

  private generateOfficePreviewHtml(): string {
    const fileTypeLabel = this.getFileTypeLabel();
    const iconColor = this.getOfficeIconColor();

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 2rem;
            background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            color: #374151;
          }
          .preview-placeholder {
            text-align: center;
            max-width: 600px;
            background: white;
            border-radius: 16px;
            padding: 3rem;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
          }
          .file-icon {
            width: 100px;
            height: 100px;
            background: linear-gradient(135deg, ${iconColor}, ${this.darkenColor(
      iconColor
    )});
            border-radius: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 2rem;
            color: white;
            font-size: 2.5rem;
            font-weight: bold;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
          }
          .file-name {
            font-size: 1.5rem;
            font-weight: 700;
            margin-bottom: 0.75rem;
            color: #1e293b;
            word-break: break-word;
          }
          .file-info {
            font-size: 1rem;
            color: #64748b;
            margin-bottom: 2.5rem;
            display: flex;
            justify-content: center;
            gap: 1rem;
            flex-wrap: wrap;
          }
          .info-badge {
            background: #f1f5f9;
            padding: 0.5rem 1rem;
            border-radius: 20px;
            font-size: 0.875rem;
            font-weight: 500;
          }
          .info-box {
            background: linear-gradient(135deg, #e0f2fe 0%, #b3e5fc 100%);
            border: 1px solid #81d4fa;
            border-radius: 12px;
            padding: 2rem;
            margin-bottom: 2rem;
            text-align: left;
          }
          .info-title {
            font-weight: 700;
            color: #0277bd;
            margin-bottom: 1rem;
            font-size: 1.25rem;
            display: flex;
            align-items: center;
            gap: 0.5rem;
          }
          .info-text {
            font-size: 1rem;
            color: #01579b;
            line-height: 1.6;
          }
          .features-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 1.5rem;
            margin-top: 2rem;
          }
          .feature-card {
            background: white;
            border-radius: 12px;
            padding: 1.5rem;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
            border: 1px solid #e2e8f0;
          }
          .feature-title {
            font-weight: 600;
            margin-bottom: 1rem;
            color: #1e293b;
            font-size: 1.1rem;
          }
          .feature-item {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            margin-bottom: 0.75rem;
            font-size: 0.875rem;
            color: #374151;
          }
          .check-icon {
            color: #059669;
            font-weight: bold;
            font-size: 1rem;
          }
          .tech-note {
            background: #fef3c7;
            border: 1px solid #fbbf24;
            border-radius: 8px;
            padding: 1rem;
            margin-top: 1.5rem;
            font-size: 0.875rem;
            color: #92400e;
          }
          @media (max-width: 768px) {
            body { padding: 1rem; }
            .preview-placeholder { padding: 2rem 1.5rem; }
            .file-icon { width: 80px; height: 80px; font-size: 2rem; }
            .file-name { font-size: 1.25rem; }
            .features-grid { grid-template-columns: 1fr; }
          }
        </style>
      </head>
      <body>
        <div class="preview-placeholder">
          <div class="file-icon">${fileTypeLabel
            .substring(0, 3)
            .toUpperCase()}</div>
          <div class="file-name">${this.fileName}</div>
          <div class="file-info">
            <span class="info-badge">📄 ${fileTypeLabel}</span>
            <span class="info-badge">📊 ${this.formatFileSize(
              this.fileSize
            )}</span>
            <span class="info-badge">🕒 ${this.getCurrentTime()}</span>
          </div>
          
          <div class="info-box">
            <div class="info-title">
              ✨ Prévisualisation ${fileTypeLabel} Avancée
            </div>
            <div class="info-text">
              Votre document ${fileTypeLabel} est maintenant prêt à être visualisé ! 
              Cette nouvelle fonctionnalité utilise les dernières technologies pour vous offrir 
              une expérience de prévisualisation optimale et interactive.
            </div>
          </div>
          
          <div class="features-grid">
            <div class="feature-card">
              <div class="feature-title">🎯 Fonctionnalités principales</div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Affichage haute fidélité
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Navigation fluide
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Zoom adaptatif
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Mode plein écran
              </div>
            </div>

            <div class="feature-card">
              <div class="feature-title">🚀 Contrôles avancés</div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Raccourcis clavier
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Téléchargement direct
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Interface responsive
              </div>
              <div class="feature-item">
                <span class="check-icon">✓</span>
                Barre d'outils flottante
              </div>
            </div>
          </div>

          <div class="tech-note">
            💡 <strong>Note technique :</strong> En production, cette prévisualisation utiliserait 
            l'API Microsoft Office Online pour un rendu parfait de vos documents.
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private getOfficeIconColor(): string {
    const officeType =
      this.officeTypes[this.fileType as keyof typeof this.officeTypes];
    switch (officeType) {
      case 'word':
        return '#2563eb';
      case 'excel':
        return '#059669';
      case 'powerpoint':
        return '#ea580c';
      default:
        return '#64748b';
    }
  }

  private darkenColor(color: string): string {
    // Fonction simple pour assombrir une couleur
    const colors: { [key: string]: string } = {
      '#2563eb': '#1d4ed8',
      '#059669': '#047857',
      '#ea580c': '#c2410c',
      '#64748b': '#475569',
    };
    return colors[color] || color;
  }

  private cleanupUrl(): void {
    if (
      typeof this.documentUrl === 'string' &&
      this.documentUrl.startsWith('blob:')
    ) {
      URL.revokeObjectURL(this.documentUrl.split('#')[0]);
    }
    this.documentUrl = '';
  }

  // Méthodes de contrôle
  zoomIn(): void {
    if (this.zoom < 3) {
      this.zoom = Math.min(3, this.zoom + 0.25);
      this.showZoomIndicatorTemporarily();
    }
  }

  zoomOut(): void {
    if (this.zoom > 0.5) {
      this.zoom = Math.max(0.5, this.zoom - 0.25);
      this.showZoomIndicatorTemporarily();
    }
  }

  resetZoom(): void {
    this.zoom = 1;
    this.showZoomIndicatorTemporarily();
  }

  rotateLeft(): void {
    this.rotation -= 90;
  }

  rotateRight(): void {
    this.rotation += 90;
  }

  private showZoomIndicatorTemporarily(): void {
    this.showZoomIndicator = true;
    if (this.zoomTimer) {
      clearTimeout(this.zoomTimer);
    }
    this.zoomTimer = setTimeout(() => {
      this.showZoomIndicator = false;
    }, 1500);
  }

  getPdfTransform(): string {
    return `scale(${this.zoom}) rotate(${this.rotation}deg)`;
  }

  toggleFullscreen(): void {
    const modal = document.querySelector('.preview-modal') as HTMLElement;
    if (modal) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        modal.requestFullscreen().catch((err) => {
          console.warn("Impossible d'activer le plein écran:", err);
        });
      }
    }
  }

  downloadFile(): void {
    if (!this.file) return;

    const url = URL.createObjectURL(this.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = this.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Événements de chargement
  onPdfLoad(): void {
    this.isLoading = false;
    console.log('PDF chargé avec succès');
  }

  onPdfError(): void {
    this.isLoading = false;
    this.hasError = true;
    this.errorMessage = 'Erreur lors du chargement du PDF';
    this.canRetry = true;
  }

  onImageLoad(): void {
    this.isLoading = false;
    console.log('Image chargée avec succès');
  }

  onImageError(): void {
    this.isLoading = false;
    this.hasError = true;
    this.errorMessage = 'Erreur lors du chargement de l\'image';
    this.canRetry = true;
  }

  onOfficeViewerLoad(): void {
    console.log('Office viewer chargé avec succès');
  }

  onOfficeViewerError(): void {
    this.hasError = true;
    this.errorMessage = 'Erreur lors du chargement du document Office';
    this.canRetry = true;
  }

  dismissOfficeInfo(): void {
    this.showOfficeInfo = false;
  }

  retryLoad(): void {
    this.loadDocument();
  }

  closePreview(): void {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
    this.cleanupUrl();
    this.resetState();
    this.close.emit();
  }

  // Méthodes utilitaires
  getFileTypeLabel(): string {
    if (this.isPdf) return 'PDF';
    if (this.isImage) return 'Image';

    const officeType =
      this.officeTypes[this.fileType as keyof typeof this.officeTypes];
    switch (officeType) {
      case 'word':
        return 'Word';
      case 'excel':
        return 'Excel';
      case 'powerpoint':
        return 'PowerPoint';
      default:
        return 'Document';
    }
  }

  getFileTypeBadgeClass(): string {
    if (this.isPdf) return 'pdf';
    if (this.isImage) return 'image';

    const officeType =
      this.officeTypes[this.fileType as keyof typeof this.officeTypes];
    switch (officeType) {
      case 'word':
        return 'word';
      case 'excel':
        return 'excel';
      case 'powerpoint':
        return 'powerpoint';
      default:
        return 'other';
    }
  }

  getCurrentTime(): string {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
