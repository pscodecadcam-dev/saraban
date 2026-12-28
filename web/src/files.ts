import { call } from './api';
import type { FileData } from './types';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png';

export function checkFile(file: File): string {
  if (!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) return 'รองรับเฉพาะไฟล์ PDF, DOCX, JPG, PNG';
  if (file.size === 0) return 'ไฟล์ว่าง';
  if (file.size > MAX_FILE_BYTES) return 'ไฟล์ต้องไม่เกิน 10 MB';
  return '';
}

export function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

export function toBytes(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fetchFile = (id: string): Promise<FileData> => call<FileData>('files.get', { id });

export async function downloadFile(id: string): Promise<void> {
  const file = await fetchFile(id);
  saveBlob(new Blob([toBytes(file.base64)], { type: file.mimeType }), file.name);
}
