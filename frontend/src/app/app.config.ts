import { ApplicationConfig, importProvidersFrom, LOCALE_ID } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { routes } from './app.routes';
import { provideAnimations } from '@angular/platform-browser/animations';
import { NzConfig, NZ_CONFIG } from 'ng-zorro-antd/core/config';
import { fr_FR, provideNzI18n } from 'ng-zorro-antd/i18n';
import { registerLocaleData } from '@angular/common';
import fr from '@angular/common/locales/fr';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NZ_ICONS, NzIconModule } from 'ng-zorro-antd/icon';
import {
  FilePdfOutline,
  DownloadOutline,
  PrinterOutline,
  ZoomInOutline,
  ZoomOutOutline,
  CompressOutline,
  ExpandOutline,
  CloseOutline,
  CloseCircleOutline,
  InfoCircleOutline,
  FileOutline,
  CheckCircleOutline,
  FolderFill,
  MenuUnfoldOutline,
  MenuFoldOutline,
  DashboardOutline,
  FileTextOutline,
  UserOutline,
  LogoutOutline,
  MenuOutline,
  UploadOutline,
  SearchOutline,
  TagsOutline,
  CalendarOutline,
  FileWordOutline,
  FileExcelOutline,
  PictureOutline,
  ClockCircleOutline,
  ArrowRightOutline,
  ArrowLeftOutline,
  FileAddOutline,
  FolderOutline,
  FolderAddOutline,
  RightOutline,
  FilePptOutline,
  ReloadOutline,
  RotateLeftOutline,
  RotateRightOutline,
  SyncOutline,
} from '@ant-design/icons-angular/icons';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzProgressModule } from 'ng-zorro-antd/progress';

registerLocaleData(fr);

const ngZorroConfig: NzConfig = {
  message: { nzTop: 120 },
  notification: { nzTop: 240 },
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideAnimations(),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    importProvidersFrom(
      NzModalModule,
      NzButtonModule,
      NzIconModule,
      NzSpaceModule,
      NzAvatarModule,
      NzTypographyModule,
      NzBadgeModule,
      NzSpinModule,
      NzProgressModule

      // … autres NgZorro modules
    ),
    { provide: NZ_CONFIG, useValue: ngZorroConfig },
    { provide: LOCALE_ID, useValue: 'fr' },
    provideNzI18n(fr_FR),

    // 3) Enregistrer les icônes
    {
      provide: NZ_ICONS,
      useValue: [
        FilePdfOutline,
        DownloadOutline,
        PrinterOutline,
        ZoomInOutline,
        ZoomOutOutline,
        CompressOutline,
        ExpandOutline,
        CloseOutline,
        CloseCircleOutline,
        InfoCircleOutline,
        FileOutline,
        CheckCircleOutline,
        FolderFill,
        MenuUnfoldOutline,
        MenuFoldOutline,
        DashboardOutline,
        FileTextOutline,
        UserOutline,
        LogoutOutline,
        MenuOutline,
        UploadOutline,
        SearchOutline,
        TagsOutline,
        CalendarOutline,
        FileWordOutline,
        FileExcelOutline,
        PictureOutline,
        ClockCircleOutline,
        ArrowRightOutline,
        ArrowLeftOutline,
        FileAddOutline,
        FolderOutline,
        FolderAddOutline,
        RightOutline,
        FilePptOutline,
        ReloadOutline,
        RotateLeftOutline,
        RotateRightOutline,
        SyncOutline,
      ],
    },
  ],
};
