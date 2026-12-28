import { useState, type FormEvent } from 'react';
import { call, errorText } from '../api';
import { Alert } from '../components/ui';
import { useApp } from '../context';
import type { User } from '../types';

export default function ChangePassword() {
  const { user, signIn } = useApp();
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setDone(false);
    if (form.newPassword.length < 8) return setError('รหัสผ่านใหม่ต้องอย่างน้อย 8 ตัวอักษร');
    if (form.newPassword !== form.confirm) return setError('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน');
    setBusy(true);
    setError('');
    try {
      const data = await call<{ token: string; user: User }>('auth.changePassword', {
        oldPassword: form.oldPassword,
        newPassword: form.newPassword,
      });
      signIn(data.token, data.user);
      setForm({ oldPassword: '', newPassword: '', confirm: '' });
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof form, label: string, autoComplete: string) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} type="password" className="input" required autoComplete={autoComplete} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <form onSubmit={submit} className="card max-w-md space-y-3">
      <h1 className="text-lg font-medium">เปลี่ยนรหัสผ่าน</h1>
      {user.mustChangePassword && <Alert tone="success">กรุณาตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน</Alert>}
      {error && <Alert>{error}</Alert>}
      {done && <Alert tone="success">เปลี่ยนรหัสผ่านแล้ว</Alert>}
      {field('oldPassword', 'รหัสผ่านเดิม', 'current-password')}
      {field('newPassword', 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)', 'new-password')}
      {field('confirm', 'ยืนยันรหัสผ่านใหม่', 'new-password')}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'กำลังบันทึก...' : 'บันทึก'}
      </button>
    </form>
  );
}
