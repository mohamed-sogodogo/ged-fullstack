import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NzMessageService } from 'ng-zorro-antd/message';
import { Document } from '../../models/document.model';
import { environment } from '../../../environments/environment';
import { DocumentService } from './documents.service';

describe('DocumentService', () => {
  const api = `${environment.apiUrl}/documents`;
  const failure = { status: 500, statusText: 'Server Error' };
  let service: DocumentService;
  let http: HttpTestingController;
  let message: jasmine.SpyObj<NzMessageService>;

  beforeEach(() => {
    message = jasmine.createSpyObj('NzMessageService', ['success', 'error']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NzMessageService, useValue: message },
      ],
    });
    service = TestBed.inject(DocumentService);
    http = TestBed.inject(HttpTestingController);
  });

  function flushList(documents: unknown[] = []): void {
    http.expectOne(api).flush({ documents });
  }

  it('reprend le nom du fichier et la personne qui a déposé le document', () => {
    let documents: Document[] = [];
    service.getDocuments().subscribe((value) => (documents = value));
    flushList([
      { uuid: '1', displayName: 'Relevé', originalName: 'releve.pdf', uploadedBy: 'Admin User' },
    ]);

    expect(documents[0]).toEqual(
      jasmine.objectContaining({ name: 'Relevé', fileName: 'releve.pdf', uploadedBy: 'Admin User' })
    );
  });

  it('lit les dates du serveur en UTC', () => {
    let documents: Document[] = [];
    service.getDocuments().subscribe((value) => (documents = value));
    flushList([{ uuid: '1', createdAt: '2026-01-09 23:30:00', updatedAt: '2026-01-10T08:00:00Z' }]);

    expect(documents[0].uploadDate.toISOString()).toBe('2026-01-09T23:30:00.000Z');
    expect(documents[0].lastModified.toISOString()).toBe('2026-01-10T08:00:00.000Z');
  });

  it("n'annonce pas de succès quand la suppression échoue", () => {
    service.getDocuments().subscribe();
    flushList();

    service.deleteDocument('1');
    http.expectOne(`${api}/1`).flush(null, failure);

    expect(message.success).not.toHaveBeenCalled();
    http.expectNone(api);
  });

  it('annonce la suppression et recharge la liste quand elle réussit', () => {
    service.getDocuments().subscribe();
    flushList();

    service.deleteDocument('1');
    http.expectOne(`${api}/1`).flush({});

    expect(message.success).toHaveBeenCalledTimes(1);
    flushList();
  });

  it("transmet l'échec d'un dépôt", () => {
    const onError = jasmine.createSpy('error');

    service.uploadDocument(new File(['x'], 'x.txt'), { displayName: 'x' }).subscribe({ error: onError });
    http.expectOne(`${api}/upload`).flush(null, failure);

    expect(onError).toHaveBeenCalled();
  });

  it("transmet l'échec d'un envoi par email", () => {
    const onError = jasmine.createSpy('error');

    service
      .sendDocumentsByEmail({ recipient: 'a@example.test', subject: 's', message: 'm', documentIds: ['1'] })
      .subscribe({ error: onError });
    http.expectOne(`${api}/send-email`).flush(null, failure);

    expect(onError).toHaveBeenCalled();
    expect(message.success).not.toHaveBeenCalled();
  });
});
