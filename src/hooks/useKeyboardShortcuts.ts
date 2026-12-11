// src/hooks/useKeyboardShortcuts.ts
// Global keyboard navigation listener delegating safe key events to app actions.

import { useEffect, useRef } from 'react';
import {
  isEditableEventTarget,
  resolveKeyboardShortcut,
  type KeyboardShortcutAction,
} from '../lib/keyboardShortcuts';

interface UseKeyboardShortcutsOptions {
  modalOpen: boolean;
  splashVisible: boolean;
  onAction: (action: KeyboardShortcutAction) => void;
}

export function useKeyboardShortcuts({
  modalOpen,
  splashVisible,
  onAction,
}: UseKeyboardShortcutsOptions) {
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = resolveKeyboardShortcut(
        {
          key: event.key,
          code: event.code,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          shiftKey: event.shiftKey,
          repeat: event.repeat,
          isEditableTarget: isEditableEventTarget(event.target),
        },
        { modalOpen, splashVisible },
      );

      if (!action) return;
      if (action === 'toggle_help' && event.key === 'F1') {
        event.preventDefault();
      }
      onActionRef.current(action);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, splashVisible]);
}
