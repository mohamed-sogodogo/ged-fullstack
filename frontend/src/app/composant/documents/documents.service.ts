import { Injectable } from '@angular/core';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Observable, Subject, catchError, map, of, shareReplay, startWith, switchMap } from 'rxjs';
import { Document } from '../../models/document.model';
import { ApiService } from '../../services/api.service';
import { getFileTypeFromMime } from '../../shared/utils/mime-type.util';

export interface DocumentApi {
  uuid: string;
  originalName?: string;
  displayName?: string;
  fileName?: string;
  filePath?: string;
  fileUrl?: string;
  downloadUrl?: string;
  mimeType?: string;
  fileSize?: number;
  fileSizeFormatted?: string;
  description?: string;
  category?: {
    name: string;
    color: string;
  };
  categoryName?: string;
  tags?: string[];
  uploadedBy?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  id?: string;
  url?: string;
  path?: string;
  size?: number;
  type?: string;
}

export interface DocumentQuery {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  sortOrder: 'asc' | 'desc';
}

export interface DocumentPage {
  documents: Document[];
  total: number;
}

/* ==================== Helpers (hors classe) ==================== */

/** SQLite renvoie des dates UTC sans fuseau (« 2026-01-09 23:30:00 »). */
const SQLITE_UTC_DATE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const toDate = (value: string) =>
  new Date(SQLITE_UTC_DATE.test(value) ? `${value.replace(' ', 'T')}Z` : value);

function firstOf<T>(...vals: (T | undefined | null | '')[]): T | undefined {
  return vals.find((v) => v !== undefined && v !== null && v !== '') as T | undefined;
}

function normalizeListResponse(resp: unknown): DocumentApi[] {
  if (Array.isArray(resp)) return resp as DocumentApi[];
  const r = resp as Record<string, unknown>;
  return ((r?.['data'] ?? r?.['items'] ?? r?.['documents'] ?? []) as DocumentApi[]);
}

function randomThumbnail(): string {
  const thumbnails = [
    'https://images.pexels.com/photos/590022/pexels-photo-590022.jpeg?w=300&h=200&fit=crop',
    'https://images.pexels.com/photos/416405/pexels-photo-416405.jpeg?w=300&h=200&fit=crop',
    'https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?w=300&h=200&fit=crop',
    'https://images.pexels.com/photos/1181467/pexels-photo-1181467.jpeg?w=300&h=200&fit=crop',
  ];
  return thumbnails[Math.floor(Math.random() * thumbnails.length)];
}

/* ==================== Service ==================== */

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private changesSubject = new Subject<void>();
  /** Émet après chaque dépôt ou suppression réussi. */
  readonly changes$ = this.changesSubject.asObservable();

  /** Documents les plus récents, rechargés après chaque changement. */
  private recentDocuments$ = this.changes$.pipe(
    startWith(undefined),
    switchMap(() =>
      this.apiService.get<unknown>('/documents').pipe(
        map((resp) => normalizeListResponse(resp).map(this.mapApiDocumentToDocument)),
        catchError(() => of([] as Document[]))
      )
    ),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  constructor(
    private apiService: ApiService,
    private message: NzMessageService
  ) {}

  /* -------- Conversion -------- */

  private mapApiDocumentToDocument = (apiDoc: DocumentApi): Document => {
    const uuid = firstOf<string>(apiDoc?.uuid, apiDoc?.id) as string;
    const name =
      firstOf<string>(apiDoc?.displayName, apiDoc?.originalName, apiDoc?.fileName) ?? 'Sans nom';

    const mime =
      firstOf<string>(apiDoc?.mimeType, apiDoc?.type) ?? 'application/octet-stream';

    const url =
      firstOf<string>(apiDoc?.fileUrl, apiDoc?.url, apiDoc?.path) ??
      (uuid ? `/api/documents/${uuid}/download` : undefined);

    const size = firstOf<number>(apiDoc?.fileSize, apiDoc?.size) ?? 0;

    const created =
      firstOf<string>(apiDoc?.createdAt, apiDoc?.created_at) ?? new Date().toISOString();
    const updated = firstOf<string>(apiDoc?.updatedAt, apiDoc?.updated_at, created) as string;

    const categoryName =
      firstOf<string>(apiDoc?.category?.name, apiDoc?.categoryName) ?? '';

    return {
      id: uuid,
      name,
      fileName: firstOf<string>(apiDoc?.originalName, apiDoc?.fileName) ?? name,
      type: getFileTypeFromMime(mime),
      size,
      uploadDate: toDate(created),
      lastModified: toDate(updated),
      category: categoryName,
      uploadedBy: apiDoc?.uploadedBy ?? '',
      tags: apiDoc?.tags ?? [],
      description: apiDoc?.description ?? name,
      url,
      thumbnailUrl: randomThumbnail(),
    };
  };

  /* -------- API publique -------- */

  getDocuments(): Observable<Document[]> {
    return this.recentDocuments$;
  }

  /** Cherche, filtre, trie et pagine sur l'ensemble des documents du serveur. */
  searchDocuments(query: DocumentQuery): Observable<DocumentPage> {
    return this.apiService
      .get<{ documents: DocumentApi[]; pagination: { total: number } }>('/documents', query)
      .pipe(
        map(({ documents, pagination }) => ({
          documents: documents.map(this.mapApiDocumentToDocument),
          total: pagination.total,
        }))
      );
  }

  uploadDocument(
    file: File,
    metadata: {
      displayName: string;
      description?: string;
      categoryId?: number;
      tags?: string;
    }
  ): Observable<unknown> {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('displayName', metadata.displayName);
    if (metadata.description) formData.append('description', metadata.description);
    if (metadata.categoryId) formData.append('categoryId', metadata.categoryId.toString());
    if (metadata.tags) formData.append('tags', metadata.tags);

    return this.apiService.upload<Record<string, unknown>>('/documents/upload', formData).pipe(
      map((response) => {
        this.changesSubject.next();
        return response?.['document'] ?? response;
      })
    );
  }

  deleteDocument(id: string): void {
    this.apiService.delete(`/documents/${id}`).subscribe({
      next: () => {
        this.message.success('Document supprimé avec succès');
        this.changesSubject.next();
      },
      // Le message d'erreur est affiché par errorInterceptor.
      error: () => {},
    });
  }

  downloadDocument(uuid: string, fileName: string): void {
    this.apiService.download(`/documents/${uuid}/download`).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        this.message.success('Téléchargement démarré');
      },
      error: () => {
        this.message.error('Erreur lors du téléchargement');
      },
    });
  }

  getDocumentBlob(id: string): Observable<Blob> {
    return this.apiService.download(`/documents/${id}/download`);
  }

  sendDocumentsByEmail(emailData: {
    recipient: string;
    subject: string;
    message: string;
    documentIds: string[];
  }): Observable<unknown> {
    return this.apiService.post('/documents/send-email', emailData).pipe(
      map((response) => {
        this.message.success('Email envoyé avec succès');
        return response;
      })
    );
  }
}
