import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Réserve une page aux utilisateurs connectés. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;

  auth.clear();
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Évite la page de connexion à un utilisateur déjà connecté. */
export const loginGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return inject(Router).createUrlTree(['/dashboard']);

  // Un jeton expiré, joint à la demande de connexion, la ferait refuser.
  auth.clear();
  return true;
};
