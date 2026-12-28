import type { SearchQuery } from './types';

export const emptyQuery: SearchQuery = {
  type: '',
  regFrom: '',
  regTo: '',
  docNo: '',
  docFrom: '',
  docTo: '',
  subject: '',
  agency: '',
  content: '',
};

/** จำเงื่อนไขค้นหาไว้ตอนกดกลับจากหน้าอื่น */
export const searchMemory = { query: emptyQuery, page: 1 };

export function resetSearch(): void {
  searchMemory.query = emptyQuery;
  searchMemory.page = 1;
}
