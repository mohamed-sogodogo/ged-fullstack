import JSZip from 'jszip';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';

export interface ExcelSheet {
  name: string;
  html: string;
}

export interface PptSlide {
  title: string;
  content: string[];
  slideNumber: number;
}

const WORD_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 2rem; background: #f8fafc; }
  .content { background: white; padding: 2rem; border-radius: 8px; max-width: 900px; margin: 0 auto; line-height: 1.6; }
  p { margin: 0.5rem 0; }
  h1, h2, h3, h4, h5, h6 { margin: 1.5rem 0 0.75rem 0; }
  table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
  td, th { border: 1px solid #e2e8f0; padding: 0.75rem; text-align: left; }
  th { background: #f1f5f9; font-weight: 600; }
  img { max-width: 100%; height: auto; }
  ul, ol { margin: 0.75rem 0; padding-left: 1.5rem; }
  li { margin: 0.25rem 0; }
`;

const EXCEL_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 2rem; background: #f8fafc; }
  .content { background: white; padding: 2rem; border-radius: 8px; max-width: 1200px; margin: 0 auto; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; margin: 0; }
  td, th { border: 1px solid #d1d5db; padding: 0.75rem; text-align: left; }
  th { background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; font-weight: 600; }
  tr:nth-child(even) { background: #f9fafb; }
  tr:hover { background: #f0fdf4; }
`;

function page(styles: string, content: string): string {
  return `<!DOCTYPE html>
    <html>
      <head><meta charset="utf-8"><style>${styles}</style></head>
      <body><div class="content">${content}</div></body>
    </html>`;
}

export async function readWord(file: File): Promise<string> {
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return page(WORD_STYLES, value);
}

export async function readExcel(file: File): Promise<ExcelSheet[]> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return workbook.SheetNames.map((name) => ({
    name,
    html: page(EXCEL_STYLES, XLSX.utils.sheet_to_html(workbook.Sheets[name])),
  }));
}

export async function readPowerPoint(file: File): Promise<PptSlide[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const numberOf = (name: string) => Number(name.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1]);
  const names = Object.keys(zip.files)
    .filter((name) => numberOf(name) > 0)
    .sort((a, b) => numberOf(a) - numberOf(b));
  if (names.length === 0) throw new Error('Aucune diapositive trouvée dans le fichier');

  return Promise.all(
    names.map(async (name, index) => parseSlide(await zip.files[name].async('string'), index + 1))
  );
}

function parseSlide(xml: string, slideNumber: number): PptSlide {
  const slide = new DOMParser().parseFromString(xml, 'application/xml');
  let title = '';
  const content: string[] = [];

  for (const shape of elements(slide, 'sp')) {
    const paragraphs = elements(shape, 'p')
      .map((paragraph) => elements(paragraph, 't').map((text) => text.textContent).join('').trim())
      .filter((text) => text !== '');
    const isTitle = elements(shape, 'ph').some((placeholder) =>
      ['title', 'ctrTitle'].includes(placeholder.getAttribute('type') ?? '')
    );

    if (!isTitle) content.push(...paragraphs);
    else if (paragraphs.length > 0) title = paragraphs.join(' ');
  }

  return { title: title || `Diapositive ${slideNumber}`, content, slideNumber };
}

/** Cherche par nom, sans tenir compte du préfixe (`a:`, `p:`). */
function elements(parent: Document | Element, name: string): Element[] {
  return Array.from(parent.getElementsByTagNameNS('*', name));
}

/** FileReader reconnaît aussi l'UTF-16, contrairement à `file.text()`. */
export function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
