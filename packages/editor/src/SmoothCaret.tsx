import { useEffect, useRef, type RefObject } from 'react';
import { caretPosition, selectionCaretRect, type CaretRect } from './caret-geometry.js';

export interface CaretAdapter {
  /** Model-based editors can verify that the document position matches the DOM. */
  isSelectionReady?: (selection: Selection) => boolean;
  /** Optional model-based geometry, never used while IME composition owns the selection. */
  getCaretRect?: (selection: Selection) => CaretRect | null;
  /** Schedule after model changes that may not emit a DOM event. */
  subscribe?: (onChange: () => void) => () => void;
}

export interface SmoothCaretProps {
  editableRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
  adapter?: CaretAdapter;
}

type VisualPosition = { transform: string; height: string };

const nativeCaretOverride = 'p-smooth-caret-active';
const motionEasing = 'cubic-bezier(.2, .75, .2, 1)';

/** Place beside the editable, directly inside its positioned scroll container. */
export function SmoothCaret({ editableRef, scrollRef, enabled = true, adapter }: SmoothCaretProps) {
  const caretRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const editable = editableRef.current;
    const scroller = scrollRef.current;
    const caret = caretRef.current;
    if (!enabled || !editable || !scroller || !caret || !scroller.contains(editable)) return;
    const doc = editable.ownerDocument;
    const win = doc.defaultView;
    if (!win) return;
    const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
    let windowFocused = doc.hasFocus();
    let composing = false;
    let disposed = false;
    let frame: number | null = null;
    let blinkTimer: number | null = null;
    let lastPosition = '';
    let interrupted: VisualPosition | null = null;
    let resume: Animation | null = null;

    const visualPosition = (): VisualPosition => {
      const style = win.getComputedStyle(caret);
      return { transform: style.transform, height: style.height };
    };

    const hide = () => {
      editable.classList.remove(nativeCaretOverride);
      caret.hidden = true;
      caret.dataset.blinking = 'false';
      interrupted = null;
      resume?.cancel();
      resume = null;
      if (blinkTimer !== null) win.clearTimeout(blinkTimer);
      blinkTimer = null;
    };

    const activeSelection = () => {
      if (disposed || !windowFocused || !doc.hasFocus() || doc.visibilityState !== 'visible'
        || doc.activeElement !== editable || !editable.isContentEditable || reducedMotion.matches) return null;
      const selection = doc.getSelection();
      if (!selection?.rangeCount || !selection.isCollapsed || !selection.focusNode
        || !editable.contains(selection.focusNode)) return null;
      return selection;
    };

    const update = () => {
      frame = null;
      const selection = activeSelection();
      if (!selection) return hide();
      let rect: CaretRect | null;
      try {
        if (!composing && adapter?.isSelectionReady?.(selection) === false) {
          const origin = interrupted ?? (caret.hidden ? null : visualPosition());
          hide();
          interrupted = origin;
          return;
        }
        rect = !composing && adapter?.getCaretRect
          ? adapter.getCaretRect(selection)
          : selectionCaretRect(selection);
      } catch {
        return hide();
      }
      if (!rect) return hide();
      const point = caretPosition(rect, scroller, selection.focusNode!);
      if (!point) return hide();
      const { x, y, height } = point;
      const position = `${x}:${y}:${height}`;
      const wasVisible = !caret.hidden;
      if (wasVisible && position === lastPosition) return;
      const origin = interrupted ?? (resume ? visualPosition() : null);

      caret.dataset.animate = wasVisible || origin ? 'true' : 'false';
      caret.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      caret.style.height = `${height}px`;
      caret.hidden = false;
      editable.classList.add(nativeCaretOverride);
      interrupted = null;
      if (origin && typeof caret.animate === 'function') {
        resume?.cancel();
        const duration = win.getComputedStyle(caret).transitionDuration.split(',')[0].trim();
        const durationMs = Number.parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000);
        if (durationMs > 0) {
          const animation = caret.animate([origin, { transform: caret.style.transform, height: caret.style.height }],
            { duration: durationMs, easing: motionEasing });
          resume = animation;
          animation.onfinish = () => { if (resume === animation) resume = null; };
        }
      }

      caret.dataset.blinking = 'false';
      if (blinkTimer !== null) win.clearTimeout(blinkTimer);
      blinkTimer = win.setTimeout(() => {
        blinkTimer = null;
        if (!disposed && !caret.hidden) {
          caret.dataset.blinking = 'true';
          editable.classList.remove(nativeCaretOverride);
        }
      }, 550);
      lastPosition = position;
    };

    const schedule = () => {
      // WebKit reports compositionupdate before replacing the previous preedit.
      // Inspect its collapsed native selection after that edit, before paint.
      if (!composing && !activeSelection()) return hide();
      if (frame === null) frame = win.requestAnimationFrame(update);
    };
    const startComposition = () => {
      composing = true;
      schedule();
    };
    const endComposition = () => {
      composing = false;
      if (frame === null) frame = win.requestAnimationFrame(update);
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) startComposition();
      else schedule();
    };
    const input = (event: Event) => {
      const change = event as InputEvent;
      if (change.isComposing) return startComposition();
      if (change.inputType !== 'insertCompositionText') composing = false;
      schedule();
    };
    const focus = () => {
      windowFocused = doc.hasFocus();
      schedule();
    };
    const focusOut = () => {
      composing = false;
      hide();
    };
    const blur = () => {
      windowFocused = false;
      focusOut();
    };
    const visibility = () => {
      if (doc.visibilityState === 'hidden') hide();
      else schedule();
    };
    const motion = () => {
      if (reducedMotion.matches) hide();
      else schedule();
    };

    // These listeners only observe, even during composition and focus changes.
    const events = new AbortController();
    const capture = { capture: true, signal: events.signal };
    const normal = { signal: events.signal };
    editable.addEventListener('compositionstart', startComposition, capture);
    editable.addEventListener('compositionupdate', startComposition, capture);
    editable.addEventListener('compositionend', endComposition, capture);
    editable.addEventListener('keydown', keydown, capture);
    editable.addEventListener('input', input, capture);
    editable.addEventListener('focusin', focus, capture);
    editable.addEventListener('focusout', focusOut, capture);
    doc.addEventListener('selectionchange', schedule, normal);
    doc.addEventListener('visibilitychange', visibility, normal);
    scroller.addEventListener('scroll', schedule, { ...capture, passive: true });
    win.addEventListener('blur', blur, normal);
    win.addEventListener('focus', focus, normal);
    win.addEventListener('resize', schedule, normal);
    win.addEventListener('pleiades:app-zoom', schedule, normal);
    win.addEventListener('pleiades:typography', schedule, normal);
    doc.fonts?.addEventListener('loadingdone', schedule, normal);
    reducedMotion.addEventListener('change', motion, normal);
    const resize = new ResizeObserver(schedule);
    resize.observe(scroller);
    resize.observe(editable);
    const unsubscribe = adapter?.subscribe?.(schedule);
    schedule();

    return () => {
      disposed = true;
      if (frame !== null) win.cancelAnimationFrame(frame);
      hide();
      events.abort();
      resize.disconnect();
      unsubscribe?.();
    };
  }, [adapter, editableRef, enabled, scrollRef]);

  return <span ref={caretRef} className="p-smooth-caret" aria-hidden="true" hidden />;
}
