import { useState } from 'react';
import { Link } from 'react-router-dom';
import { call, errorText } from '../api';
import { useApp } from '../context';
import { exportWord } from '../exportWord';
import { downloadFile } from '../files';
import type { Doc } from '../types';
import { Alert } from './ui';

interface Props {
  doc: Doc;
  onDeleted: () => void;
  /** ถ้าไม่ระบุ ปุ่มพิมพ์จะเปิดหน้าฉบับเต็มแล้วพิมพ์ */
  onPrint?: () => void;
  printDisabled?: boolean;
}

export default function DocActions({ doc, onDeleted, onPrint, printDisabled }: Props) {
  const { user } = useApp();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const run = async (name: string, task: () => Promise<void>) => {
    setBusy(name);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy('');
    }
  };

  const remove = () => {
    if (!window.confirm(`ลบ "${doc.subject}" ใช่หรือไม่`)) return;
    void run('delete', async () => {
      await call('documents.delete', { id: doc.id });
      onDeleted();
    });
  };

  return (
    <div className="print:hidden">
      <div className="flex flex-wrap gap-2">
        {!onPrint && <Link className="btn" to={`/doc/${doc.id}`}>อ่านฉบับเต็ม</Link>}
        {doc.hasFile && (
          <button type="button" className="btn" disabled={!!busy} onClick={() => void run('download', () => downloadFile(doc.id))}>
            {busy === 'download' ? 'กำลังดาวน์โหลด...' : 'ดาวน์โหลด'}
          </button>
        )}
        {onPrint ? (
          <button type="button" className="btn" disabled={printDisabled} onClick={onPrint}>พิมพ์</button>
        ) : (
          <Link className="btn" to={`/doc/${doc.id}?print=1`}>พิมพ์</Link>
        )}
        <button type="button" className="btn" disabled={!!busy} onClick={() => void run('word', () => exportWord(doc.id))}>
          {busy === 'word' ? 'กำลังสร้าง...' : 'Export Word'}
        </button>
        <Link className="btn" to={`/edit/${doc.id}`}>แก้ไข</Link>
        {user.role === 'admin' && (
          <button type="button" className="btn btn-danger" disabled={!!busy} onClick={remove}>ลบ</button>
        )}
      </div>
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
    </div>
  );
}
