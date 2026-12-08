import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import * as icons from '@ant-design/icons-angular/icons';
import JSZip from 'jszip';
import { NZ_ICONS } from 'ng-zorro-antd/icon';
import * as XLSX from 'xlsx';
import { DocumentsPreviewComponent } from './documents-preview.component';

const OOXML = 'application/vnd.openxmlformats-officedocument';
const DOCX = `${OOXML}.wordprocessingml.document`;
const XLSX_TYPE = `${OOXML}.spreadsheetml.sheet`;
const PPTX = `${OOXML}.presentationml.presentation`;

function workbook(sheets: Record<string, string>): File {
  const book = XLSX.utils.book_new();
  for (const [name, text] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[text]]), name);
  }
  return new File([XLSX.write(book, { type: 'array', bookType: 'xlsx' })], 'classeur.xlsx', {
    type: XLSX_TYPE,
  });
}

async function zip(files: Record<string, string>, type: string): Promise<File> {
  const archive = new JSZip();
  for (const [path, content] of Object.entries(files)) archive.file(path, content);
  return new File([await archive.generateAsync({ type: 'arraybuffer' })], 'fichier', { type });
}

describe('DocumentsPreviewComponent', () => {
  let component: DocumentsPreviewComponent;
  let fixture: ComponentFixture<DocumentsPreviewComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DocumentsPreviewComponent],
      providers: [provideNoopAnimations(), { provide: NZ_ICONS, useValue: Object.values(icons) }],
    });
    fixture = TestBed.createComponent(DocumentsPreviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function open(file: File): void {
    fixture.componentRef.setInput('file', file);
    fixture.componentRef.setInput('fileName', file.name);
    fixture.componentRef.setInput('fileType', file.type);
    fixture.componentRef.setInput('fileSize', file.size);
    fixture.componentRef.setInput('isVisible', true);
    fixture.detectChanges();
  }

  async function waitFor<T>(read: () => T | null | undefined | false): Promise<T> {
    for (let i = 0; i < 100; i++) {
      fixture.detectChanges();
      const value = read();
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error("L'aperçu n'est pas apparu en une seconde");
  }

  const frame = () => document.querySelector<HTMLIFrameElement>('.preview-content iframe');
  const frameWith = (text: string) =>
    waitFor(() => (frame()?.getAttribute('srcdoc')?.includes(text) ? frame() : null));

  it('affiche un PDF et une image sans attente', () => {
    open(new File(['x'], 'a.pdf', { type: 'application/pdf' }));
    expect(frame()?.src).toContain('blob:');

    open(new File(['x'], 'a.webp', { type: 'image/webp' }));
    expect(document.querySelector<HTMLImageElement>('.image-viewer')?.src).toContain('blob:');
  });

  it('affiche un texte de plus de 2 Mo, isolé de l\'application', async () => {
    open(new File(['A'.repeat(3_000_000) + ' <b>fin</b>'], '<i>a</i>.txt', { type: 'text/plain' }));

    const iframe = await frameWith('&lt;b&gt;fin&lt;/b&gt;');
    expect(iframe.getAttribute('sandbox')).toBe('');
    expect(iframe.hasAttribute('src')).toBeFalse();
    expect(iframe.getAttribute('srcdoc')).toContain('&lt;i&gt;a&lt;/i&gt;.txt');
  });

  it('affiche un document Word, isolé de l\'application', async () => {
    const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const relations = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    open(
      await zip(
        {
          '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="${DOCX}.main+xml"/></Types>`,
          '_rels/.rels': `<Relationships xmlns="${relations}"><Relationship Id="r1" Type="${office}/officeDocument" Target="word/document.xml"/></Relationships>`,
          'word/document.xml': `<w:document xmlns:w="${word}"><w:body><w:p><w:r><w:t>Bonjour Word</w:t></w:r></w:p></w:body></w:document>`,
        },
        DOCX
      )
    );

    expect((await frameWith('Bonjour Word')).getAttribute('sandbox')).toBe('');
  });

  it('affiche chaque feuille d\'un classeur Excel', async () => {
    open(workbook({ Janvier: 'loyer', Février: 'assurance' }));
    expect((await frameWith('loyer')).getAttribute('sandbox')).toBe('');

    document.querySelectorAll<HTMLButtonElement>('.sheet-tab')[1].click();
    await frameWith('assurance');
  });

  it('affiche les caractères spéciaux d\'une présentation', async () => {
    const shape = (text: string, placeholder = '') =>
      `<p:sp><p:nvSpPr><p:nvPr>${placeholder}</p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
    open(
      await zip(
        {
          'ppt/slides/slide1.xml':
            '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
            shape('R&amp;D 2026', '<p:ph type="title"/>') +
            shape('marge &lt; 5 &#37;') +
            '</p:sld>',
        },
        PPTX
      )
    );
    await waitFor(() => document.querySelector('.ppt-slide'));

    expect(document.querySelector('.ppt-slide-title')!.textContent).toBe('R&D 2026');
    expect(document.querySelector('.ppt-content-item')!.textContent!.trim()).toBe('marge < 5 %');
  });

  it('ignore une conversion terminée après l\'ouverture d\'un autre document', async () => {
    const slow = workbook({ Feuille: 'ancien' });
    const content = await slow.arrayBuffer();
    let finish!: (content: ArrayBuffer) => void;
    slow.arrayBuffer = () => new Promise((resolve) => (finish = resolve));
    open(slow);
    open(workbook({ Feuille: 'nouveau' }));
    await frameWith('nouveau');

    finish(content);
    await new Promise((resolve) => setTimeout(resolve, 50));
    fixture.detectChanges();

    expect(frame()!.getAttribute('srcdoc')).toContain('nouveau');
  });

  it('signale un fichier illisible', async () => {
    open(new File(['pas un document'], 'a.docx', { type: DOCX }));
    await waitFor(() => document.querySelector('.preview-error'));
    expect(component.canRetry).toBeTrue();
  });

  it("télécharge le fichier sous son nom d'origine", () => {
    open(new File(['x'], 'contrat_v1.2.pdf', { type: 'application/pdf' }));
    fixture.componentRef.setInput('fileName', 'Contrat V1.2');
    let name = '';
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      name = this.download;
    });

    component.downloadFile();

    expect(name).toBe('contrat_v1.2.pdf');
  });
});
