import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, discardPeriodicTasks, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Document } from '../../models/document.model';
import { DocumentsComponent } from './documents.component';
import { DocumentService } from './documents.service';

describe('DocumentsComponent', () => {
  const api = `${environment.apiUrl}/documents`;
  let fixture: ComponentFixture<DocumentsComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DocumentsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(DocumentsComponent);
    element = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
  });

  function expectList(params: Record<string, string>): TestRequest {
    const request = http.expectOne((req) => req.method === 'GET' && req.url === api);
    const sent = request.request.params;
    expect(Object.fromEntries(sent.keys().map((key) => [key, sent.get(key)!]))).toEqual(
      jasmine.objectContaining(params)
    );
    return request;
  }

  function flushList(request: TestRequest, names: string[], total: number): void {
    request.flush({
      documents: names.map((displayName) => ({ uuid: displayName, displayName })),
      pagination: { total },
    });
    settle();
  }

  function settle(): void {
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
  }

  function open(total = 26): void {
    settle();
    flushList(expectList({ page: '1', limit: '10', sortOrder: 'desc' }), ['Récent'], total);
  }

  function goToPage(page: number): void {
    element.querySelector<HTMLElement>(`.ant-pagination-item[title="${page}"]`)!.click();
    settle();
  }

  it('affiche la loupe dans le champ de recherche', fakeAsync(() => {
    open();
    expect(element.querySelector('.filters-card .ant-input-prefix .anticon-search')).not.toBeNull();
    discardPeriodicTasks();
  }));

  it('annonce tous les documents du serveur et charge la page demandée', fakeAsync(() => {
    open();
    expect(element.querySelector('.results-info')!.textContent).toContain('26');

    goToPage(3);
    flushList(expectList({ page: '3' }), ['Ancien'], 26);

    expect(element.querySelector('tbody')!.textContent).toContain('Ancien');
    discardPeriodicTasks();
  }));

  it('cherche sur le serveur, une fois la saisie terminée, depuis la première page', fakeAsync(() => {
    open();
    goToPage(2);
    flushList(expectList({ page: '2' }), ['Autre'], 26);

    const input = element.querySelector<HTMLInputElement>('input[nz-input]')!;
    for (const value of ['lo', 'loyer']) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      tick(100);
    }
    http.expectNone((req) => req.url === api);
    tick(300);

    flushList(expectList({ page: '1', search: 'loyer' }), ['Loyer'], 1);
    expect(element.querySelector('tbody')!.textContent).toContain('Loyer');
    discardPeriodicTasks();
  }));

  it('filtre les catégories sur le serveur', fakeAsync(() => {
    open();
    const component = fixture.componentInstance;
    expect(component.categories).toContain('Contrat');

    component.selectedCategory = 'Facture';
    component.onFilter();

    flushList(expectList({ page: '1', category: 'Facture' }), ['Loyer'], 1);
    discardPeriodicTasks();
  }));

  it('trie par date sur le serveur', fakeAsync(() => {
    open();
    element.querySelector<HTMLElement>('th.ant-table-column-has-sorters')!.click();
    settle();

    flushList(expectList({ page: '1', sortOrder: 'asc' }), ['Ancien'], 26);
    discardPeriodicTasks();
  }));

  it('revient à la dernière page existante quand la page affichée se vide', fakeAsync(() => {
    open(11);
    goToPage(2);
    flushList(expectList({ page: '2' }), ['Dernier'], 11);

    spyOn(window, 'confirm').and.returnValue(true);
    fixture.componentInstance.deleteDocument({ id: 'Dernier', name: 'Dernier' } as never);
    http.expectOne(`${api}/Dernier`).flush({});
    flushList(expectList({ page: '2' }), [], 10);

    flushList(expectList({ page: '1' }), ['Récent'], 10);
    expect(element.querySelector('tbody')!.textContent).toContain('Récent');
    tick(5000);
    discardPeriodicTasks();
  }));

  it("ne prétend pas que la liste est vide quand le serveur est en erreur", fakeAsync(() => {
    settle();
    expectList({ page: '1' }).flush(null, { status: 500, statusText: 'Server Error' });
    settle();

    expect(element.textContent).toContain('Documents indisponibles');
    expect(element.textContent).not.toContain('Aucun document trouvé');
    discardPeriodicTasks();
  }));

  function doc(name: string, fileName: string, mimeType: string): Document {
    return { id: name, name, fileName, mimeType } as Document;
  }

  it("télécharge un document sous son nom d'origine", () => {
    const download = spyOn(TestBed.inject(DocumentService), 'downloadDocument');

    fixture.componentInstance.downloadDocument(doc('Contrat V1.2', 'contrat_v1.2.docx', ''));

    expect(download).toHaveBeenCalledOnceWith('Contrat V1.2', 'contrat_v1.2.docx');
  });

  it("ouvre l'aperçu avec le type et le nom d'origine du fichier", () => {
    const component = fixture.componentInstance;

    component.previewDocument(doc('Logo', 'logo.webp', 'image/webp'));
    http.expectOne(`${api}/Logo/download`).flush(new Blob(['x']));

    expect(component.previewFileName).toBe('Logo');
    expect(component.previewFileType).toBe('image/webp');
    expect(component.previewFile!.type).toBe('image/webp');
    expect(component.previewFile!.name).toBe('logo.webp');
  });

  it("n'ouvre que le dernier aperçu demandé", () => {
    const component = fixture.componentInstance;

    component.previewDocument(doc('Lent', 'lent.pdf', 'application/pdf'));
    const slow = http.expectOne(`${api}/Lent/download`);
    component.previewDocument(doc('Rapide', 'rapide.pdf', 'application/pdf'));
    http.expectOne(`${api}/Rapide/download`).flush(new Blob(['x']));
    if (!slow.cancelled) slow.flush(new Blob(['x']));

    expect(component.previewFileName).toBe('Rapide');
  });

  it("garde la fenêtre d'email ouverte quand l'envoi échoue", () => {
    const component = fixture.componentInstance;
    component.showEmailModal = true;

    component.onSendEmail({ recipient: 'a@example.test', subject: 's', message: 'm', documentIds: ['1'] });
    expect(component.sendingEmail).toBeTrue();
    http.expectOne(`${api}/send-email`).flush(null, { status: 404, statusText: 'Not Found' });

    expect(component.showEmailModal).toBeTrue();
    expect(component.sendingEmail).toBeFalse();
  });
});
