const KEY = 'saraban.theme';

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function initialDark(): boolean {
  const saved = read();
  return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(dark: boolean, remember: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  if (!remember) return;
  try {
    localStorage.setItem(KEY, dark ? 'dark' : 'light');
  } catch {
    // เบราว์เซอร์ปิดการจัดเก็บ
  }
}

applyTheme(initialDark(), false);
