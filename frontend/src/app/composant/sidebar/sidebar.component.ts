import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterModule,
    NzLayoutModule,
    NzMenuModule,
    NzIconModule,
    NzAvatarModule,
    NzTypographyModule,
    NzDividerModule,
    NzSpaceModule,
    NzButtonModule,
    NzToolTipModule,
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
  host: { '[class.collapsed]': 'isCollapsed' },
})
export class SidebarComponent {
  private auth = inject(AuthService);

  isCollapsed = false;
  isMobileOpen = false;
  readonly currentUser = this.auth.user;

  toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
  }

  openMobileSidebar(): void {
    this.isCollapsed = false;
    this.isMobileOpen = true;
  }

  closeMobileSidebar(): void {
    this.isMobileOpen = false;
  }

  logout(): void {
    this.auth.logout();
  }
}
