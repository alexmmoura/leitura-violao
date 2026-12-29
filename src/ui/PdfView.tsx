import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker';
import { pdfData, type PdfRecord } from '../data/pdfs';
import { useExercise, useExerciseBack } from './focus';
import ScrollBar, { PDF_SPEED, secondsPerPage, useAutoScroll, useSpeed } from './ScrollBar';

/** Leitor de PDF para tocar junto: tela limpa, páginas uma embaixo da outra e zoom. */
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
const MAX_WIDTH = 2600; // px do desenho: nítido sem estourar a memória do celular

function Page({ doc, n, width, ratio }: { doc: PDFDocumentProxy; n: number; width: number; ratio: number }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(n <= 2);
  const [own, setOwn] = useState(ratio);
  // só desenha as páginas perto da tela (um livro grande não pesa)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return setNear(true);
    const ob = new IntersectionObserver((es) => setNear(es[es.length - 1]!.isIntersecting), { rootMargin: '1200px 0px' });
    ob.observe(box.current!);
    return () => ob.disconnect();
  }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!near || !c) return;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    let dead = false;
    void doc.getPage(n).then((page) => {
      if (dead) return;
      const base = page.getViewport({ scale: 1 });
      setOwn(base.height / base.width);
      const px = Math.min(MAX_WIDTH, width * Math.min(3, window.devicePixelRatio || 1));
      const viewport = page.getViewport({ scale: px / base.width });
      c.width = Math.round(viewport.width);
      c.height = Math.round(viewport.height);
      const t = page.render({ canvas: c, viewport });
      task = t;
      t.promise.catch(() => undefined); // cancelada ao trocar o zoom
    });
    return () => {
      dead = true;
      task?.cancel();
      c.width = 0; // devolve a memória
    };
  }, [doc, n, width, near]);
  return (
    <div ref={box} className="pdf-page" style={{ width, height: width * own }}>
      <canvas ref={canvas} role="img" aria-label={`Página ${n}`} />
    </div>
  );
}

export default function PdfView({ pdf, onBack }: { pdf: PdfRecord; onBack: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const [speed, setSpeed] = useSpeed(pdf.id, PDF_SPEED.first);
  const [rolling, setRolling] = useAutoScroll((width * ZOOMS[zoom]! * ratio) / secondsPerPage(speed));
  useExercise();
  useExerciseBack(onBack);

  useEffect(() => {
    let dead = false;
    const worker = new PdfWorker();
    GlobalWorkerOptions.workerPort = worker;
    void (async () => {
      try {
        const data = await pdfData(pdf.id);
        if (!data) throw new Error('sem arquivo');
        const d = await getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
        const first = (await d.getPage(1)).getViewport({ scale: 1 });
        if (dead) return;
        setRatio(first.height / first.width);
        setDoc(d);
      } catch {
        if (!dead) setError(
            pdf.id.startsWith('vpt-') ? 'Não consegui buscar este PDF. Confira a internet e abra de novo.' : 'Não consegui abrir este PDF. Ele pode estar protegido por senha ou com defeito.',
          );
      }
    })();
    return () => {
      dead = true;
      worker.terminate();
    };
  }, [pdf.id]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const el = box.current!;
    const ob = new ResizeObserver(() => setWidth(el.clientWidth));
    ob.observe(el);
    setWidth(el.clientWidth);
    return () => ob.disconnect();
  }, []);

  // a tela não apaga enquanto a pessoa toca
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    let dead = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      void navigator.wakeLock?.request('screen').then((l) => (dead ? void l.release() : (lock = l))).catch(() => undefined);
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      dead = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  return (
    <div className="pdf-view">
      <div className="pdf-bar">
        <strong>{pdf.title}</strong>
        <div className="actions">
          <button type="button" aria-label="Diminuir" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)}>−</button>
          <button type="button" aria-label="Aumentar" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)}>＋</button>
        </div>
      </div>
      {error && <p className="warn">{error}</p>}
      {!doc && !error && <p className="muted center">Abrindo…</p>}
      <div ref={box} className="pdf-pages">
        {doc && width > 0 && Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} n={i + 1} width={Math.round(width * ZOOMS[zoom]!)} ratio={ratio} />)}
      </div>
      {doc && <ScrollBar on={rolling} onToggle={() => setRolling(!rolling)} value={speed} min={PDF_SPEED.min} max={PDF_SPEED.max} text={String(speed)} onChange={setSpeed} />}
    </div>
  );
}
