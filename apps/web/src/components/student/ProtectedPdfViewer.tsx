'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, ShieldAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import { studentApi } from '@/lib/student-api';

interface ProtectedPdfViewerProps {
  materialId: string;
  title: string;
  watermarkEnabled: boolean;
  watermarkText: string;
  onClose: () => void;
  onUnauthorized?: () => void;
}

export function ProtectedPdfViewer({
  materialId,
  title,
  watermarkEnabled,
  watermarkText,
  onClose,
  onUnauthorized,
}: ProtectedPdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<any>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shieldActive, setShieldActive] = useState(false);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);

  const triggerShield = useCallback((reason: string) => {
    setShieldActive(true);
    setSecurityNotice(reason);
  }, []);

  // Load PDF bytes into memory (no blob URL, no download link)
  useEffect(() => {
    let cancelled = false;
    let loadingTask: any = null;
    let loadedDoc: any = null;

    async function loadDocument() {
      setLoading(true);
      setError(null);
      try {
        const [bytes, pdfjsLib] = await Promise.all([
          studentApi.getStudyMaterialBytes(materialId),
          import('pdfjs-dist'),
        ]);

        if (cancelled) return;

        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        loadingTask = pdfjsLib.getDocument({
          data: bytes,
          disableAutoFetch: true,
          disableStream: true,
        });

        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          if (typeof loadingTask?.destroy === 'function') {
            await loadingTask.destroy();
          }
          return;
        }

        pdfDocRef.current = loadedDoc;
        setNumPages(loadedDoc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to open protected PDF';
        if (msg === 'UNAUTHORIZED') {
          onUnauthorized?.();
          return;
        }
        setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      if (typeof loadingTask?.destroy === 'function') {
        Promise.resolve(loadingTask.destroy()).catch(() => undefined);
      } else if (typeof loadedDoc?.destroy === 'function') {
        Promise.resolve(loadedDoc.destroy()).catch(() => undefined);
      }
    };
  }, [materialId, onUnauthorized]);

  // Render active page to canvas
  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;

    async function renderPage() {
      const doc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas || pageNumber < 1 || pageNumber > doc.numPages) return;

      const page = await doc.getPage(pageNumber);
      if (cancelled) return;

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const viewport = page.getViewport({ scale });
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = page.render({ canvasContext: ctx, viewport });
      try {
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          setError('Failed to render PDF page');
        }
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pageNumber, scale, numPages]);

  // Screenshot, print, save, copy & window-blur DRM protection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const hasModifier = e.ctrlKey || e.metaKey;

      const isBlockedShortcut =
        e.key === 'PrintScreen' ||
        e.key === 'F12' ||
        (hasModifier && e.shiftKey) ||
        (hasModifier && ['s', 'p', 'c', 'u'].includes(key)) ||
        (hasModifier && e.shiftKey && ['Digit3', 'Digit4', 'Digit5', 'KeyI', 'KeyJ', 'KeyC', 'KeyS'].includes(e.code));

      if (isBlockedShortcut) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('Screenshots, saving, printing, and copying are disabled for this document.');
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText('').catch(() => undefined);
        }
        triggerShield('Screenshot attempt detected. Content has been hidden.');
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerShield('Protected document hidden while tab or window is inactive.');
      }
    };

    const handleWindowBlur = () => {
      triggerShield('Protected document paused while window is out of focus.');
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [onClose, triggerShield]);

  return (
    <div
      className="protected-pdf-content fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white select-none"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            Protected View
          </span>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
        </div>

        <div className="flex items-center gap-2">
          {numPages > 0 && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="rounded p-1 hover:bg-slate-700 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-medium">
                {pageNumber} / {numPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                className="rounded p-1 hover:bg-slate-700 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
              className="rounded p-1 hover:bg-slate-700"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-1.5 font-medium">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2.5, Number((s + 0.25).toFixed(2))))}
              className="rounded p-1 hover:bg-slate-700"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>
      </div>

      {/* Security notice bar */}
      <div className="border-b border-slate-800 bg-slate-900/70 px-4 py-1.5 text-center text-[11px] text-slate-400">
        In-portal streaming only • Downloading, printing, copying, and screenshots are restricted.
      </div>

      {/* Canvas Viewport */}
      <div className="relative flex-1 overflow-auto p-6">
        {loading && (
          <div className="flex h-full items-center justify-center text-sm text-slate-300">
            Loading protected document...
          </div>
        )}

        {error && !loading && (
          <div className="mx-auto mt-12 max-w-md rounded-xl border border-red-500/30 bg-red-950/40 p-5 text-center text-sm text-red-200">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="relative mx-auto w-fit overflow-hidden rounded-lg bg-white shadow-2xl">
            <canvas
              ref={canvasRef}
              className={`block ${shieldActive ? 'invisible opacity-0' : ''}`}
            />

            {watermarkEnabled && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-2 gap-12 overflow-hidden p-8 opacity-20"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-center -rotate-30 text-center text-xs font-bold tracking-wider text-slate-700"
                  >
                    {watermarkText}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Anti-screenshot / focus-loss shield */}
        {shieldActive && (
          <div className="fixed inset-0 top-[53px] z-20 flex items-center justify-center bg-slate-950/90 p-6 backdrop-blur-md">
            <div className="max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-6 text-center shadow-2xl">
              <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
              <h3 className="mt-3 text-base font-bold text-white">Protected Content Shield</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {securityNotice ??
                  'Content is hidden while the window is unfocused or when a capture shortcut is detected.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setShieldActive(false);
                  setSecurityNotice(null);
                }}
                className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Resume Viewing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

