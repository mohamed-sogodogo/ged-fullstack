import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { ApiService } from '../../services/api.service';

export interface User {
  uuid: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'user';
}

export interface Session {
  token: string;
  expiresAt: string;
  user: User;
}

const STORAGE_KEY = 'ged_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);
  private session = signal<Session | null>(readSession());

  readonly user = computed(() => this.session()?.user ?? null);

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  isAuthenticated(): boolean {
    const session = this.session();
    return session !== null && !hasExpired(session);
  }

  login(email: string, password: string): Observable<User> {
    return this.api.post<Session>('/auth/login', { email, password }).pipe(
      tap((session) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        this.session.set(session);
      }),
      map((session) => session.user)
    );
  }

  logout(): void {
    this.clear();
    this.router.navigate(['/login']);
  }

  /** Redemande la connexion, puis ramène à la page en cours. */
  expire(): void {
    this.clear();
    this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }
}

function hasExpired(session: Session): boolean {
  return !(new Date(session.expiresAt).getTime() > Date.now());
}

function readSession(): Session | null {
  try {
    const session: Session | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return session && !hasExpired(session) ? session : null;
  } catch {
    return null;
  }
}
