import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./composant/dashboard/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
  },
  {
    path: 'documents',
    loadComponent: () =>
      import('./composant/documents/documents.component').then(
        (m) => m.DocumentsComponent
      ),
  },
  {
    path: 'upload',
    loadComponent: () =>
      import('./composant/documents/documents-upload/upload.component').then(
        (m) => m.UploadComponent
      ),
  },
  { path: '**', redirectTo: '/dashboard' },
];
