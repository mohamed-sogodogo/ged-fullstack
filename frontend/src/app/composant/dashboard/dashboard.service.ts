import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiService } from '../../services/api.service';

export interface Stats {
  totalDocuments: number;
  usersCount: number;
  recentDocuments: number;
}

interface DashboardResponse {
  overview: {
    totalDocuments: number;
    totalUsers: number;
    recentDocuments: number;
  };
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private apiService: ApiService) {}

  getStats(): Observable<Stats> {
    return this.apiService.get<DashboardResponse>('/stats/dashboard').pipe(
      map(({ overview }) => ({
        totalDocuments: overview.totalDocuments,
        usersCount: overview.totalUsers,
        recentDocuments: overview.recentDocuments,
      }))
    );
  }
}
