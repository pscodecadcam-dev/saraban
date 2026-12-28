import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../context';
import { applyTheme, initialDark } from '../theme';
import Logo from './Logo';
import { Modal } from './ui';

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const text = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Asia/Bangkok',
  }).format(now);
  return <time className="hidden text-sm tabular-nums text-slate-500 lg:block">{text}</time>;
}

export default function Layout({ children }: { children: ReactNode }) {
  const { user, site, signOut } = useApp();
  const [dark, setDark] = useState(initialDark);
  const [drawer, setDrawer] = useState(false);
  const [quick, setQuick] = useState(false);
  const [contact, setContact] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawer(false);
    setQuick(false);
  }, [location]);

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setDrawer(false);
      setQuick(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  const toggleTheme = () => {
    applyTheme(!dark, true);
    setDark(!dark);
  };

  const links = user.mustChangePassword
    ? []
    : [
        { to: '/', label: 'ค้นหาหนังสือ' },
        { to: '/new/in', label: 'นำเข้าหนังสือรับ' },
        { to: '/new/out', label: 'นำเข้าหนังสือส่ง' },
        ...(user.role === 'admin' ? [{ to: '/users', label: 'จัดการผู้ใช้' }] : []),
        { to: '/password', label: 'เปลี่ยนรหัสผ่าน' },
      ];

  const menu = (
    <nav aria-label="เมนูหลัก" className="space-y-1">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end
          className={({ isActive }) =>
            `block rounded-lg px-3 py-2 text-sm ${
              isActive
                ? 'bg-teal-700 text-white'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn md:hidden" aria-label="เปิดเมนู" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            ☰
          </button>
          <Logo />
          <div className="mr-auto min-w-0">
            <div className="truncate font-medium">{site.agencyName || 'ระบบงานสารบรรณ'}</div>
            <div className="text-xs text-slate-500">ระบบงานสารบรรณ · {user.displayName}</div>
          </div>
          <Clock />
          {links.length > 0 && (
            <div className="relative">
              <button type="button" className="btn" aria-expanded={quick} onClick={() => setQuick(!quick)}>
                เมนูด่วน ▾
              </button>
              {quick && <div className="card absolute right-0 z-30 mt-1 w-56 !p-2 shadow-lg">{menu}</div>}
            </div>
          )}
          <button type="button" className="btn" onClick={() => setContact(true)}>
            Contact us
          </button>
          <button type="button" className="btn" onClick={toggleTheme} aria-label={dark ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'}>
            {dark ? '☀️' : '🌙'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={leaving}
            onClick={() => {
              setLeaving(true);
              void signOut();
            }}
          >
            ออกจากระบบ
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-4 px-4 py-4 print:p-0">
        <aside className="hidden w-52 shrink-0 md:block print:!hidden">{menu}</aside>
        {drawer && (
          <div className="fixed inset-0 z-40 md:hidden print:hidden">
            <button type="button" aria-label="ปิดเมนู" className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
            <div className="relative h-full w-64 bg-white p-3 dark:bg-slate-900">
              <button type="button" autoFocus className="btn mb-3" onClick={() => setDrawer(false)}>
                ✕ ปิด
              </button>
              {menu}
            </div>
          </div>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <footer className="border-t border-slate-200 px-4 py-3 text-center text-xs text-slate-500 dark:border-slate-800 print:hidden">
        {site.agencyName} · ผู้พัฒนา {site.developerName} · ผู้เข้าชม {site.visitCount.toLocaleString('th-TH')} ครั้ง
      </footer>

      {contact && (
        <Modal title="Contact us" onClose={() => setContact(false)}>
          <p className="whitespace-pre-wrap text-sm">{site.contact}</p>
        </Modal>
      )}
    </div>
  );
}
