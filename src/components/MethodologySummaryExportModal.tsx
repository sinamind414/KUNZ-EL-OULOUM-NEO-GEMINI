// src/components/MethodologySummaryExportModal.tsx
// 1. MethodologySummaryExportCard: Off-screen, 100% hex/rgb inline-styled RTL summary card
//    designed specifically for html2canvas capture (zero Tailwind v4 oklch() dependency).
// 2. MethodologyExportPreviewModal: Accessible preview dialog displaying the generated PNG
//    summary card with one-click download and native Web Share support.

import { forwardRef, useEffect, useState } from 'react';
import { Check, Download, Image as ImageIcon, Share2, X } from 'lucide-react';
import type { MethodologySummaryCardData } from '../lib/methodologyDraftEngine';

export interface MethodologySummaryExportCardProps {
  data: MethodologySummaryCardData;
  highContrast?: boolean;
}

const FONT_STACK =
  "'Cairo', 'Tajawal', 'Noto Sans Arabic', 'Segoe UI', Tahoma, Arial, sans-serif";

/**
 * Off-screen export card rendered exclusively with hex/rgb inline styles so html2canvas
 * never encounters Tailwind v4 oklch() color functions.
 */
export const MethodologySummaryExportCard = forwardRef<
  HTMLDivElement,
  MethodologySummaryExportCardProps
>(function MethodologySummaryExportCard({ data, highContrast = false }, ref) {
  const palette = highContrast
    ? {
        pageBg: '#ffffff',
        cardBg: '#ffffff',
        surfaceBg: '#ffffff',
        textPrimary: '#000000',
        textSecondary: '#000000',
        borderStrong: '#000000',
        borderMuted: '#000000',
        headerBg: '#000000',
        headerText: '#ffffff',
        verbAccent: '#000000',
        verbBg: '#ffffff',
        dataAccent: '#000000',
        dataBg: '#ffffff',
        conclusionAccent: '#000000',
        conclusionBg: '#ffffff',
        tagBg: '#000000',
        tagText: '#ffffff',
      }
    : {
        pageBg: '#f8fafc',
        cardBg: '#ffffff',
        surfaceBg: '#f8fafc',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        borderStrong: '#cbd5e1',
        borderMuted: '#e2e8f0',
        headerBg: '#0f766e',
        headerText: '#ffffff',
        verbAccent: '#be123c',
        verbBg: '#fff1f2',
        dataAccent: '#0369a1',
        dataBg: '#f0f9ff',
        conclusionAccent: '#047857',
        conclusionBg: '#ecfdf5',
        tagBg: '#0f766e',
        tagText: '#ffffff',
      };

  const todayLabel = new Date().toLocaleDateString('ar-DZ', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      ref={ref}
      dir="rtl"
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: '-10000px',
        top: 0,
        width: '820px',
        boxSizing: 'border-box',
        backgroundColor: palette.pageBg,
        color: palette.textPrimary,
        fontFamily: FONT_STACK,
        padding: '28px',
        direction: 'rtl',
        textAlign: 'right',
        lineHeight: 1.7,
        zIndex: -1,
      }}
    >
      <div
        style={{
          backgroundColor: palette.cardBg,
          border: highContrast
            ? `3px solid ${palette.borderStrong}`
            : `1px solid ${palette.borderStrong}`,
          borderRadius: '18px',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Card Header Banner */}
        <div
          style={{
            backgroundColor: palette.headerBg,
            color: palette.headerText,
            padding: '22px 26px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 700,
                opacity: 0.9,
                marginBottom: '4px',
              }}
            >
              كوتش سينا · منهجية الإجابة في البكالوريا (BAC SVT)
            </div>
            <div
              style={{
                fontSize: '24px',
                fontWeight: 800,
                lineHeight: 1.3,
              }}
            >
              بطاقة ملخص التحليل المنهجي
            </div>
          </div>

          <div
            style={{
              textAlign: 'left',
              fontSize: '12px',
              fontWeight: 700,
              lineHeight: 1.6,
              whiteSpace: 'nowrap',
            }}
          >
            <div>{todayLabel}</div>
            <div>
              {data.totalItems} عناصر · {data.logicalChains.length} روابط منطقية
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div style={{ padding: '24px 26px' }}>
          {/* Row 1: Action Verbs + Extracted Data */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1.35fr',
              gap: '18px',
              marginBottom: '18px',
            }}
          >
            {/* Action Verbs Section */}
            <div
              style={{
                backgroundColor: palette.verbBg,
                border: highContrast
                  ? `2px solid ${palette.borderStrong}`
                  : `1px solid #fecdd3`,
                borderRadius: '14px',
                padding: '16px 18px',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 800,
                  color: palette.verbAccent,
                  marginBottom: '10px',
                  paddingBottom: '8px',
                  borderBottom: `1px solid ${highContrast ? '#000000' : '#fda4af'}`,
                }}
              >
                1. الأفعال الأدائية ({data.verbs.length})
              </div>
              {data.verbs.length === 0 ? (
                <div style={{ fontSize: '13px', color: palette.textSecondary }}>
                  لم تُضف أفعال أدائية بعد.
                </div>
              ) : (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {data.verbs.map((item, idx) => (
                    <li
                      key={`v-${idx}`}
                      style={{
                        fontSize: '14px',
                        fontWeight: 700,
                        color: palette.textPrimary,
                        marginBottom: idx < data.verbs.length - 1 ? '8px' : '0',
                      }}
                    >
                      • {item.text}
                      {item.documentLabel ? (
                        <span
                          style={{
                            marginRight: '8px',
                            fontSize: '12px',
                            fontWeight: 800,
                            color: palette.verbAccent,
                          }}
                        >
                          [{item.documentLabel}]
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Extracted Data Section */}
            <div
              style={{
                backgroundColor: palette.dataBg,
                border: highContrast
                  ? `2px solid ${palette.borderStrong}`
                  : `1px solid #bae6fd`,
                borderRadius: '14px',
                padding: '16px 18px',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 800,
                  color: palette.dataAccent,
                  marginBottom: '10px',
                  paddingBottom: '8px',
                  borderBottom: `1px solid ${highContrast ? '#000000' : '#7dd3fc'}`,
                }}
              >
                2. المعطيات المستخرجة ({data.dataItems.length})
              </div>
              {data.dataItems.length === 0 ? (
                <div style={{ fontSize: '13px', color: palette.textSecondary }}>
                  لم تُضف معطيات تجريبية بعد.
                </div>
              ) : (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {data.dataItems.map((item, idx) => (
                    <li
                      key={`d-${idx}`}
                      style={{
                        fontSize: '14px',
                        fontWeight: 700,
                        color: palette.textPrimary,
                        marginBottom: idx < data.dataItems.length - 1 ? '8px' : '0',
                      }}
                    >
                      • {item.text}
                      {item.documentLabel ? (
                        <span
                          style={{
                            marginRight: '8px',
                            fontSize: '12px',
                            fontWeight: 800,
                            color: highContrast ? '#000000' : palette.headerBg,
                          }}
                        >
                          [{item.documentLabel}]
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Row 2 (Optional): Subjects & Constraints when filled */}
          {(data.subjects.length > 0 || data.constraints.length > 0) && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '18px',
                marginBottom: '18px',
              }}
            >
              <div
                style={{
                  backgroundColor: palette.surfaceBg,
                  border: highContrast
                    ? `2px solid ${palette.borderStrong}`
                    : `1px solid ${palette.borderMuted}`,
                  borderRadius: '14px',
                  padding: '14px 18px',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 800,
                    color: highContrast ? '#000000' : '#b45309',
                    marginBottom: '8px',
                  }}
                >
                  السندات والسياق العلمي ({data.subjects.length})
                </div>
                {data.subjects.length === 0 ? (
                  <div style={{ fontSize: '13px', color: palette.textSecondary }}>—</div>
                ) : (
                  <div style={{ fontSize: '13px', fontWeight: 700, color: palette.textPrimary }}>
                    {data.subjects
                      .map((s) => (s.documentLabel ? `${s.text} [${s.documentLabel}]` : s.text))
                      .join(' · ')}
                  </div>
                )}
              </div>

              <div
                style={{
                  backgroundColor: palette.surfaceBg,
                  border: highContrast
                    ? `2px solid ${palette.borderStrong}`
                    : `1px solid ${palette.borderMuted}`,
                  borderRadius: '14px',
                  padding: '14px 18px',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 800,
                    color: highContrast ? '#000000' : '#047857',
                    marginBottom: '8px',
                  }}
                >
                  القيود والشروط الحاسمة ({data.constraints.length})
                </div>
                {data.constraints.length === 0 ? (
                  <div style={{ fontSize: '13px', color: palette.textSecondary }}>—</div>
                ) : (
                  <div style={{ fontSize: '13px', fontWeight: 700, color: palette.textPrimary }}>
                    {data.constraints
                      .map((c) => (c.documentLabel ? `${c.text} [${c.documentLabel}]` : c.text))
                      .join(' · ')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Row 3: Final Conclusions & Logical Reasoning Chains */}
          <div
            style={{
              backgroundColor: palette.conclusionBg,
              border: highContrast
                ? `2px solid ${palette.borderStrong}`
                : `1px solid #a7f3d0`,
              borderRadius: '14px',
              padding: '18px 20px',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                fontSize: '15px',
                fontWeight: 800,
                color: palette.conclusionAccent,
                marginBottom: '12px',
                paddingBottom: '8px',
                borderBottom: `1px solid ${highContrast ? '#000000' : '#6ee7b7'}`,
              }}
            >
              3. الاستنتاج النهائي والربط المنطقي
            </div>

            {data.logicalChains.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {data.logicalChains.map((chain, idx) => (
                  <div
                    key={`chain-${idx}`}
                    style={{
                      backgroundColor: '#ffffff',
                      border: highContrast
                        ? '2px solid #000000'
                        : '1px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: palette.textPrimary,
                    }}
                  >
                    <span style={{ color: palette.dataAccent }}>
                      {chain.dataText}
                      {chain.documentLabel ? ` [${chain.documentLabel}]` : ''}
                    </span>
                    <span
                      style={{
                        margin: '0 8px',
                        fontSize: '13px',
                        fontWeight: 800,
                        color: highContrast ? '#000000' : palette.headerBg,
                      }}
                    >
                      ← {chain.relationLabelAr} ←
                    </span>
                    <span style={{ color: palette.conclusionAccent }}>
                      {chain.conclusionText}
                    </span>
                  </div>
                ))}
              </div>
            ) : data.conclusions.length > 0 ? (
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {data.conclusions.map((conc, idx) => (
                  <li
                    key={`c-${idx}`}
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: palette.textPrimary,
                      marginBottom: idx < data.conclusions.length - 1 ? '8px' : '0',
                    }}
                  >
                    • {conc}
                  </li>
                ))}
              </ul>
            ) : (
              <div style={{ fontSize: '13px', color: palette.textSecondary }}>
                أضف استنتاجاً نهائياً واربطه بالمعطيات لإبراز البناء المنطقي للإجابة.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 26px',
            borderTop: `1px solid ${palette.borderMuted}`,
            backgroundColor: palette.surfaceBg,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '12px',
            fontWeight: 700,
            color: palette.textSecondary,
          }}
        >
          <span>منصة كوتش سينا · بطاقة مراجعة وتحليل منهجي</span>
          <span>أفعال · معطيات · سندات · استنتاج</span>
        </div>
      </div>
    </div>
  );
});

export interface MethodologyExportPreviewModalProps {
  imageDataUrl: string;
  onClose: () => void;
  onDownload: () => void;
  highContrast?: boolean;
}

export function MethodologyExportPreviewModal({
  imageDataUrl,
  onClose,
  onDownload,
  highContrast = false,
}: MethodologyExportPreviewModalProps) {
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleShare = async () => {
    try {
      const response = await fetch(imageDataUrl);
      const blob = await response.blob();
      const file = new File([blob], 'kunz-methodology-summary.png', {
        type: 'image/png',
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: 'بطاقة ملخص التحليل المنهجي - كوتش سينا',
          files: [file],
        });
        setShareStatus('shared');
        window.setTimeout(() => setShareStatus('idle'), 2000);
        return;
      }

      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setShareStatus('copied');
        window.setTimeout(() => setShareStatus('idle'), 2000);
        return;
      }
    } catch {
      // Fallback to direct download if Web Share / Clipboard image is restricted
    }
    onDownload();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="معاينة بطاقة ملخص التحليل المنهجي"
      data-testid="methodology-export-preview-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-xl ${
          highContrast
            ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
            : 'border border-stone-200 bg-white text-stone-950 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 ${
            highContrast
              ? 'border-b-2 border-black dark:border-white'
              : 'border-b border-stone-200 dark:border-slate-800'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <ImageIcon
              className={`h-4 w-4 shrink-0 ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
              aria-hidden="true"
            />
            <h3 className="truncate text-sm font-extrabold">
              بطاقة ملخص التحليل المنهجي (جاهزة للحفظ والمشاركة)
            </h3>
          </div>

          <button
            type="button"
            data-testid="methodology-export-close-btn"
            onClick={onClose}
            aria-label="إغلاق معاينة الصورة"
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Rendered PNG Image Preview */}
        <div
          className={`flex-1 overflow-auto p-4 ${
            highContrast ? 'bg-white dark:bg-black' : 'bg-stone-100/80 dark:bg-slate-950/70'
          }`}
        >
          <img
            src={imageDataUrl}
            alt="بطاقة ملخص التحليل المنهجي تتضمن الأفعال الأدائية والمعطيات والاستنتاج النهائي"
            data-testid="methodology-export-preview-img"
            className={`mx-auto h-auto w-full max-w-[760px] rounded-xl ${
              highContrast
                ? 'border-2 border-black dark:border-white'
                : 'border border-stone-200 shadow-sm dark:border-slate-800'
            }`}
          />
        </div>

        {/* Modal Actions */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${
            highContrast
              ? 'border-t-2 border-black dark:border-white'
              : 'border-t border-stone-200 dark:border-slate-800'
          }`}
        >
          <p
            className={`text-xs font-semibold ${
              highContrast ? 'text-black dark:text-white' : 'text-stone-500 dark:text-slate-400'
            }`}
          >
            تم توليد البطاقة بدقة عالية بصيغة PNG.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="methodology-export-share-btn"
              onClick={() => void handleShare()}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                highContrast
                  ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                  : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {shareStatus !== 'idle' ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{shareStatus === 'copied' ? 'تم نسخ الصورة' : 'تمت المشاركة'}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>مشاركة البطاقة</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="methodology-export-download-btn"
              onClick={onDownload}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                highContrast
                  ? 'border-2 border-black bg-black text-white hover:opacity-90 dark:border-white dark:bg-white dark:text-black'
                  : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
              }`}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حفظ الصورة (PNG)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
