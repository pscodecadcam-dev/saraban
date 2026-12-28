import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AUTH_EXPIRED, apiUrl, call, errorText, getToken, setToken } from './api';
import { AppContext } from './context';
import Layout from './components/Layout';
import { Alert, Spinner } from './components/ui';
import ChangePassword from './pages/ChangePassword';
import DocumentDetail from './pages/DocumentDetail';
import DocumentForm from './pages/DocumentForm';
import Login from './pages/Login';
import Search from './pages/Search';
import Users from './pages/Users';
import { resetSearch } from './searchMemory';
import type { SiteInfo, User } from './types';

const VISIT_KEY = 'saraban.visited';
const fallbackSite: SiteInfo = { agencyName: '', developerName: '', contact: '', visitCount: 0 };
let sitePromise: Promise<SiteInfo> | null = null;

/** เรียกครั้งเดียวต่อการโหลดหน้า และนับผู้เข้าชมครั้งเดียวต่อ session */
function loadSite(): Promise<SiteInfo> {
  sitePromise ??= call<SiteInfo>('stats.visit', { count: !sessionStorage.getItem(VISIT_KEY) }).then((site) => {
    sessionStorage.setItem(VISIT_KEY, '1');
    return site;
  });
  return sitePromise;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [site, setSite] = useState<SiteInfo>(fallbackSite);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!apiUrl()) {
      setError('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ web/public/config.js');
      setReady(true);
      return;
    }
    loadSite()
      .then((info) => {
        setSite(info);
        document.title = `ระบบงานสารบรรณ ${info.agencyName}`;
      })
      .catch((e: unknown) => setError(errorText(e)));
    if (!getToken()) {
      setReady(true);
      return;
    }
    call<{ user: User }>('auth.me')
      .then((data) => setUser(data.user))
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED, expired);
    return () => window.removeEventListener(AUTH_EXPIRED, expired);
  }, []);

  const signIn = useCallback((token: string, next: User) => {
    setToken(token);
    setError('');
    setUser(next);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await call('auth.logout');
    } catch {
      // ออกจากระบบฝั่งเว็บต่อแม้ติดต่อเซิร์ฟเวอร์ไม่ได้
    }
    setToken('');
    resetSearch();
    setUser(null);
    navigate('/');
  }, [navigate]);

  if (!ready) return <Spinner />;
  if (!user) return <Login site={site} notice={error} onLogin={signIn} />;

  return (
    <AppContext.Provider value={{ user, site, signIn, signOut }}>
      <Layout>
        {error && <Alert>{error}</Alert>}
        {user.mustChangePassword ? (
          <ChangePassword />
        ) : (
          <Routes>
            <Route path="/" element={<Search />} />
            <Route path="/new/:type" element={<DocumentForm key={location.pathname} />} />
            <Route path="/edit/:id" element={<DocumentForm key={location.pathname} />} />
            <Route path="/doc/:id" element={<DocumentDetail key={location.pathname} />} />
            <Route path="/password" element={<ChangePassword />} />
            {user.role === 'admin' && <Route path="/users" element={<Users />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </Layout>
    </AppContext.Provider>
  );
}
