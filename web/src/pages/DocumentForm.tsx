import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { call, errorText } from '../api';
import { Alert, Spinner } from '../components/ui';
import { ACCEPT, checkFile, toBase64 } from '../files';
import { partyLabel, thaiDate, today, typeLabel } from '../format';
import type { Doc, DocInput, DocType, Urgency } from '../types';

const urgencies: Urgency[] = ['ปกติ', 'ด่วน', 'ด่วนมาก', 'ด่วนที่สุด'];

const blank = (type: DocType): DocInput => ({
  type,
  regDate: today(),
  docNo: '',
  docDate: today(),
  subject: '',
  ownerAgency: '',
  fromTo: '',
  urgency: 'ปกติ',
  summary: '',
});

export default function DocumentForm() {
  const { id, type } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<DocInput>(() => blank(type === 'out' ? 'OUT' : 'IN'));
  const [existing, setExisting] = useState<Doc | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!id);

  useEffect(() => {
    if (!id) return;
    call<{ doc: Doc }>('documents.get', { id })
      .then(({ doc }) => {
        setExisting(doc);
        setForm({
          type: doc.type,
          regDate: doc.regDate,
          docNo: doc.docNo,
          docDate: doc.docDate,
          subject: doc.subject,
          ownerAgency: doc.ownerAgency,
          fromTo: doc.fromTo,
          urgency: doc.urgency,
          summary: doc.summary,
        });
      })
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const pick = (next: File | undefined) => {
    if (!next || status) return;
    const problem = checkFile(next);
    setError(problem);
    setFile(problem ? null : next);
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (status) return;
    if (!form.subject.trim() || !form.docNo.trim() || !form.fromTo.trim()) {
      return setError(`กรุณากรอกเลขหนังสือ ชื่อเรื่อง และ${partyLabel(form.type)}`);
    }
    setError('');
    try {
      setStatus(file ? 'กำลังอ่านไฟล์...' : 'กำลังบันทึก...');
      const upload = file ? { name: file.name, base64: await toBase64(file) } : null;
      if (file) setStatus('กำลังอัปโหลด กรุณาอย่าปิดหน้านี้...');
      const saved = await call<{ id: string }>(id ? 'documents.update' : 'documents.create', {
        id,
        updatedAt: existing?.updatedAt,
        doc: form,
        file: upload,
      });
      navigate(`/doc/${saved.id}`);
    } catch (err) {
      setError(errorText(err));
      setStatus('');
    }
  };

  if (loading) return <Spinner />;
  if (id && !existing) return <Alert>{error}</Alert>;

  const input = (key: keyof DocInput, label: string, props: { type?: string; required?: boolean; maxLength?: number } = {}) => (
    <div>
      <label className="label" htmlFor={key}>{label}{props.required && <span className="text-red-600"> *</span>}</label>
      <input id={key} className="input" {...props} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      {props.type === 'date' && <span className="text-xs text-slate-500">{thaiDate(form[key])}</span>}
    </div>
  );

  const action = form.type === 'IN' ? 'รับ' : 'ส่ง';

  return (
    <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
      <h1 className="text-lg font-medium sm:col-span-2">{id ? 'แก้ไข' : 'นำเข้า'}{typeLabel(form.type)}</h1>
      {input('regDate', `วันลง${action}`, { type: 'date', required: true })}
      <div>
        <label className="label" htmlFor="urgency">ชั้นความเร็ว</label>
        <select id="urgency" className="input" value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value as Urgency })}>
          {urgencies.map((u) => <option key={u}>{u}</option>)}
        </select>
      </div>
      {input('docNo', 'เลขหนังสือ', { required: true, maxLength: 100 })}
      {input('docDate', 'วันที่หนังสือ', { type: 'date', required: true })}
      <div className="sm:col-span-2">{input('subject', 'ชื่อเรื่อง', { required: true, maxLength: 500 })}</div>
      {input('ownerAgency', 'หน่วยงานเจ้าของเรื่อง', { maxLength: 200 })}
      {input('fromTo', partyLabel(form.type), { required: true, maxLength: 200 })}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="summary">สรุปย่อ</label>
        <textarea id="summary" className="input" rows={4} maxLength={5000} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
      </div>
      <div className="sm:col-span-2">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={`block cursor-pointer rounded-xl border-2 border-dashed p-5 text-center text-sm focus-within:ring-2 focus-within:ring-teal-500 ${
            dragging ? 'border-teal-500 bg-teal-50 dark:bg-teal-950' : 'border-slate-300 dark:border-slate-700'
          }`}
        >
          <input type="file" accept={ACCEPT} className="sr-only" disabled={!!status} onChange={(e) => pick(e.target.files?.[0])} />
          <span className="block">ลากไฟล์มาวาง หรือกดเพื่อเลือกไฟล์ (PDF, DOCX, JPG, PNG ไม่เกิน 10 MB)</span>
          {file && <span className="mt-1 block font-medium">{file.name} ({(file.size / 1048576).toFixed(2)} MB) พร้อมอัปโหลด</span>}
          {!file && existing?.hasFile && <span className="mt-1 block text-slate-500">ไฟล์ปัจจุบัน: {existing.fileName} (เลือกใหม่เพื่อแทนที่)</span>}
        </label>
      </div>
      <div className="space-y-2 sm:col-span-2">
        {error && <Alert>{error}</Alert>}
        {status && <Spinner text={status} />}
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={!!status}>บันทึก</button>
          <button type="button" className="btn" disabled={!!status} onClick={() => navigate(-1)}>ยกเลิก</button>
        </div>
      </div>
    </form>
  );
}
