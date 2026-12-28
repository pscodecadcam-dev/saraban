const TOKEN_KEY = 'saraban.token';
export const AUTH_EXPIRED = 'saraban:auth-expired';

export const apiUrl = (): string => window.APP_CONFIG?.API_URL?.trim() ?? '';
export const getToken = (): string => sessionStorage.getItem(TOKEN_KEY) ?? '';
export const setToken = (token: string): void => {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
};

interface ApiResponse<T> {
  ok: boolean;
  data: T;
  error: { code: string; message: string } | null;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function call<T>(action: string, payload: object = {}): Promise<T> {
  let result: ApiResponse<T>;
  try {
    // text/plain ทำให้ไม่มี CORS preflight ซึ่ง Apps Script ไม่รองรับ
    const response = await fetch(apiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: getToken(), payload }),
    });
    result = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError('NETWORK', 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจอินเทอร์เน็ตและค่า API_URL');
  }
  if (!result.ok) {
    const code = result.error?.code ?? 'SERVER';
    if (code === 'AUTH') {
      setToken('');
      window.dispatchEvent(new Event(AUTH_EXPIRED));
    }
    throw new ApiError(code, result.error?.message ?? 'เกิดข้อผิดพลาด');
  }
  return result.data;
}

export const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : 'เกิดข้อผิดพลาด';
