export const MIME_TYPE_MAP: Record<string, string> = {
  PDF: 'application/pdf',
  DOC: 'application/msword',
  DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  XLS: 'application/vnd.ms-excel',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  PPT: 'application/vnd.ms-powerpoint',
  PPTX: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  JPG: 'image/jpeg',
  JPEG: 'image/jpeg',
  PNG: 'image/png',
  GIF: 'image/gif',
  TXT: 'text/plain',
  XML: 'application/xml',
};

export function getMimeType(fileType: string): string {
  return MIME_TYPE_MAP[fileType?.toUpperCase()] ?? 'application/octet-stream';
}

export function getFileTypeFromMime(mimeType?: string): string {
  const m = (mimeType ?? '').toLowerCase();
  if (m.includes('pdf')) return 'PDF';
  if (m.includes('word') || m === 'application/msword') return 'DOC';
  if (m.includes('excel') || m.includes('sheet')) return 'XLS';
  if (m.includes('powerpoint') || m.includes('presentation')) return 'PPT';
  if (m.includes('image/jpeg') || m.includes('image/jpg')) return 'JPG';
  if (m.includes('image/png')) return 'PNG';
  if (m.startsWith('text/')) return 'TXT';
  return 'FILE';
}
