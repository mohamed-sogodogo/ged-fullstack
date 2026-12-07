import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => localStorage.clear());

  function render(): HTMLElement {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('affiche le menu à un utilisateur connecté', () => {
    const user = { uuid: '1', email: 'a@example.test', firstName: 'Alice', lastName: 'Test', role: 'user' };
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    localStorage.setItem('ged_session', JSON.stringify({ token: 'jeton', expiresAt, user }));

    const page = render();
    expect(page.querySelector('app-sidebar')).not.toBeNull();
    expect(page.querySelector('main router-outlet')).not.toBeNull();
  });

  it('cache le menu sans connexion', () => {
    const page = render();
    expect(page.querySelector('app-sidebar')).toBeNull();
    expect(page.querySelector('main router-outlet')).not.toBeNull();
  });
});
