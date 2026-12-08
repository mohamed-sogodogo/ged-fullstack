import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzCheckboxModule } from 'ng-zorro-antd/checkbox';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { catchError, finalize, map, Observable, of, Subscription } from 'rxjs';
import { type Document } from '../../../models/document.model';
import { CategoryColorPipe } from '../../../shared/pipes/category-color.pipe';
import { FormatDatePipe } from '../../../shared/pipes/format-date.pipe';
import { DocumentsPreviewComponent } from '../../documents/documents-preview/documents-preview.component';
import { SendEmailComponent } from '../../documents/documents-send-email/send-email.component';
import { DashboardService, type Stats } from '../dashboard.service';
import { DocumentService } from '../../documents/documents.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterModule,
    DocumentsPreviewComponent,
    SendEmailComponent,
    CategoryColorPipe,
    FormatDatePipe,
    NzAlertModule,
    NzCardModule,
    NzStatisticModule,
    NzButtonModule,
    NzIconModule,
    NzTableModule,
    NzTagModule,
    NzGridModule,
    NzTypographyModule,
    NzSpaceModule,
    NzDividerModule,
    NzCheckboxModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private documentService = inject(DocumentService);
  private dashboardService = inject(DashboardService);
  private cdr = inject(ChangeDetectorRef);

  /** `stats` vaut null quand le serveur n'a pas pu les fournir. */
  statsResult$!: Observable<{ stats: Stats | null }>;
  lastUpdate$!: Observable<Date | null>;
  recentDocuments$!: Observable<Document[]>;

  showPreview = false;
  previewFile: File | null = null;
  previewFileName = '';
  previewFileType = '';
  previewFileSize = 0;
  private previewRequest?: Subscription;

  showEmailModal = false;
  sendingEmail = false;
  selectedDocuments: Document[] = [];

  ngOnInit(): void {
    this.statsResult$ = this.dashboardService.getStats().pipe(
      map((stats) => ({ stats })),
      catchError(() => of({ stats: null }))
    );
    this.recentDocuments$ = this.documentService
      .getDocuments()
      .pipe(map((documents) => documents.slice(0, 3)));
    this.lastUpdate$ = this.documentService.getDocuments().pipe(
      map((documents) =>
        documents.length > 0
          ? new Date(Math.max(...documents.map((doc) => doc.lastModified.getTime())))
          : null
      )
    );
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

  openEmailModal(): void {
    if (this.selectedDocuments.length === 0) return;
    this.showEmailModal = true;
  }

  closeEmailModal(): void {
    this.showEmailModal = false;
  }

  onDocumentCheckChange(doc: Document, event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    if (isChecked) {
      if (!this.selectedDocuments.find((d) => d.id === doc.id)) {
        this.selectedDocuments = [...this.selectedDocuments, doc];
      }
    } else {
      this.selectedDocuments = this.selectedDocuments.filter((d) => d.id !== doc.id);
    }
  }

  isDocumentSelected(doc: Document): boolean {
    return this.selectedDocuments.some((d) => d.id === doc.id);
  }

  trackById(_index: number, doc: Document): string {
    return doc.id;
  }

  handleSendEmail(emailData: {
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
