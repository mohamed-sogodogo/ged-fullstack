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
