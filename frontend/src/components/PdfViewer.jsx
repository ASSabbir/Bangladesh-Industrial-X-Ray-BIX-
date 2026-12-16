import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";

// Worker file bundled by Vite (no CDN needed)
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export default function PdfViewer({ src, title }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(800);
  const [pages, setPages] = useState(0);
  const [failed, setFailed] = useState(false);

  // Fit the page to the modal width
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset when a different certificate is opened
  useEffect(() => {
    setPages(0);
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-textmuted">The certificate couldn't be previewed here.</p>
        <a href={src} target="_blank" rel="noopener noreferrer" className="btn-outline-dark text-xs py-2 px-4">
          Open Certificate
        </a>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="h-full overflow-y-auto p-3" aria-label={title}>
      <Document
        file={src}
        onLoadSuccess={({ numPages }) => setPages(numPages)}
        onLoadError={() => setFailed(true)}
        loading={<p className="text-sm text-textmuted text-center py-10">Loading certificate…</p>}
      >
        {Array.from({ length: pages }, (_, i) => (
          <Page
            key={i}
            pageNumber={i + 1}
            width={Math.min(width - 24, 1000)}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            className="mx-auto mb-3 shadow"
          />
        ))}
      </Document>
    </div>
  );
}