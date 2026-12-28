export type DocType = 'IN' | 'OUT';
export type Urgency = 'ปกติ' | 'ด่วน' | 'ด่วนมาก' | 'ด่วนที่สุด';
export type OcrStatus = 'none' | 'pending' | 'done' | 'error';
export type Role = 'admin' | 'user';

export interface User {
  username: string;
  displayName: string;
  role: Role;
  active: boolean;
  mustChangePassword: boolean;
}

export interface DocInput {
  type: DocType;
  regDate: string;
  docNo: string;
  docDate: string;
  subject: string;
  ownerAgency: string;
  fromTo: string;
  urgency: Urgency;
  summary: string;
}

export interface Doc extends DocInput {
  id: string;
  regNo: number;
  year: number;
  hasFile: boolean;
  fileName: string;
  mimeType: string;
  fileSize: number;
  ocrStatus: OcrStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SearchQuery {
  type: '' | DocType;
  regFrom: string;
  regTo: string;
  docNo: string;
  docFrom: string;
  docTo: string;
  subject: string;
  agency: string;
  content: string;
}

export interface SearchResult {
  items: Doc[];
  total: number;
  page: number;
  pages: number;
}

export interface SiteInfo {
  agencyName: string;
  developerName: string;
  contact: string;
  visitCount: number;
}

export interface FileData {
  name: string;
  mimeType: string;
  base64: string;
}
