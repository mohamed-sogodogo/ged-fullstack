import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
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
        provideNoopAnimations(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(UploadComponent);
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

  it('propose un nom lisible pour un fichier accentué', () => {
    const component = fixture.componentInstance;
    const file = new File(['x'], 'relevé_été-2026.pdf', { type: 'application/pdf' });
    component.onFileSelected({ target: { files: [file], value: '' } });

    expect(component.documentsToUpload[0].name).toBe('Relevé Été 2026');
  });
});
