import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { normalizeArabic } from '../utils/arabicNormalize';

export interface MobileStickyPickerItem {
  id: string;
  shortLabel: string;
  prefix?: string;
  searchText?: string;
}

export interface MobileStickyPickerFilter {
  id: string;
  label: string;
}

export interface MobileStickyPickerProps {
  items: MobileStickyPickerItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  testIdPrefix: string;
  totalCount?: number;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: MobileStickyPickerFilter[];
  activeFilter?: string;
  onFilterChange?: (filterId: string) => void;
  onNavigateToContent?: () => void;
  /** Show the picker only below the 1024px Tailwind `lg` breakpoint. */
  className?: string;
}

/**
 * Mobile-only, low-scroll navigation for list + detail views.
 * Desktop navigation remains the caller's existing list/grid (`lg:block`).
 */
export function MobileStickyPicker({
  items,
  selectedId,
  onSelect,
  ariaLabel,
  testIdPrefix,
  totalCount,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'ابحث...',
  filters = [],
  activeFilter,
  onFilterChange,
  onNavigateToContent,
  className = '',
}: MobileStickyPickerProps) {
  const [open, setOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeIndex = Math.max(0, items.findIndex((item) => item.id === selectedId));
  const activeItem = items[activeIndex];
  const displayCount = totalCount ?? items.length;
  const drawerSearch = onSearchChange ? searchValue : localSearch;
  const normalizedSearch = normalizeArabic(drawerSearch);
  const visibleItems = normalizedSearch
    ? items.filter((item) => normalizeArabic(`${item.prefix ?? ''} ${item.shortLabel} ${item.searchText ?? ''}`).includes(normalizedSearch))
    : items;

  const goTo = (id: string) => {
    onSelect(id);
    setOpen(false);
    onNavigateToContent?.();
  };

  const navigate = (delta: -1 | 1) => {
    const next = items[activeIndex + delta];
    if (next) goTo(next.id);
  };

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const row = rowRefs.current[selectedId];
      row?.scrollIntoView({ block: 'nearest' });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, selectedId]);

  const picker = (
    <>
      <div
        dir="rtl"
        data-testid={`${testIdPrefix}-sticky-picker`}
        className={`sticky top-0 z-30 flex min-h-11 items-center gap-1 rounded-xl border border-stone-200 bg-white/95 px-1.5 py-1 shadow-sm backdrop-blur-md lg:hidden dark:border-slate-700 dark:bg-slate-900/95 ${className}`}
      >
        <button
          type="button"
          aria-label="التالي"
          data-testid={`${testIdPrefix}-picker-next`}
          disabled={activeIndex >= items.length - 1}
          onClick={() => navigate(1)}
          className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-extrabold text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          التالي
        </button>
        <button
          type="button"
          data-testid={`${testIdPrefix}-picker-open`}
          aria-label={`${ariaLabel}، فتح القائمة`}
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="flex min-w-0 min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-teal-50 px-2 text-xs font-extrabold text-teal-900 dark:bg-teal-500/15 dark:text-teal-100"
        >
          <span className="truncate">
            {activeItem?.prefix ? `${activeItem.prefix} ` : ''}
            {activeItem?.shortLabel ?? ariaLabel} · {items.length ? activeIndex + 1 : 0}/{displayCount} ▾
          </span>
        </button>
        <button
          type="button"
          aria-label="السابق"
          data-testid={`${testIdPrefix}-picker-prev`}
          disabled={activeIndex <= 0}
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-extrabold text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          السابق
        </button>
      </div>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          dir="rtl"
          data-testid={`${testIdPrefix}-picker-overlay`}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] lg:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            data-testid={`${testIdPrefix}-picker-drawer`}
            className="flex max-h-[75dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-[#FAFAF9] shadow-2xl dark:border-slate-700 dark:bg-slate-950"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 dark:border-slate-800">
              <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">{ariaLabel}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق القائمة"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-stone-500 hover:bg-stone-200 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {(displayCount > 6) && (
              <div className="shrink-0 space-y-2 border-b border-stone-200 p-3 dark:border-slate-800">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                  <input
                    autoFocus
                    type="search"
                    value={drawerSearch}
                    onChange={(event) => onSearchChange ? onSearchChange(event.target.value) : setLocalSearch(event.target.value)}
                    aria-label={`ابحث في ${ariaLabel}`}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border border-stone-200 bg-white py-2.5 pr-9 pl-3 text-sm font-semibold text-stone-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                {filters.length > 0 && (
                  <div role="group" aria-label="تصفية العناصر" className="flex flex-nowrap gap-1.5 overflow-x-auto whitespace-nowrap">
                    {filters.map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        aria-pressed={activeFilter === filter.id}
                        onClick={() => onFilterChange?.(filter.id)}
                        className={`min-h-8 shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-extrabold ${activeFilter === filter.id ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950' : 'border-stone-200 bg-white text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {visibleItems.map((item, index) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    ref={(node) => { rowRefs.current[item.id] = node; }}
                    type="button"
                    data-testid={`${testIdPrefix}-picker-item-${item.id}`}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => goTo(item.id)}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center gap-2 border-b border-stone-200/80 px-3 py-2 text-right text-sm dark:border-slate-800 ${active ? 'rounded-lg border-teal-700 bg-teal-50 font-extrabold text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100' : 'text-stone-800 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-900'}`}
                  >
                    {item.prefix && <span className="shrink-0 font-mono text-xs tabular-nums text-teal-700 dark:text-teal-400">{item.prefix}</span>}
                    <span className="min-w-0 flex-1 truncate">{item.shortLabel}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-stone-400 dark:text-slate-500">{index + 1}/{items.length}</span>
                  </button>
                );
              })}
              {visibleItems.length === 0 && <p className="p-6 text-center text-sm font-semibold text-stone-500">لا توجد عناصر مطابقة.</p>}
            </div>
          </section>
        </div>,
        document.body,
      )}
    </>
  );

  return picker;
}
