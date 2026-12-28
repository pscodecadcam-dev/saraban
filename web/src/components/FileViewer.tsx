import { useEffect, useRef, useState } from 'react';
import { errorText } from '../api';
import { fetchFile, toBytes } from '../files';
import { Alert, Spinner } from './ui';

async function renderPdf(bytes: Uint8Array, target: HTMLElement, cancelled: () => boolean): Promise<void> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: bytes });
  try {
    const pdf = await task.promise;
    for (let n = 1; n <= pdf.numPages && !cancelled(); n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1.6 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.className = 'page-sheet mx-auto mb-3 h-auto w-full border border-slate-200 bg-white';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `หน้า ${n} จาก ${pdf.numPages}`);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('เบราว์เซอร์แสดง PDF ไม่ได้');
      await page.render({ canvasContext: context, viewport }).promise;
      if (!cancelled()) target.appendChild(canvas);
    }
  } finally {
    await task.destroy();
  }
}

/** แสดงไฟล์ PDF และรูปภาพ เรียก onReady เมื่อพร้อมพิมพ์ */
export default function FileViewer({ id, mimeType, onReady }: { id: string; mimeType: string; onReady: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    const target = container.current;
    if (!target) return;
    let stopped = false;
    target.replaceChildren();
    setState('loading');

    const show = async () => {
      const file = await fetchFile(id);
      if (stopped) return;
      if (mimeType === 'application/pdf') {
        await renderPdf(toBytes(file.base64), target, () => stopped);
      } else {
        const image = new Image();
        image.src = `data:${mimeType};base64,${file.base64}`;
        image.alt = file.name;
        image.className = 'page-sheet mx-auto max-w-full';
        await image.decode();
        if (!stopped) target.appendChild(image);
      }
    };

    show()
      .then(() => {
        if (stopped) return;
        setState('ready');
        onReady();
      })
      .catch((e: unknown) => {
        if (stopped) return;
        setError(errorText(e));
        setState('error');
      });

    return () => {
      stopped = true;
    };
  }, [id, mimeType, onReady]);

  return (
    <>
      {state === 'loading' && <Spinner text="กำลังเปิดไฟล์..." />}
      {state === 'error' && <Alert>{error}</Alert>}
      <div ref={container} />
    </>
  );
}
