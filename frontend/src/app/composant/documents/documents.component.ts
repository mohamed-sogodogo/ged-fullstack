import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  catchError,
  debounceTime,
  finalize,
  merge,
  Observable,
  of,
  startWith,
  Subject,
  Subscription,
  switchMap,
  tap,
} from 'rxjs';
import { type Document } from '../../models/document.model';
import { CategoryColorPipe } from '../../shared/pipes/category-color.pipe';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { FormatDatePipe } from '../../shared/pipes/format-date.pipe';
import { DOCUMENT_CATEGORIES } from '../../shared/utils/document-categories.util';
import { DocumentsPreviewComponent } from './documents-preview/documents-preview.component';
import { SendEmailComponent } from './documents-send-email/send-email.component';
import { DocumentService, type DocumentPage } from './documents.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzDropDownModule } from 'ng-zorro-antd/dropdown';
import { NzMenuModule } from 'ng-zorro-antd/menu';

const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'app-documents',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    DocumentsPreviewComponent,
    SendEmailComponent,
    CategoryColorPipe,
    FileSizePipe,
    FormatDatePipe,
    NzTableModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzEmptyModule,
    NzSpaceModule,
    NzTypographyModule,
    NzGridModule,
    NzCardModule,
    NzDropDownModule,
    NzMenuModule,
  ],
  templateUrl: './documents.component.html',
  styleUrl: './documents.component.css',
})
export class DocumentsComponent implements OnInit {
  private documentService = inject(DocumentService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  private searchInput$ = new Subject<void>();
  private reload$ = new Subject<void>();

  documents: Document[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  sortOrder: 'ascend' | 'descend' = 'descend';
  loading = false;
  loadFailed = false;

  searchTerm = '';
  selectedCategory = '';
  readonly categories = DOCUMENT_CATEGORIES;

  showPreview = false;
  previewFile: File | null = null;
  previewFileName = '';
  previewFileType = '';
  previewFileSize = 0;
  private previewRequest?: Subscription;

  showEmailModal = false;
  sendingEmail = false;
  selectedDocuments: Document[] = [];

  trackById(_index: number, doc: Document): string {
    return doc.id;
  }

  ngOnInit(): void {
    const searchTyped$ = this.searchInput$.pipe(
      debounceTime(SEARCH_DELAY_MS),
      tap(() => (this.page = 1))
    );

    merge(searchTyped$, this.reload$, this.documentService.changes$)
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading = true;
          this.cdr.markForCheck();
          return this.fetchPage();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => this.showPage(result));
  }

  onSearch(): void {
    this.searchInput$.next();
  }

  onFilter(): void {
    this.page = 1;
    this.reload$.next();
  }

  onPageChange(page: number): void {
    this.page = page;
    this.reload$.next();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize = pageSize;
    this.page = 1;
    this.reload$.next();
  }

  onSortChange(sortOrder: string | null): void {
    this.sortOrder = sortOrder === 'ascend' ? 'ascend' : 'descend';
    this.page = 1;
    this.reload$.next();
  }

  /** Renvoie null si le serveur n'a pas répondu ; errorInterceptor affiche l'erreur. */
  private fetchPage(): Observable<DocumentPage | null> {
    return this.documentService
      .searchDocuments({
        page: this.page,
        limit: this.pageSize,
        search: this.searchTerm.trim() || undefined,
        category: this.selectedCategory || undefined,
        sortOrder: this.sortOrder === 'ascend' ? 'asc' : 'desc',
      })
      .pipe(catchError(() => of(null)));
  }

  private showPage(result: DocumentPage | null): void {
    this.loading = false;
    this.loadFailed = result === null;
    this.documents = result?.documents ?? [];
    this.total = result?.total ?? this.total;
    this.cdr.markForCheck();

    // La page affichée a pu disparaître après une suppression.
    const lastPage = Math.max(1, Math.ceil(this.total / this.pageSize));
    if (result && this.page > lastPage) this.onPageChange(lastPage);
  }

  downloadDocument(doc: Document): void {
    if (doc.id) {
      this.documentService.downloadDocument(doc.id, doc.fileName);
    }
  }

  deleteDocument(doc: Document): void {
    if (confirm(`Êtes-vous sûr de vouloir supprimer "${doc.name}" ?`)) {
      if (doc.id) {
        this.documentService.deleteDocument(doc.id);
      }
    }
  }

  getFileIconClass(fileType: string): string {
    const type = fileType.toLowerCase();
    if (type === 'pdf') return 'pdf';
    if (type === 'doc') return 'doc';
    if (type === 'xls') return 'xls';
    if (type === 'jpg' || type === 'png') return 'jpg';
    return 'other';
  }

  previewDocument(doc: Document): void {
    if (!doc.id) return;

    // Seul le dernier aperçu demandé doit s'ouvrir.
    this.previewRequest?.unsubscribe();
    this.previewRequest = this.documentService
      .getDocumentBlob(doc.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((blob) => {
        this.previewFile = new File([blob], doc.fileName, { type: doc.mimeType });
        this.previewFileName = doc.name;
        this.previewFileType = doc.mimeType;
        this.previewFileSize = doc.size;
        this.showPreview = true;
        this.cdr.markForCheck();
      });
  }

  closePreview(): void {
    this.showPreview = false;
    this.previewFile = null;
    this.previewFileName = '';
    this.previewFileType = '';
    this.previewFileSize = 0;
  }

  openEmailModal(doc: Document): void {
    this.selectedDocuments = [doc];
    this.showEmailModal = true;
  }

  closeEmailModal(): void {
    this.showEmailModal = false;
    this.selectedDocuments = [];
  }

  onSendEmail(emailData: {
    recipient: string;
    subject: string;
    message: string;
    documentIds: string[];
  }): void {
    this.sendingEmail = true;
    this.documentService
      .sendDocumentsByEmail(emailData)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.sendingEmail = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => this.closeEmailModal(),
        // La modale reste ouverte ; errorInterceptor affiche l'erreur.
        error: () => {},
      });
  }
}
