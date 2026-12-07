import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NzMessageService } from 'ng-zorro-antd/message';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const message = inject(NzMessageService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      switch (error.status) {
        case 0:
          message.error('Impossible de contacter le serveur. Vérifiez votre connexion.');
          break;
        case 401:
          message.error('Session expirée. Veuillez vous reconnecter.');
          break;
        case 403:
          message.error('Accès refusé.');
          break;
        case 404:
          message.error('Ressource introuvable.');
          break;
        case 500:
          message.error('Erreur serveur. Veuillez réessayer.');
          break;
        default:
          message.error(`Erreur inattendue (${error.status}).`);
      }
      return throwError(() => error);
    })
  );
};
