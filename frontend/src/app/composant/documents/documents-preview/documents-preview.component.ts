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
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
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
import { NzResultModule } from 'ng-zorro-antd/result';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { ExcelSheet, PptSlide, readExcel, readPowerPoint, readText, readWord } from './document-readers';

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
  loadingMessage = 'Initialisation...';
  documentHtml: SafeHtml = '';
  excelSheets: ExcelSheet[] = [];
  currentExcelSheet = 0;
  pptSlides: PptSlide[] = [];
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
  this.documentHtml = '';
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
  this.isLoading = false;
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

    // Déterminer le type de document
    this.isPdf = this.file.type === 'application/pdf';
    this.isOfficeDocument = this.fileType in this.officeTypes;
    this.isImage = this.file.type.startsWith('image/');
    this.isTextDocument = this.file.type === 'text/plain' || 
                          this.file.type === 'application/xml' || 
                          this.file.type === 'text/xml';

    if (this.isPdf) {
      this.showBlob(this.file, '#toolbar=1&navpanes=1&scrollbar=1&view=FitH');
    } else if (this.isOfficeDocument) {
      this.loadOfficeDocument(this.file);
    } else if (this.isImage) {
      this.showBlob(this.file);
    } else if (this.isTextDocument) {
      this.loadTextDocument(this.file);
    } else {
      this.isLoading = false;
    }
  }

  private showBlob(file: File, options = ''): void {
    this.cleanupUrl();
    this.documentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      URL.createObjectURL(file) + options
    );
    this.isLoading = false;
  }

  /**
   * Lit le fichier, puis affiche le résultat, sauf si l'aperçu a été fermé ou montre déjà un autre
   * fichier.
   */
  private async convert<T>(
    file: File,
    errorMessage: string,
    read: (file: File) => Promise<T>,
    show: (content: T) => void
  ): Promise<void> {
    const isCurrent = () => this.isVisible && this.file === file;
    try {
      const content = await read(file);
      if (!isCurrent()) return;
      show(content);
    } catch (error) {
      if (!isCurrent()) return;
      this.hasError = true;
      this.errorMessage = errorMessage;
      this.errorDetails = error instanceof Error ? error.message : 'Erreur inconnue';
      this.canRetry = true;
    }
    this.isLoading = false;
    this.cdr.markForCheck();
  }

  private loadOfficeDocument(file: File): void {
    this.loadingMessage = 'Conversion du document Office...';
    const errorMessage = 'Erreur lors du chargement du document Office';

    switch (this.officeTypes[this.fileType as keyof typeof this.officeTypes]) {
      case 'word':
        this.convert(file, errorMessage, readWord, (html) => this.showHtml(html));
        break;
      case 'excel':
        this.convert(file, errorMessage, readExcel, (sheets) => {
          this.excelSheets = sheets;
          this.selectExcelSheet(0);
        });
        break;
      case 'powerpoint':
        this.loadingMessage = 'Lecture des diapositives...';
        this.convert(file, 'Erreur lors du chargement du fichier PowerPoint', readPowerPoint, (slides) => {
          this.pptSlides = slides;
          this.currentSlide = 0;
        });
        break;
    }
  }

  /** L'iframe qui reçoit ce contenu est isolée par `sandbox` : aucun script ne s'y exécute. */
  private showHtml(html: string): void {
    this.documentHtml = this.sanitizer.bypassSecurityTrustHtml(html);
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
      this.showHtml(this.excelSheets[index].html);
    }
  }

  private loadTextDocument(file: File): void {
    this.loadingMessage = 'Chargement du document texte...';
    this.convert(file, 'Erreur lors de la lecture du fichier texte', readText, (content) =>
      this.showHtml(
        this.generateTextPreviewHtml(this.escapeHtml(content), this.getTextStats(content))
      )
    );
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
            <h1>${this.escapeHtml(this.fileName)}</h1>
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
    a.download = this.file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Événements de chargement
  onPdfError(): void {
    this.isLoading = false;
    this.hasError = true;
    this.errorMessage = 'Erreur lors du chargement du PDF';
    this.canRetry = true;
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
