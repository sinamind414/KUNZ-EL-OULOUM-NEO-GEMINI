// src/components/CapitaineChatFab.tsx
// Always-visible Capitaine Kunz head-with-hat floating launcher.
// Supports an explicit `visible` state/prop so Capitaine's head-with-hat icon
// stays permanently visible on screen even after clicking the small X close button,
// allowing 1-tap reopening of the conversation at any time.

import { useEffect, useState } from 'react';
import { MessageCircle, Sparkles, X } from 'lucide-react';
import { CaptainAvatar } from './CaptainCoach';
import { useMobileBubbleSession } from '../hooks/useMobileBubbleSession';
import { prefetchCaptainDrawer } from '../lib/lazyScreenLoaders';

interface CapitaineChatFabProps {
  /** Keeps the Captain head-with-hat icon clearly visible on screen (defaults to true) */
  visible?: boolean;
  /** Temporarily suppresses the corner FAB only while the full chat modal is open */
  suppressed?: boolean;
  onOpenChat: () => void;
  /** Optional contextual short prompt shown in the dismissible side pill */
  contextualHintAr?: string;
}

export function CapitaineChatFab({
  visible = true,
  suppressed = false,
  onOpenChat,
  contextualHintAr,
}: CapitaineChatFabProps) {
  const [isVisible, setIsVisible] = useState<boolean>(visible);
  const { isDismissed, dismissForSession, restoreForSession } =
    useMobileBubbleSession('kunz_mobile_capitaine_fab_dismissed_v1');

  useEffect(() => {
    setIsVisible(visible);
  }, [visible]);

  if (!isVisible || suppressed) {
    return null;
  }

  const handleOpenInOneTap = () => {
    setIsVisible(true);
    restoreForSession();
    onOpenChat();
  };

  // Even when the user clicks X to close the speech/prompt bubble,
  // Capitaine's head-with-hat portrait icon REMAINS permanently visible in the corner
  // above page content with a small X button above it so 1 single tap opens the chat immediately.
  if (isDismissed) {
    return (
      <div
        dir="rtl"
        data-testid="capitaine-fab-docked-wrapper"
        data-visible={String(isVisible)}
        className="fixed bottom-[68px] left-2.5 z-40 flex items-center gap-1 sm:bottom-5 sm:left-4"
      >
        <div className="relative">
          <button
            type="button"
            data-testid="capitaine-fab-restore-tab"
            onPointerEnter={prefetchCaptainDrawer}
            onFocus={prefetchCaptainDrawer}
            onClick={handleOpenInOneTap}
            title="إظهار محادثة كوتش سينا بضغطة واحدة"
            aria-label="إظهار محادثة كوتش سينا بضغطة واحدة"
            className="group relative inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 border-teal-600/95 bg-white p-0.5 shadow-lg ring-2 ring-teal-500/25 transition-all hover:scale-105 hover:border-teal-700 active:scale-95 dark:border-teal-400/90 dark:bg-slate-900 dark:ring-teal-400/25"
          >
            <CaptainAvatar
              size="md"
              portrait
              className="h-full w-full rounded-full border-0"
            />
            <span
              data-testid="capitaine-fab-permanent-badge"
              aria-hidden="true"
              className="absolute -top-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-white shadow-sm ring-2 ring-white transition-transform group-hover:scale-110 dark:bg-teal-400 dark:text-slate-950 dark:ring-slate-900"
            >
              <MessageCircle className="h-2.5 w-2.5" />
            </span>
          </button>

          {/* Compact top-left X button above the portrait icon that re-opens the conversation in 1 tap */}
          <button
            type="button"
            data-testid="capitaine-fab-docked-reopen-x"
            onClick={handleOpenInOneTap}
            title="إعادة فتح محادثة كوتش سينا بضغطة واحدة"
            aria-label="إعادة فتح محادثة كوتش سينا بضغطة واحدة"
            className="absolute -top-1.5 -left-1.5 z-10 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-teal-600/70 bg-white text-teal-900 shadow-sm transition-colors hover:bg-teal-50 active:scale-90 dark:border-teal-400/70 dark:bg-slate-900 dark:text-teal-200"
          >
            <X className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      data-visible={String(isVisible)}
      className="fixed bottom-[68px] left-2.5 z-40 flex items-center gap-2 sm:bottom-5 sm:left-4"
    >
      {/* Always-visible Capitaine head-with-hat circular icon + 1-tap open chat */}
      <div className="relative">
        {/* Small X button above the icon: closes the extra bubble while keeping the head-with-hat icon visible */}
        <button
          type="button"
          data-testid="capitaine-fab-mobile-dismiss"
          onClick={dismissForSession}
          title="إغلاق فقاعة كوتش سينا مع إبقاء الأيقونة ظاهرة"
          aria-label="إغلاق فقاعة كوتش سينا مع إبقاء الأيقونة ظاهرة"
          className="absolute -top-1.5 -left-1.5 z-10 inline-flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border border-stone-300 bg-white/95 text-stone-500 shadow-sm transition-colors hover:border-stone-400 hover:bg-stone-100 hover:text-stone-900 active:scale-90 dark:border-slate-600 dark:bg-slate-900/95 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-2.5 w-2.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="capitaine-chat-fab"
          onPointerEnter={prefetchCaptainDrawer}
          onFocus={prefetchCaptainDrawer}
          onClick={handleOpenInOneTap}
          title="اسأل كوتش سينا"
          aria-label="اسأل كوتش سينا"
          className="relative inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-teal-700 p-0.5 shadow-lg ring-2 ring-teal-600/20 transition-transform hover:scale-105 hover:bg-teal-800 active:scale-95 sm:h-13 sm:w-13 dark:border-slate-800 dark:bg-teal-500 dark:ring-teal-400/25 dark:hover:bg-teal-400"
        >
          <CaptainAvatar
            size="md"
            portrait
            className="h-full w-full rounded-full border-0"
          />
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow-xs ring-2 ring-white dark:ring-slate-900"
          >
            <MessageCircle className="h-3 w-3" />
          </span>
        </button>
      </div>

      {/* Optional compact desktop contextual prompt pill (dismissible via X above) */}
      {contextualHintAr && (
        <button
          type="button"
          onClick={handleOpenInOneTap}
          className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-teal-200 bg-white/95 px-3 py-1.5 text-xs font-extrabold text-teal-900 shadow-md backdrop-blur-xs transition-colors hover:bg-teal-50 sm:inline-flex dark:border-teal-500/40 dark:bg-slate-900/95 dark:text-teal-200 dark:hover:bg-slate-800"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          <span className="max-w-[180px] truncate">{contextualHintAr}</span>
        </button>
      )}
    </div>
  );
}
