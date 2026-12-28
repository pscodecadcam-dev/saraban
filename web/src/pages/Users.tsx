import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { call, errorText } from '../api';
import { Alert, Modal, Spinner } from '../components/ui';
import { useApp } from '../context';
import type { Role, User } from '../types';

interface Form {
  isNew: boolean;
  username: string;
  displayName: string;
  role: Role;
  active: boolean;
}

const blank: Form = { isNew: true, username: '', displayName: '', role: 'user', active: true };

export default function Users() {
  const { user: me } = useApp();
  const [users, setUsers] = useState<User[] | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [secret, setSecret] = useState<{ username: string; password: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers((await call<{ items: User[] }>('users.list')).items);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await task();
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const data = await call<{ tempPassword?: string }>('users.save', form);
      if (data.tempPassword) setSecret({ username: form.username.trim().toLowerCase(), password: data.tempPassword });
      setForm(blank);
    });
  };

  const reset = (username: string) => {
    if (!window.confirm(`รีเซ็ตรหัสผ่านของ ${username} ใช่หรือไม่`)) return;
    void run(async () => {
      const data = await call<{ tempPassword: string }>('users.resetPassword', { username });
      setSecret({ username, password: data.tempPassword });
    });
  };

  return (
    <div className="space-y-3">
      <form onSubmit={save} className="card grid gap-3 sm:grid-cols-2">
        <h1 className="text-lg font-medium sm:col-span-2">{form.isNew ? 'เพิ่มผู้ใช้' : `แก้ไขผู้ใช้ ${form.username}`}</h1>
        <div>
          <label className="label" htmlFor="u-name">ชื่อผู้ใช้ (ภาษาอังกฤษ)</label>
          <input id="u-name" className="input" required autoCapitalize="none" disabled={!form.isNew} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="u-display">ชื่อที่แสดง</label>
          <input id="u-display" className="input" required maxLength={100} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="u-role">สิทธิ์</label>
          <select id="u-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            <option value="user">ผู้ใช้</option>
            <option value="admin">ผู้ดูแลระบบ</option>
          </select>
        </div>
        <label className="flex items-center gap-2 self-end py-1.5 text-sm">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
          เปิดใช้งาน
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'กำลังทำงาน...' : 'บันทึก'}</button>
          {!form.isNew && <button type="button" className="btn" onClick={() => setForm(blank)}>ยกเลิก</button>}
        </div>
      </form>

      {error && <Alert>{error}</Alert>}
      {!users ? (
        <Spinner />
      ) : (
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.username} className="card flex flex-wrap items-center gap-2">
              <div className="mr-auto">
                <div className="font-medium">{u.displayName}</div>
                <div className="text-sm text-slate-500">
                  {u.username} · {u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ใช้'} · {u.active ? 'ใช้งาน' : 'ปิดใช้งาน'}
                </div>
              </div>
              <button type="button" className="btn" disabled={busy} onClick={() => setForm({ isNew: false, username: u.username, displayName: u.displayName, role: u.role, active: u.active })}>แก้ไข</button>
              {u.username !== me.username && (
                <button type="button" className="btn" disabled={busy} onClick={() => reset(u.username)}>รีเซ็ตรหัส</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {secret && (
        <Modal title="รหัสผ่านชั่วคราว" onClose={() => setSecret(null)}>
          <p className="text-sm">ผู้ใช้: {secret.username}</p>
          <p className="my-2 select-all rounded-lg bg-slate-100 p-3 text-center font-mono text-lg dark:bg-slate-800">{secret.password}</p>
          <p className="text-sm text-slate-500">แสดงครั้งเดียว กรุณาส่งให้ผู้ใช้ ระบบจะบังคับเปลี่ยนเมื่อเข้าใช้ครั้งแรก</p>
        </Modal>
      )}
    </div>
  );
}
