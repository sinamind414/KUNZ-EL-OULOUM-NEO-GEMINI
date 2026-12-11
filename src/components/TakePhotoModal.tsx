// src/components/TakePhotoModal.tsx
// Device Camera & Textbook Figure Capture ("تحميل سند من الكاميرا" — TakePhoto)
// Uses navigator.mediaDevices.getUserMedia with rear-camera preference plus a
// zero-friction <input type="file" accept="image/*" capture="environment"> fallback
// so students on phones, tablets, or desktops can snap textbook figures/tables
// and attach them directly as a tagged سند inside MethodologyDraftPanel.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  X,
} from 'lucide-react';
import { DOCUMENT_PRESETS } from '../lib/methodologyDraftEngine';

const MAX_IMAGE_DIM = 900;
const JPEG_QUALITY = 0.72;

function compressImageSourceToJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
): string {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(safeW, safeH));
  const targetW = Math.max(1, Math.round(safeW * scale));
  const targetH = Math.max(1, Math.round(safeH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

function readAndCompressFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('file_read_error'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('empty_file'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const compressed = compressImageSourceToJpeg(
            img,
            img.naturalWidth || img.width || 640,
            img.naturalHeight || img.height || 480,
          );
          resolve(compressed || rawUrl);
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface TakePhotoResult {
  labelAr: string;
  noteAr: string;
  dataUrl: string;
  source: 'camera' | 'upload';
}

export interface TakePhotoModalProps {
  highContrast?: boolean;
  onConfirm: (result: TakePhotoResult) => void;
  onClose: () => void;
}

export function TakePhotoModal({
  highContrast = false,
  onConfirm,
  onClose,
}: TakePhotoModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraStatus, setCameraStatus] = useState<'loading' | 'live' | 'unavailable'>(
    'loading',
  );
  const [cameraErrorAr, setCameraErrorAr] = useState<string | null>(null);

  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [captureSource, setCaptureSource] = useState<'camera' | 'upload'>('camera');
  const [docLabel, setDocLabel] = useState<string>('شكل 1');
  const [docNote, setDocNote] = useState<string>('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCameraStream = useCallback(
    async (preferredFacing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraErrorAr(null);
      setCameraStatus('loading');

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraStatus('unavailable');
        setCameraErrorAr(
          'واجهة الكاميرا المباشرة غير متاحة في هذا المتصفح. يمكنك اختيار صورة من الجهاز أو كاميرا الهاتف مباشرة.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraStatus('live');
      } catch {
        setCameraStatus('unavailable');
        setCameraErrorAr(
          'تعذّر تشغيل الكاميرا المباشرة (لم يُمنح الإذن أو لا توجد كاميرا متصلة). استخدم الزر أدناه لالتقاط صورة أو تحميل شكل/جدول من جهازك.',
        );
      }
    },
    [stopCameraStream],
  );

  useEffect(() => {
    if (capturedDataUrl) {
      stopCameraStream();
      return;
    }
    void startCameraStream(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [capturedDataUrl, facingMode, startCameraStream, stopCameraStream]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        stopCameraStream();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopCameraStream]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const dataUrl = compressImageSourceToJpeg(
      video,
      video.videoWidth,
      video.videoHeight,
    );
    if (!dataUrl) return;
    stopCameraStream();
    setCaptureSource('camera');
    setCapturedDataUrl(dataUrl);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsProcessingFile(true);
    try {
      const dataUrl = await readAndCompressFile(file);
      if (dataUrl) {
        stopCameraStream();
        setCaptureSource('upload');
        setCapturedDataUrl(dataUrl);
      }
    } catch {
      setCameraErrorAr('تعذّر قراءة الصورة المختارة، جرّب ملفاً آخر (JPG أو PNG).');
    } finally {
      setIsProcessingFile(false);
    }
  };

  const handleConfirm = () => {
    if (!capturedDataUrl) return;
    onConfirm({
      labelAr: docLabel.trim() || 'شكل 1',
      noteAr: docNote.trim(),
      dataUrl: capturedDataUrl,
      source: captureSource,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="take-photo-modal-title"
      data-testid="take-photo-modal"
      data-no-swipe="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCameraStream();
          onClose();
        }
      }}
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl shadow-xl ${
          highContrast
            ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
            : 'border border-stone-200 bg-white text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 ${
            highContrast
              ? 'border-b-2 border-black dark:border-white'
              : 'border-b border-stone-200 dark:border-slate-800'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Camera
              className={`h-4 w-4 shrink-0 ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3
                id="take-photo-modal-title"
                className="truncate text-sm font-extrabold"
              >
                تحميل سند من الكاميرا (شكل أو جدول من الكتاب المدرسي)
              </h3>
              <p
                className={`text-[11px] font-medium ${
                  highContrast
                    ? 'text-black dark:text-white'
                    : 'text-stone-500 dark:text-slate-400'
                }`}
              >
                التقط صورة واضحة للوثيقة لإدراجها مباشرة في خانة «سندات» وربطها بتحليلك.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="take-photo-close-btn"
            aria-label="إغلاق نافذة تصوير السند"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* Hidden native camera/gallery file input (capture="environment" for mobile rear camera) */}
          <input
            ref={fileInputRef}
            data-testid="take-photo-file-input"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {!capturedDataUrl ? (
            <div className="space-y-3">
              {/* Live Camera Viewport or Clean Unavailable Fallback */}
              <div
                data-testid="take-photo-camera-stage"
                className={`relative aspect-4/3 w-full overflow-hidden rounded-xl ${
                  highContrast
                    ? 'border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-950'
                    : 'border border-stone-200 bg-slate-950 dark:border-slate-700'
                }`}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${
                    cameraStatus === 'live' ? 'block' : 'hidden'
                  }`}
                />

                {cameraStatus === 'live' && (
                  <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-white/60" />
                )}

                {cameraStatus === 'loading' && (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-white">
                    <Camera className="h-7 w-7 animate-pulse text-teal-400" aria-hidden="true" />
                    <p className="text-xs font-bold">جارٍ فتح كاميرا الجهاز...</p>
                  </div>
                )}

                {cameraStatus === 'unavailable' && (
                  <div
                    data-testid="take-photo-camera-fallback"
                    className={`flex h-full flex-col items-center justify-center gap-3 p-6 text-center ${
                      highContrast
                        ? 'text-black dark:text-white'
                        : 'bg-stone-50 text-stone-700 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <Camera
                      className={`h-8 w-8 ${
                        highContrast
                          ? 'text-black dark:text-white'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}
                      aria-hidden="true"
                    />
                    <p className="max-w-sm text-xs leading-relaxed font-semibold">
                      {cameraErrorAr}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        data-testid="take-photo-upload-fallback-btn"
                        disabled={isProcessingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                          highContrast
                            ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                            : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                        }`}
                      >
                        <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isProcessingFile
                            ? 'جارٍ تجهيز الصورة...'
                            : 'اختيار صورة أو فتح كاميرا الهاتف'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void startCameraStream(facingMode)}
                        className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                          highContrast
                            ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                            : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>إعادة المحاولة</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Camera Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="take-photo-pick-device-btn"
                  disabled={isProcessingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    highContrast
                      ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>تحميل صورة من الجهاز</span>
                </button>

                {cameraStatus === 'live' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setFacingMode((prev) =>
                          prev === 'environment' ? 'user' : 'environment',
                        )
                      }
                      aria-label="تبديل الكاميرا الأمامية أو الخلفية"
                      className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                        highContrast
                          ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                          : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <SwitchCamera className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>تبديل العدسة</span>
                    </button>

                    <button
                      type="button"
                      data-testid="take-photo-shutter-btn"
                      onClick={handleCaptureFrame}
                      className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                        highContrast
                          ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                          : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                      }`}
                    >
                      <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>التقاط صورة السند</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Captured Photo Preview & Document Reference Tagging */
            <div className="space-y-3" data-testid="take-photo-preview-stage">
              <div
                className={`overflow-hidden rounded-xl ${
                  highContrast
                    ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                    : 'border border-stone-200 bg-stone-50 dark:border-slate-700 dark:bg-slate-950'
                }`}
              >
                <img
                  src={capturedDataUrl}
                  alt={`معاينة السند المصوّر: ${docLabel}`}
                  className="max-h-60 w-full object-contain"
                />
              </div>

              {/* Quick Document Label Presets */}
              <div className="space-y-1.5">
                <label
                  htmlFor="take-photo-doc-label-input"
                  className="block text-xs font-extrabold"
                >
                  تسمية السند (شكل / جدول / منحنى):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DOCUMENT_PRESETS.slice(0, 6).map((preset) => {
                    const active = docLabel === preset.labelAr;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setDocLabel(preset.labelAr)}
                        className={`min-h-[30px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                          highContrast
                            ? active
                              ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                              : 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                            : active
                              ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                              : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {preset.labelAr}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="take-photo-doc-label-input"
                  data-testid="take-photo-label-input"
                  type="text"
                  value={docLabel}
                  onChange={(e) => setDocLabel(e.target.value)}
                  placeholder="مثال: شكل 1 (ص 165) أو جدول 2"
                  className={`w-full rounded-lg px-3 py-2 text-xs font-bold focus:outline-none ${
                    highContrast
                      ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                      : 'border border-stone-200 bg-white text-stone-900 focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="take-photo-doc-note-input"
                  className="block text-xs font-extrabold"
                >
                  ملاحظة مختصرة عن محتوى الوثيقة (اختياري):
                </label>
                <input
                  id="take-photo-doc-note-input"
                  data-testid="take-photo-note-input"
                  type="text"
                  value={docNote}
                  onChange={(e) => setDocNote(e.target.value)}
                  placeholder="مثال: منحنى تغيّر سرعة التفاعل بدلالة تركيز الركيزة"
                  className={`w-full rounded-lg px-3 py-2 text-xs font-medium focus:outline-none ${
                    highContrast
                      ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                      : 'border border-stone-200 bg-white text-stone-900 focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100'
                  }`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-testid="take-photo-retake-btn"
                  onClick={() => setCapturedDataUrl(null)}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    highContrast
                      ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>إعادة التصوير</span>
                </button>

                <button
                  type="button"
                  data-testid="take-photo-confirm-btn"
                  onClick={handleConfirm}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                    highContrast
                      ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                      : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>إدراج كسند في فضاء التحليل</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
