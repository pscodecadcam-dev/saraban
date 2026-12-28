import { useState, type FormEvent } from 'react';
import { apiUrl, call, errorText } from '../api';
import Logo from '../components/Logo';
import { Alert } from '../components/ui';
import type { SiteInfo, User } from '../types';

interface Props {
  site: SiteInfo;
  notice: string;
  onLogin: (token: string, user: User) => void;
}

export default function Login({ site, notice, onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await call<{ token: string; user: User }>('auth.login', { username, password });
      onLogin(data.token, data.user);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-3 !p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo size={56} />
          <h1 className="text-xl font-medium">ระบบงานสารบรรณ</h1>
          <p className="text-sm text-slate-500">{site.agencyName}</p>
        </div>
        {(error || notice) && <Alert>{error || notice}</Alert>}
        <div>
          <label className="label" htmlFor="username">ชื่อผู้ใช้</label>
          <input id="username" className="input" autoComplete="username" autoCapitalize="none" autoFocus required value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">รหัสผ่าน</label>
          <input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={busy || !apiUrl()}>
          {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
        </button>
      </form>
    </main>
  );
}
