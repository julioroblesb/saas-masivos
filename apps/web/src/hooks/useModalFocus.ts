'use client';

import { useEffect, type RefObject } from 'react';

/** Keyboard containment and focus restoration for existing custom dialogs. */
export function useModalFocus(
  active: boolean,
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const selector =
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]';
    const focusable = () =>
      Array.from(ref.current?.querySelectorAll<HTMLElement>(selector) ?? []).filter(
        (node) => node.getClientRects().length > 0,
      );
    const frame = requestAnimationFrame(() => (focusable()[0] ?? ref.current)?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const owner =
        event.target instanceof Element ? event.target.closest('[role="dialog"]') : null;
      if (owner && owner !== ref.current) return;
      // Portaled selects and nested dialogs own their keyboard interaction.
      const portal =
        event.target instanceof Element &&
        event.target.closest(
          '[role="listbox"], [role="combobox"][aria-expanded="true"], [data-slot="dialog-content"], .swal2-container, .flatpickr-calendar, .flatpickr-input.active',
        );
      if (portal) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const nodes = focusable();
      const first = nodes[0],
        last = nodes.at(-1);
      if (!first) {
        event.preventDefault();
        ref.current?.focus();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === ref.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, [active, onClose, ref]);
}
