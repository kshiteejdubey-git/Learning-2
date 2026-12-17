'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Monitor, Radio, Square, UploadCloud, Video, X } from 'lucide-react';
import { instituteApi } from '@/lib/institute-admin-api';

interface Props {
  liveClass: { id: string; title: string };
  onClose: () => void;
  onPublished: () => void;
}

export function LiveRecorderStudio({ liveClass, onClose, onPublished }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const previewUrlRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);

  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => {
      setElapsedSec((s) => {
        elapsedRef.current = s + 1;
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [recording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  async function startCapture(mode: 'camera' | 'screen') {
    setError(null);
    setRecordedBlob(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setElapsedSec(0);
    elapsedRef.current = 0;

    try {
      const stream =
        mode === 'screen'
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || chunksRef.current[0]?.type || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setRecordedBlob(blob);
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        stream.getTracks().forEach((tr) => tr.stop());
      };

      recorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Camera/Screen permission denied');
    }
  }

  function stopRecording() {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.requestData();
      rec.stop();
    }
    setRecording(false);
  }

  async function publishRecording() {
    if (!recordedBlob) return;
    setUploading(true);
    setError(null);
    try {
      await instituteApi.uploadLiveRecording(liveClass.id, recordedBlob, elapsedRef.current);
      onPublished();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">Live Studio &amp; Recorder</h3>
            <p className="text-xs text-slate-500">{liveClass.title}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-4 overflow-hidden rounded-xl bg-slate-950">
          {previewUrl ? (
            <video key={previewUrl} src={previewUrl} controls playsInline preload="metadata" className="aspect-video w-full" />
          ) : (
            <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full" />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {!recording ? (
              <>
                <button
                  type="button"
                  onClick={() => void startCapture('camera')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white"
                >
                  <Video className="h-4 w-4" />
                  Record Camera
                </button>
                <button
                  type="button"
                  onClick={() => void startCapture('screen')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <Monitor className="h-4 w-4 text-[#2563EB]" />
                  Record Screen
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Recording ({mins}:{secs})
              </button>
            )}
            {recording && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                REC
              </span>
            )}
          </div>

          {recordedBlob && !recording && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => void publishRecording()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4" />
              {uploading ? 'Publishing...' : 'Publish to Video Lectures'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
