import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { call, errorText } from '../api';
import DocActions from '../components/DocActions';
import { Alert, Spinner } from '../components/ui';
import { partyLabel, regLabel, thaiDate, typeLabel } from '../format';
import { emptyQuery, searchMemory } from '../searchMemory';
import type { Doc, SearchQuery, SearchResult } from '../types';

function Result({ doc, onDeleted }: { doc: Doc; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-teal-100 px-2 py-0.5 text-teal-900 dark:bg-teal-900 dark:text-teal-100">{typeLabel(doc.type)}</span>
        <span className="font-medium">{regLabel(doc)}</span>
        {doc.urgency !== 'ปกติ' && <span className="rounded bg-red-600 px-2 py-0.5 text-white">{doc.urgency}</span>}
        <span className="text-slate-500">วันลง{doc.type === 'IN' ? 'รับ' : 'ส่ง'} {thaiDate(doc.regDate)}</span>
      </div>
      <h2 className="break-words font-medium">{doc.subject}</h2>
      <p className="break-words text-sm text-slate-500">
        ที่ {doc.docNo} · {thaiDate(doc.docDate)} · {partyLabel(doc.type)} {doc.fromTo}
      </p>
      <button type="button" className="text-sm text-teal-700 underline dark:text-teal-400" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'ซ่อนสรุปย่อ' : 'สรุปย่อ'}
      </button>
      {open && <p className="whitespace-pre-wrap break-words text-sm">{doc.summary || 'ไม่ได้บันทึกสรุปย่อ'}</p>}
      <DocActions doc={doc} onDeleted={onDeleted} />
    </li>
  );
}

export default function Search() {
  const [form, setForm] = useState<SearchQuery>(searchMemory.query);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const search = useCallback(async (query: SearchQuery, page: number) => {
    const id = ++latest.current;
    searchMemory.query = query;
    searchMemory.page = page;
    setBusy(true);
    setError('');
    try {
      const data = await call<SearchResult>('documents.search', { ...query, page });
      if (id === latest.current) setResult(data);
    } catch (err) {
      if (id === latest.current) setError(errorText(err));
    } finally {
      if (id === latest.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    void search(searchMemory.query, searchMemory.page);
  }, [search]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void search(form, 1);
  };

  const input = (key: keyof SearchQuery, label: string, type = 'text') => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} type={type} className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <h1 className="text-lg font-medium sm:col-span-2 lg:col-span-3">ค้นหาหนังสือ</h1>
        <div>
          <label className="label" htmlFor="type">ประเภท</label>
          <select id="type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as SearchQuery['type'] })}>
            <option value="">ทั้งหมด</option>
            <option value="IN">หนังสือรับ</option>
            <option value="OUT">หนังสือส่ง</option>
          </select>
        </div>
        {input('regFrom', 'ลงรับ/ส่ง ตั้งแต่', 'date')}
        {input('regTo', 'ลงรับ/ส่ง ถึง', 'date')}
        {input('docNo', 'เลขหนังสือ')}
        {input('docFrom', 'วันที่หนังสือ ตั้งแต่', 'date')}
        {input('docTo', 'วันที่หนังสือ ถึง', 'date')}
        {input('subject', 'ชื่อเรื่อง')}
        {input('agency', 'หน่วยงาน')}
        {input('content', 'เนื้อหา')}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="btn btn-primary" disabled={busy}>ค้นหา</button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              setForm(emptyQuery);
              void search(emptyQuery, 1);
            }}
          >
            ล้างเงื่อนไข
          </button>
        </div>
      </form>

      {error && <Alert>{error}</Alert>}
      {busy && <Spinner text="กำลังค้นหา..." />}
      {result && !busy && (
        <>
          <p className="text-sm text-slate-500" role="status">พบ {result.total.toLocaleString('th-TH')} รายการ</p>
          <ul className="space-y-3">
            {result.items.map((doc) => (
              <Result key={doc.id} doc={doc} onDeleted={() => void search(searchMemory.query, searchMemory.page)} />
            ))}
          </ul>
          {result.pages > 1 && (
            <nav aria-label="แบ่งหน้า" className="flex items-center justify-center gap-3 text-sm">
              <button type="button" className="btn" disabled={result.page <= 1} onClick={() => void search(searchMemory.query, result.page - 1)}>ก่อนหน้า</button>
              <span>หน้า {result.page} / {result.pages}</span>
              <button type="button" className="btn" disabled={result.page >= result.pages} onClick={() => void search(searchMemory.query, result.page + 1)}>ถัดไป</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
