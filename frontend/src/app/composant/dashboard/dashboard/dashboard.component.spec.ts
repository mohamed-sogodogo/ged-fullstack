import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { Document } from '../../../models/document.model';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(DashboardComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('affiche les chiffres et les auteurs renvoyés par le serveur', () => {
    http
      .expectOne(`${environment.apiUrl}/stats/dashboard`)
      .flush({ overview: { totalDocuments: 12, totalUsers: 7, recentDocuments: 5 } });
    http.expectOne(`${environment.apiUrl}/documents`).flush({
      documents: [
        {
          uuid: '1',
          displayName: 'Relevé',
          uploadedBy: 'Camille Test',
          createdAt: '2026-01-10T10:00:00Z',
          updatedAt: '2026-02-15T10:00:00Z',
        },
      ],
    });
    fixture.detectChanges();

    const stats = [...fixture.nativeElement.querySelectorAll('.ant-statistic-content')].map(
      (stat: HTMLElement) => stat.textContent?.trim()
    );
    expect(stats).toEqual(['12', '15 février 2026', '7', '5']);
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('Camille Test');
  });

  it('signale que les statistiques sont indisponibles et garde le reste de la page', () => {
    http
      .expectOne(`${environment.apiUrl}/stats/dashboard`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    http.expectOne(`${environment.apiUrl}/documents`).flush({ documents: [] });
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Statistiques indisponibles');
    expect(page.querySelectorAll('.stat-card').length).toBe(0);
    expect(page.querySelectorAll('.action-card').length).toBe(3);
  });

  it("ouvre le dernier aperçu demandé, avec le type et le nom d'origine du fichier", () => {
    const component = fixture.componentInstance;
    const api = `${environment.apiUrl}/documents`;

    component.previewDocument({ id: '1', name: 'Lent', fileName: 'lent.pdf', mimeType: 'application/pdf' } as Document);
    const slow = http.expectOne(`${api}/1/download`);
    component.previewDocument({ id: '2', name: 'Logo', fileName: 'logo.gif', mimeType: 'image/gif' } as Document);
    http.expectOne(`${api}/2/download`).flush(new Blob(['x']));
    if (!slow.cancelled) slow.flush(new Blob(['x']));

    expect(component.previewFile!.name).toBe('logo.gif');
    expect(component.previewFile!.type).toBe('image/gif');
    expect(component.previewFileType).toBe('image/gif');
  });

  it('propose les actions rapides sous forme de liens, utilisables au clavier', () => {
    const links = [...fixture.nativeElement.querySelectorAll('.actions-grid a')].map(
      (link: HTMLElement) => link.getAttribute('href')
    );
    expect(links).toEqual(['/documents', '/upload', '/documents']);
  });
});
