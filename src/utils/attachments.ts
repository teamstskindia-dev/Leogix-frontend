import type { Attachment } from '@/types';

export const MAX_ATTACHMENTS = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// What the file picker offers (the backend checks the real contents too)
export const ACCEPTED_FILES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  '.pdf', '.docx', '.xlsx', '.pptx',
  '.txt', '.md', '.csv', '.tsv', '.json', '.xml', '.html', '.log', '.yaml', '.yml', '.sql',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.go', '.rs', '.rb', '.php', '.css',
].join(',');

// Narrower pickers for the "+" menu entries
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
export const DOCUMENT_ACCEPT = '.pdf,.docx,.xlsx,.pptx,.csv,.txt,.md';

// Photos are shrunk before upload: faster on mobile data, and models see them just as well
const MAX_IMAGE_SIDE = 2048;
const RESIZE_ABOVE_BYTES = 1.5 * 1024 * 1024;

export const isImageType = (type: string) => /^image\/(jpeg|png|webp|gif)$/.test(type);

export const formatBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** Large or huge-resolution photos become a JPEG of at most 2048px; everything else is untouched. */
export async function prepareForUpload(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || typeof createImageBitmap === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= RESIZE_ABOVE_BYTES) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff'; // transparent PNG areas would turn black in a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Uploads one file; returns the stored attachment or throws with a readable message. */
export async function uploadFile(file: File): Promise<Attachment> {
  const body = new FormData();
  body.append('file', file, file.name);
  const res = await fetch('/api/uploads', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.id !== 'string') throw new Error(data.error || 'Could not upload the file. Please try again.');
  return data as Attachment;
}

export const attachmentUrl = (id: string) => `/api/uploads/${encodeURIComponent(id)}`;
// Saves the file under its name. Files are served from a storage link on another domain, where
// <a download> is ignored, so the server is asked to send it as a download instead
export const attachmentDownloadUrl = (id: string) => `${attachmentUrl(id)}?download=1`;
