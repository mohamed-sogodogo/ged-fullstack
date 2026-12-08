import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NzMessageService } from 'ng-zorro-antd/message';
import { LoginComponent } from '../../composant/login/login.component';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { authGuard, loginGuard } from './auth.guard';
import { AuthService, Session } from './auth.service';

@Component({ template: 'page protégée' })
class PageComponent {}

const HOUR = 3_600_000;

function session(expiresIn = HOUR): Session {
  return {
    token: 'jeton',
    expiresAt: new Date(Date.now() + expiresIn).toISOString(),
    user: { uuid: '1', email: 'alice@example.test', firstName: 'Alice', lastName: 'Test', role: 'user' },
  };
}

describe('Connexion', () => {
  let http: HttpTestingController;
  let message: jasmine.SpyObj<NzMessageService>;

  beforeEach(() => {
    localStorage.clear();
    message = jasmine.createSpyObj('NzMessageService', ['success', 'error']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'login', component: LoginComponent, canActivate: [loginGuard] },
          { path: 'dashboard', component: PageComponent, canActivate: [authGuard] },
          { path: 'documents', component: PageComponent, canActivate: [authGuard] },
        ]),
        { provide: NzMessageService, useValue: message },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => localStorage.clear());

  const url = () => TestBed.inject(Router).url;

  function submit(harness: RouterTestingHarness): void {
    const page = harness.routeNativeElement!;
    for (const [selector, value] of [
      ['input[type=email]', 'alice@example.test'],
      ['input[type=password]', 'secret'],
    ]) {
      const input = page.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    page.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    harness.detectChanges();
  }

  it('demande la connexion, puis revient à la page demandée', async () => {
    const harness = await RouterTestingHarness.create('/documents?x=1');
    expect(url()).toBe('/login?returnUrl=%2Fdocuments%3Fx%3D1');

    submit(harness);
    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual({ email: 'alice@example.test', password: 'secret' });
    request.flush(session());
    await harness.fixture.whenStable();

    expect(url()).toBe('/documents?x=1');
    expect(TestBed.inject(AuthService).user()?.firstName).toBe('Alice');
  });

  it("ignore une adresse de retour extérieure à l'application", async () => {
    const harness = await RouterTestingHarness.create('/login?returnUrl=%2F%2Fexemple.test');
    submit(harness);
    http.expectOne('/api/auth/login').flush(session());
    await harness.fixture.whenStable();

    expect(url()).toBe('/dashboard');
  });

  it('signale des identifiants faux sans parler de session expirée', async () => {
    const harness = await RouterTestingHarness.create('/login');
    submit(harness);
    http.expectOne('/api/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();

    expect(harness.routeNativeElement!.textContent).toContain('Email ou mot de passe incorrect');
    expect(message.error).not.toHaveBeenCalled();
    expect(url()).toBe('/login');
  });

  it('garde la session après un rechargement, sauf si elle a expiré', async () => {
    localStorage.setItem('ged_session', JSON.stringify(session()));
    const harness = await RouterTestingHarness.create('/documents');
    expect(url()).toBe('/documents');
    await harness.navigateByUrl('/login');
    expect(url()).toBe('/dashboard');

    jasmine.clock().install().mockDate(new Date(Date.now() + 2 * HOUR));
    try {
      await harness.navigateByUrl('/documents');
    } finally {
      jasmine.clock().uninstall();
    }
    expect(url()).toBe('/login?returnUrl=%2Fdocuments');
    expect(TestBed.inject(AuthService).user()).toBeNull();
  });

  it('se reconnecte du premier coup après une session expirée', async () => {
    localStorage.setItem('ged_session', JSON.stringify(session()));
    const harness = await RouterTestingHarness.create('/documents');

    jasmine.clock().install().mockDate(new Date(Date.now() + 2 * HOUR));
    try {
      await harness.navigateByUrl('/login');
    } finally {
      jasmine.clock().uninstall();
    }
    expect(url()).toBe('/login');
    expect(TestBed.inject(AuthService).user()).toBeNull();

    submit(harness);
    expect(http.expectOne('/api/auth/login').request.headers.has('Authorization')).toBeFalse();
  });

  it('ignore une session illisible', () => {
    localStorage.setItem('ged_session', '{cassé');
    expect(TestBed.inject(AuthService).user()).toBeNull();
  });

  it('envoie le jeton, et redemande la connexion une seule fois quand le serveur le refuse', async () => {
    localStorage.setItem('ged_session', JSON.stringify(session()));
    const harness = await RouterTestingHarness.create('/documents');
    const client = TestBed.inject(HttpClient);
    client.get('/api/a').subscribe({ error: () => {} });
    client.get('/api/b').subscribe({ error: () => {} });

    for (const path of ['/api/a', '/api/b']) {
      const request = http.expectOne(path);
      expect(request.request.headers.get('Authorization')).toBe('Bearer jeton');
      request.flush(null, { status: 401, statusText: 'Unauthorized' });
    }
    await harness.fixture.whenStable();

    expect(url()).toBe('/login?returnUrl=%2Fdocuments');
    expect(localStorage.getItem('ged_session')).toBeNull();
    expect(message.error).toHaveBeenCalledOnceWith('Session expirée. Veuillez vous reconnecter.');
  });

  it('efface la session à la déconnexion', async () => {
    localStorage.setItem('ged_session', JSON.stringify(session()));
    const harness = await RouterTestingHarness.create('/documents');
    TestBed.inject(AuthService).logout();
    await harness.fixture.whenStable();

    expect(url()).toBe('/login');
    expect(localStorage.getItem('ged_session')).toBeNull();
  });

  for (const [status, body, expected] of [
    [400, { detail: "Ce type de fichier n'est pas accepté." }, "Ce type de fichier n'est pas accepté."],
    [413, '<html>', 'Fichier trop volumineux.'],
    [502, null, 'Service indisponible. Veuillez réessayer.'],
  ] as const) {
    it(`affiche un message clair pour une erreur ${status}`, () => {
      TestBed.inject(HttpClient).get('/api/a').subscribe({ error: () => {} });
      http.expectOne('/api/a').flush(body, { status, statusText: 'Erreur' });
      expect(message.error).toHaveBeenCalledOnceWith(expected);
    });
  }
});
