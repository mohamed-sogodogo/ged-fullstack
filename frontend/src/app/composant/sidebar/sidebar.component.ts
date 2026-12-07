import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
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
  isCollapsed = false;
  isMobileOpen = false;
  currentUser = {
    firstName: 'Admin',
    lastName: 'User',
    role: 'admin'
  };

  constructor() {}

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
    console.log('Logout - À implémenter plus tard');
  }
}
