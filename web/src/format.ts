import type { Doc, DocType } from './types';

export function thaiDate(value: string): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}

/** วันที่วันนี้ตามเวลาไทย รูปแบบ yyyy-MM-dd */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const typeLabel = (type: DocType): string => (type === 'IN' ? 'หนังสือรับ' : 'หนังสือส่ง');
export const regLabel = (doc: Doc): string => `เลข${doc.type === 'IN' ? 'รับ' : 'ส่ง'} ${doc.regNo}/${doc.year + 543}`;
export const partyLabel = (type: DocType): string => (type === 'IN' ? 'รับจาก' : 'ส่งถึง');
