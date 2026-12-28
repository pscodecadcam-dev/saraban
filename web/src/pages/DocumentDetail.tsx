import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { call, errorText } from '../api';
import DocActions from '../components/DocActions';
import FileViewer from '../components/FileViewer';
import { Alert, Spinner } from '../components/ui';
import { partyLabel, regLabel, thaiDate, typeLabel } from '../format';
import type { Doc, OcrStatus } from '../types';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ocrText: Record<OcrStatus, string> = {
  none: '',
  pending: 'กำลังรออ่านข้อความจากไฟล์ (ประมาณ 5-10 นาที)',
  done: '',
  error: 'อ่านข้อความจากไฟล์ไม่สำเร็จ ลองอัปโหลดไฟล์ใหม่',
};

export default function DocumentDetail() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [data, setData] = useState<{ doc: Doc; content: string } | null>(null);
  const [error, setError] = useState('');
  const [fileReady, setFileReady] = useState(false);
  const onReady = useCallback(() => setFileReady(true), []);

  useEffect(() => {
    call<{ doc: Doc; content: string }>('documents.get', { id })
      .then(setData)
      .catch((e: unknown) => setError(errorText(e)));
  }, [id]);

  const doc = data?.doc;
  const visual = !!doc?.hasFile && doc.mimeType !== DOCX;
  const printReady = !!doc && (!visual || fileReady);

  useEffect(() => {
    if (!printReady || params.get('print') !== '1') return;
    const timer = setTimeout(() => {
      setParams({}, { replace: true });
      window.print();
    }, 300);
    return () => clearTimeout(timer);
  }, [printReady, params, setParams]);

  if (error) return <Alert>{error}</Alert>;
  if (!doc || !data) return <Spinner />;

  const rows: [string, string][] = [
    ['ทะเบียน', `${typeLabel(doc.type)} ${regLabel(doc)}`],
    ['วันลงทะเบียน', thaiDate(doc.regDate)],
    ['เลขหนังสือ', doc.docNo],
    ['ลงวันที่', thaiDate(doc.docDate)],
    ['หน่วยงานเจ้าของเรื่อง', doc.ownerAgency || '-'],
    [partyLabel(doc.type), doc.fromTo],
    ['ชั้นความเร็ว', doc.urgency],
    ['ไฟล์', doc.fileName || '-'],
  ];

  return (
    <article className="space-y-3">
      <button type="button" className="btn print:hidden" onClick={() => navigate('/')}>← กลับหน้าค้นหา</button>
      <DocActions doc={doc} onDeleted={() => navigate('/')} onPrint={() => window.print()} printDisabled={!printReady} />
      <section className={`card space-y-2 ${visual ? 'print:hidden' : ''}`}>
        <h1 className="break-words text-lg font-medium">{doc.subject}</h1>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-slate-500">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="font-medium">สรุปย่อ</h2>
        <p className="whitespace-pre-wrap break-words text-sm">{doc.summary || '-'}</p>
      </section>
      {ocrText[doc.ocrStatus] && <div className="print:hidden"><Alert tone={doc.ocrStatus === 'error' ? 'error' : 'success'}>{ocrText[doc.ocrStatus]}</Alert></div>}
      {visual && <FileViewer id={doc.id} mimeType={doc.mimeType} onReady={onReady} />}
      {data.content && (
        <section className={`card ${visual ? 'print:hidden' : ''}`}>
          <h2 className="mb-2 font-medium">ข้อความจากไฟล์</h2>
          <p className="whitespace-pre-wrap break-words text-sm">{data.content}</p>
        </section>
      )}
    </article>
  );
}
