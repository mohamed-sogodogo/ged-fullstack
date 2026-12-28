import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { of, throwError } from 'rxjs';
import { DocumentService } from '../documents.service';
import { UploadComponent } from './upload.component';

describe('UploadComponent', () => {
  let fixture: ComponentFixture<UploadComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UploadComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(UploadComponent);
  });

  it('annonce le nombre de fichiers sélectionnés', () => {
    const file = new File(['x'], 'releve.pdf', { type: 'application/pdf' });
    fixture.componentInstance.onFileSelected({ target: { files: [file], value: '' } });
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('.files-alert')!;
    expect(alert.textContent).toContain('1 fichier(s) sélectionné(s)');
  });

  it('annonce le dossier sélectionné', () => {
    const component = fixture.componentInstance;
    const file = new File(['x'], 'releve.pdf', { type: 'application/pdf' });
    component.onFileSelected({ target: { files: [file], value: '' } });
    component.selectedFolderName = 'Banque';
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('.folder-alert')!;
    expect(alert.textContent).toContain('Banque');
    expect(alert.textContent).toContain('1 fichier(s) trouvé(s)');
  });

  it('garde les documents dans la liste quand le dépôt échoue', async () => {
    const component = fixture.componentInstance;
    spyOn(TestBed.inject(DocumentService), 'uploadDocument').and.returnValue(
      throwError(() => new Error('refus du serveur'))
    );
    spyOn(console, 'error');
    const file = new File(['x'], 'releve.pdf', { type: 'application/pdf' });
    component.onFileSelected({ target: { files: [file], value: '' } });

    await component.uploadAllDocuments();

    expect(component.documentsToUpload.length).toBe(1);
    expect(component.uploading).toBeFalse();
  });

  it('ne renvoie que les documents en échec après un dépôt partiel', async () => {
    const component = fixture.componentInstance;
    const upload = spyOn(TestBed.inject(DocumentService), 'uploadDocument').and.callFake((file) =>
      file.name === 'releve-b.pdf' ? throwError(() => new Error('refus du serveur')) : of({})
    );
    spyOn(console, 'error');
    const files = ['releve-a.pdf', 'releve-b.pdf'].map(
      (name) => new File([name], name, { type: 'application/pdf' })
    );
    component.onFileSelected({ target: { files, value: '' } });

    await component.uploadAllDocuments();
    expect(component.documentsToUpload.map((doc) => doc.file.name)).toEqual(['releve-b.pdf']);

    upload.calls.reset();
    await component.uploadAllDocuments();
    expect(upload.calls.allArgs().map(([file]) => file.name)).toEqual(['releve-b.pdf']);
  });

  describe('avec un dossier glissé', () => {
    const fileEntry = (name: string, type = 'application/pdf') => ({
      isFile: true,
      name,
      file: (found: (file: File) => void) => found(new File([name], name, { type })),
    });

    /** Comme Chrome, rend les entrées par lots de 100, puis une liste vide. */
    const folderEntry = (name: string, children: unknown[]) => ({
      isDirectory: true,
      name,
      createReader: () => {
        const left = [...children];
        return { readEntries: (found: (entries: unknown[]) => void) => found(left.splice(0, 100)) };
      },
    });

    async function drop(...entries: unknown[]): Promise<void> {
      const items = entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry }));
      fixture.componentInstance.onDrop({
        preventDefault: () => {},
        dataTransfer: { items },
      } as unknown as DragEvent);
      items.length = 0; // Le navigateur vide la liste dès la fin de l'évènement.
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    const added = () =>
      fixture.componentInstance.documentsToUpload.map((doc) => `${doc.folderPath}/${doc.file.name}`);

    it('ajoute les fichiers acceptés, sous-dossiers compris', async () => {
      await drop(
        folderEntry('Banque', [
          fileEntry('releve.pdf'),
          fileEntry('script.exe', 'application/x-msdownload'),
          folderEntry('2026', [fileEntry('janvier.pdf')]),
        ])
      );

      expect(added()).toEqual(['Banque/releve.pdf', 'Banque/2026/janvier.pdf']);
      expect(fixture.componentInstance.selectedFolderName).toBe('Banque');
    });

    it('ajoute plusieurs dossiers, même de plus de 100 fichiers', async () => {
      const many = Array.from({ length: 150 }, (_, i) => fileEntry(`page-${i}.pdf`));
      await drop(folderEntry('A', many), folderEntry('B', [fileEntry('b.pdf')]));

      expect(added().length).toBe(151);
      expect(added()).toContain('B/b.pdf');
    });

    it("prévient quand le dossier ne contient aucun fichier accepté", async () => {
      const warning = spyOn(TestBed.inject(NzMessageService), 'warning');
      await drop(folderEntry('Vide', []));

      expect(warning).toHaveBeenCalledTimes(1);
    });
  });

  it('propose un nom lisible pour un fichier accentué', () => {
    const component = fixture.componentInstance;
    const file = new File(['x'], 'relevé_été-2026.pdf', { type: 'application/pdf' });
    component.onFileSelected({ target: { files: [file], value: '' } });

    expect(component.documentsToUpload[0].name).toBe('Relevé Été 2026');
  });
});
