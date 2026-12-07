import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Appels HTTP vers l'API. Le jeton est ajouté par authInterceptor. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  /** Les paramètres null ou undefined ne sont pas envoyés. */
  get<T>(endpoint: string, params: object = {}): Observable<T> {
    const defined = Object.entries(params).filter(([, value]) => value !== null && value !== undefined);
    return this.http.get<T>(this.url(endpoint), {
      params: new HttpParams({ fromObject: Object.fromEntries(defined) }),
    });
  }

  post<T>(endpoint: string, data: unknown): Observable<T> {
    return this.http.post<T>(this.url(endpoint), data);
  }

  delete<T>(endpoint: string): Observable<T> {
    return this.http.delete<T>(this.url(endpoint));
  }

  download(endpoint: string): Observable<Blob> {
    return this.http.get(this.url(endpoint), { responseType: 'blob' });
  }

  private url(endpoint: string): string {
    return `${environment.apiUrl}${endpoint}`;
  }
}
