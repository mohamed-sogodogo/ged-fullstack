import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { DOCUMENT_CATEGORIES, getCategoryId } from '../../../shared/utils/document-categories.util';
import { formatFileSize } from '../../../shared/utils/file-size.util';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentService } from '../documents.service';
import { Router } from '@angular/router';
import { DocumentsPreviewComponent } from '../documents-preview/documents-preview.component';
import { NzProgressModule } from 'ng-zorro-antd/progress';
import { NzListModule } from 'ng-zorro-antd/list';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzUploadModule } from 'ng-zorro-antd/upload';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzMessageService } from 'ng-zorro-antd/message';

interface DocumentToUpload {
  file: File;
  name: string;
  category: string;
  tags: string[];
  tagsInput: string;
  id: string;
  folderPath?: string;
}

interface FolderFile {
  file: File;
  /** Chemin dans le dossier, par exemple « Banque/2026/releve.pdf ». */
  path: string;
}

@Component({
  selector: 'app-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    DocumentsPreviewComponent,
    NzButtonModule,
    NzIconModule,
    NzCardModule,
    NzUploadModule,
    NzInputModule,
    NzSelectModule,
    NzFormModule,
    NzGridModule,
    NzTypographyModule,
    NzDividerModule,
    NzAlertModule,
    NzSpaceModule,
    NzTagModule,
    NzModalModule,
    NzListModule,
    NzProgressModule,
  ],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.css',
})
export class UploadComponent {
  readonly categories = DOCUMENT_CATEGORIES;
  isDragOver = false;
  documentsToUpload: DocumentToUpload[] = [];
  bulkCategory = '';
  bulkTags = '';
  selectedFolderName = '';
  showChoiceModal = false;
  uploading = false;

  // Variables pour la prévisualisation
  showPreview = false;
  previewFile: File | null = null;
  previewFileName = '';
  previewFileType = '';
  previewFileSize = 0;

  constructor(
    private router: Router,
    private documentService: DocumentService,
    private message: NzMessageService,
    private cdr: ChangeDetectorRef
  ) {}

  goBack(): void {
    this.router.navigate(['/documents']);
  }

  showFileOptions(): void {
    this.showChoiceModal = true;
  }

  closeChoiceModal(): void {
    this.showChoiceModal = false;
  }

  selectFiles(): void {
    this.closeChoiceModal();
    const fileInput = document.querySelector(
      'input[type="file"]:not([webkitdirectory])'
    ) as HTMLInputElement;
    fileInput?.click();
  }

  selectFolder(): void {
    this.closeChoiceModal();
    const folderInput = document.querySelector(
      'input[webkitdirectory]'
    ) as HTMLInputElement;
    folderInput?.click();
  }

  clearFolder(): void {
    this.selectedFolderName = '';
    this.documentsToUpload = [];
    this.bulkCategory = '';
    this.bulkTags = '';
  }

  clearDocuments(): void {
    this.documentsToUpload = [];
    this.bulkCategory = '';
    this.bulkTags = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;

    const items = event.dataTransfer?.items;
    if (items && items.length > 0) {
      const firstItem = items[0];
      if (firstItem.kind === 'file') {
        const entry = firstItem.webkitGetAsEntry();
        if (entry?.isDirectory) {
          this.handleFolderDrop(items);
        } else {
          const files = event.dataTransfer?.files;
          if (files) {
            this.handleFiles(Array.from(files));
          }
        }
      }
    }
  }

  private async handleFolderDrop(items: DataTransferItemList): Promise<void> {
    // Lues avant toute attente : le navigateur vide `items` dès la fin de l'évènement.
    const entries = Array.from(items)
      .map((item) => item.webkitGetAsEntry())
      .filter((entry) => entry !== null);

    try {
      const files = (await Promise.all(entries.map((entry) => this.readEntry(entry)))).flat();
      const accepted = files.filter(({ file }) => this.isValidFileType(file));
      if (accepted.length > 0) {
        this.processFolderFiles(accepted);
      } else {
        this.message.warning('Aucun fichier accepté dans ce dossier');
      }
    } catch {
      this.message.error('Impossible de lire ce dossier');
    }
  }

  private async readEntry(entry: FileSystemEntry, parent = ''): Promise<FolderFile[]> {
    const path = parent + entry.name;
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject)
      );
      return [{ file, path }];
    }

    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const files: FolderFile[] = [];
    // Chrome rend 100 entrées au plus par appel, puis une liste vide.
    while (true) {
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject)
      );
      if (entries.length === 0) return files;
      for (const child of entries) files.push(...(await this.readEntry(child, `${path}/`)));
    }
  }

  onFileSelected(event: any): void {
    const files = event.target.files;
    if (files && files.length > 0) {
      this.handleFiles(Array.from(files));
    }
    event.target.value = '';
  }

  onFolderSelected(event: any): void {
    const files: File[] = Array.from(event.target.files ?? []);
    this.processFolderFiles(files.map((file) => ({ file, path: file.webkitRelativePath })));
    event.target.value = '';
  }

  private processFolderFiles(files: FolderFile[]): void {
    if (files.length === 0) return;

    this.selectedFolderName = files[0].path.split('/')[0] || 'Dossier sélectionné';

    this.documentsToUpload = [];
    this.bulkCategory = '';
    this.bulkTags = '';
    files.forEach(({ file, path }) => {
      if (this.isValidFile(file)) {
        this.addDocumentFromFile(file, path);
      }
    });

    this.message.success(
      `${this.documentsToUpload.length} fichier(s) ajouté(s) depuis le dossier "${this.selectedFolderName}"`
    );
    this.cdr.markForCheck();
  }

  private handleFiles(files: File[]): void {
    let addedCount = 0;

    files.forEach((file) => {
      if (this.isValidFile(file)) {
        this.addDocumentFromFile(file);
        addedCount++;
      }
    });

    if (addedCount > 0) {
      this.message.success(`${addedCount} fichier(s) ajouté(s)`);
      this.cdr.markForCheck();
    }
  }

  private isValidFile(file: File): boolean {
    if (file.size > 10 * 1024 * 1024) {
      this.message.error(
        `Le fichier "${file.name}" est trop volumineux. Taille maximum: 10MB`
      );
      return false;
    }

    if (!this.isValidFileType(file)) {
      this.message.error(
        `Type de fichier non supporté pour "${file.name}". Formats acceptés: PDF, DOC, XLS, PPT, Images`
      );
      return false;
    }

    const existingDoc = this.documentsToUpload.find(
      (doc) => doc.file.name === file.name && doc.file.size === file.size
    );

    if (existingDoc) {
      this.message.warning(`Le fichier "${file.name}" est déjà dans la liste`);
      return false;
    }

    return true;
  }

  private isValidFileType(file: File): boolean {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'application/xml',
      'text/xml',
    ];
    return allowedTypes.includes(file.type);
  }

  private addDocumentFromFile(file: File, relativePath?: string): void {
    const folderPath = relativePath
      ? this.extractFolderPath(relativePath)
      : undefined;

    const newDoc: DocumentToUpload = {
      file: file,
      name: this.generateDocumentName(file.name),
      category: this.suggestCategoryFromPath(relativePath || file.name),
      tags: this.suggestTagsFromPath(relativePath || file.name),
      tagsInput: this.suggestTagsFromPath(relativePath || file.name).join(', '),
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      folderPath: folderPath,
    };

    this.documentsToUpload.push(newDoc);
  }

  private extractFolderPath(relativePath: string): string {
    const pathParts = relativePath.split('/');
    pathParts.pop();
    return pathParts.join('/');
  }

  private suggestCategoryFromPath(path: string): string {
    const lowerPath = path.toLowerCase();

    if (lowerPath.includes('releve') || lowerPath.includes('compte')) {
      return 'Relevé';
    }
    if (lowerPath.includes('assurance')) {
      return 'Assurance';
    }
    if (
      lowerPath.includes('identite') ||
      lowerPath.includes('carte') ||
      lowerPath.includes('passeport')
    ) {
      return "Pièce d'identité";
    }
    if (
      lowerPath.includes('credit') ||
      lowerPath.includes('pret') ||
      lowerPath.includes('emprunt')
    ) {
      return 'Crédit';
    }

    return '';
  }

  private suggestTagsFromPath(path: string): string[] {
    const tags: string[] = [];
    const lowerPath = path.toLowerCase();

    const yearMatch = path.match(/20\d{2}/);
    if (yearMatch) {
      tags.push(yearMatch[0]);
    }

    const months = [
      'janvier',
      'fevrier',
      'mars',
      'avril',
      'mai',
      'juin',
      'juillet',
      'aout',
      'septembre',
      'octobre',
      'novembre',
      'decembre',
    ];
    months.forEach((month) => {
      if (lowerPath.includes(month)) {
        tags.push(month);
      }
    });

    const pathParts = path.split('/');
    if (pathParts.length > 1) {
      const folderName = pathParts[0].toLowerCase();
      if (folderName !== 'documents' && folderName !== 'files') {
        tags.push(folderName);
      }
    }

    return tags;
  }

  private generateDocumentName(filename: string): string {
    return filename
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]/g, ' ')
      .replace(/(^|\s)\p{L}/gu, (start) => start.toUpperCase());
  }

  removeDocument(docId: string): void {
    this.documentsToUpload = this.documentsToUpload.filter(
      (doc) => doc.id !== docId
    );
    this.message.success('Document supprimé de la liste');
  }

  updateDocumentTags(doc: DocumentToUpload, tagsInput: string): void {
    doc.tagsInput = tagsInput;
    doc.tags = tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }

  applyBulkCategory(category: string): void {
    if (category) {
      this.documentsToUpload.forEach((doc) => {
        if (!doc.category) {
          doc.category = category;
        }
      });
      this.message.success(
        `Catégorie "${category}" appliquée aux documents sans catégorie`
      );
    }
  }

  applyBulkTags(tagsInput: string): void {
    if (tagsInput) {
      const newTags = tagsInput
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      this.documentsToUpload.forEach((doc) => {
        const existingTags = doc.tags || [];
        const combinedTags = [...existingTags];

        newTags.forEach((tag) => {
          if (!combinedTags.includes(tag)) {
            combinedTags.push(tag);
          }
        });

        doc.tags = combinedTags;
        doc.tagsInput = combinedTags.join(', ');
      });

      this.message.success('Tags ajoutés à tous les documents');
    }
  }

  canUploadDocuments(): boolean {
    return (
      this.documentsToUpload.length > 0 &&
      this.documentsToUpload.every((doc) => doc.name.trim() && doc.category)
    );
  }

  async uploadAllDocuments(): Promise<void> {
    if (!this.canUploadDocuments()) return;

    this.uploading = true;

    try {
      // Upload réel des documents via l'API
      const batch = [...this.documentsToUpload];
      const uploadPromises = batch.map(docToUpload => {
        const categoryId = getCategoryId(docToUpload.category);
        return this.documentService.uploadDocument(docToUpload.file, {
          displayName: docToUpload.name,
          description: docToUpload.name,
          categoryId: categoryId,
          tags: docToUpload.tags.join(', ')
        }).toPromise().catch(error => {
          console.error(`Erreur upload ${docToUpload.file.name}:`, error);
          throw error;
        });
      });

      const results = await Promise.allSettled(uploadPromises);
      
      const successful = results.filter(result => result.status === 'fulfilled').length;
      const failed = results.filter(result => result.status === 'rejected').length;

      if (successful > 0) {
        this.message.success(`${successful} document(s) déposé(s) avec succès !`);
      }
      
      if (failed > 0) {
        this.message.error(`${failed} document(s) ont échoué lors du dépôt`);
      }

      // Ne garder que les documents en échec, pour ne pas renvoyer les autres
      const uploaded = new Set(batch.filter((_, i) => results[i].status === 'fulfilled'));
      this.documentsToUpload = this.documentsToUpload.filter((doc) => !uploaded.has(doc));

      if (failed === 0) {
        this.clearDocuments();
        // Rediriger vers la page des documents
        this.router.navigate(['/documents']);
      }

    } catch (error) {
      this.message.error('Erreur lors du dépôt des documents');
    } finally {
      this.uploading = false;
      this.cdr.markForCheck();
    }
  }

  private getFileExtension(filename: string): string {
    return filename.split('.').pop()?.toUpperCase() || '';
  }

  private getRandomThumbnail(): string {
    const thumbnails = [
      'https://images.pexels.com/photos/590022/pexels-photo-590022.jpeg?w=300&h=200&fit=crop',
      'https://images.pexels.com/photos/416405/pexels-photo-416405.jpeg?w=300&h=200&fit=crop',
      'https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?w=300&h=200&fit=crop',
    ];
    return thumbnails[Math.floor(Math.random() * thumbnails.length)];
  }

  formatFileSize(bytes: number): string {
    return formatFileSize(bytes);
  }

  // Fonction de tracking pour ngFor
  trackByDocId(index: number, doc: DocumentToUpload): string {
    return doc.id;
  }

  getFileIconClass(fileType: string): string {
    if (fileType === 'application/pdf') return 'pdf';
    if (fileType.startsWith('image/')) return 'image';
    if (fileType.includes('word')) return 'word';
    if (fileType.includes('excel') || fileType.includes('sheet'))
      return 'excel';
    if (fileType === 'text/plain') return 'text';
    if (fileType === 'application/xml' || fileType === 'text/xml') return 'xml';
    if (fileType.includes('powerpoint') || fileType.includes('presentation'))
      return 'powerpoint';
    return 'other';
  }

  getFileIcon(fileType: string): string {
    if (fileType === 'application/pdf') return 'file-pdf';
    if (fileType.startsWith('image/')) return 'picture';
    if (fileType.includes('word')) return 'file-word';
    if (fileType.includes('excel') || fileType.includes('sheet'))
      return 'file-excel';
    if (fileType.includes('powerpoint') || fileType.includes('presentation'))
      return 'file-ppt';
    if (fileType === 'text/plain') return 'file-text';
    if (fileType === 'application/xml' || fileType === 'text/xml') return 'file-text';
    return 'file';
  }

  canPreview(file: File): boolean {
    const supportedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'application/xml',
      'text/xml',
    ];
    return supportedTypes.includes(file.type);
  }

  previewDocument(doc: DocumentToUpload): void {
    this.showPreview = false;
    this.cdr.markForCheck();

    setTimeout(() => {
      this.previewFile = doc.file;
      this.previewFileName = doc.file.name;
      this.previewFileType = doc.file.type || this.getFileTypeFromExtension(doc.file.name);
      this.previewFileSize = doc.file.size;
      this.showPreview = true;
      this.cdr.markForCheck();
    }, 100);
  }

  private getFileTypeFromExtension(filename: string): string {
    const extension = filename.split('.').pop()?.toLowerCase();
    
    switch (extension) {
      case 'pdf':
        return 'application/pdf';
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'gif':
        return 'image/gif';
      case 'webp':
        return 'image/webp';
      case 'doc':
        return 'application/msword';
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'xls':
        return 'application/vnd.ms-excel';
      case 'xlsx':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'ppt':
        return 'application/vnd.ms-powerpoint';
      case 'pptx':
        return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
      case 'txt':
        return 'text/plain';
      case 'xml':
        return 'application/xml';
      default:
        return 'application/octet-stream';
    }
  }

  closePreview(): void {
    this.showPreview = false;
    this.previewFile = null;
    this.previewFileName = '';
    this.previewFileType = '';
    this.previewFileSize = 0;
  }
}
