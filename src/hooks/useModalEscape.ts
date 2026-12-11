// src/hooks/useModalEscape.ts
// Clean capture-phase Escape key handler with automatic removeEventListener cleanup.
// Only closes the modal if it is currently the topmost open [role="dialog"] element.

import { useEffect, useRef, type RefObject } from 'react';
import { isTopmostDialogElement, readElementZIndex } from '../lib/modalEscape';

export function useModalEscape(
  isOpen: boolean,
  onClose: () => void,
  dialogRef: RefObject<HTMLElement | null>,
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const currentDialog = dialogRef.current;
      if (!currentDialog) return;

      const openDialogs = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"]'),
      );
      if (!isTopmostDialogElement(currentDialog, openDialogs, readElementZIndex)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onCloseRef.current();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, dialogRef]);
}
