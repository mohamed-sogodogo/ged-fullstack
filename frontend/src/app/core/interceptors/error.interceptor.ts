import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { NzMessageService } from 'ng-zorro-antd/message';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';

const DEFAULT_MESSAGES: Record<number, string> = {
  0: 'Impossible de contacter le serveur. Vérifiez votre connexion.',
  400: 'Demande invalide. Vérifiez les informations saisies.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  413: 'Fichier trop volumineux.',
  500: 'Erreur serveur. Veuillez réessayer.',
  502: 'Service indisponible. Veuillez réessayer.',
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const message = inject(NzMessageService);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        message.error(
          error.error?.detail ??
            DEFAULT_MESSAGES[error.status] ??
            `Erreur inattendue (${error.status}).`
        );
      } else if (auth.user()) {
        // Sans session, le 401 vient de la page de connexion, qui affiche sa propre erreur.
        message.error('Session expirée. Veuillez vous reconnecter.');
        auth.expire();
      }
      return throwError(() => error);
    })
  );
};
