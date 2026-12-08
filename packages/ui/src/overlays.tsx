import {
  cloneElement, useCallback, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type KeyboardEvent, type ReactElement, type ReactNode,
} from 'react';
import { Button, IconButton } from './controls.js';
import { classes } from './primitives.js';

function composing(event: KeyboardEvent) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

export type DialogProps = Omit<ComponentProps<'dialog'>, 'open' | 'title' | 'onClose' | 'onCancel' | 'ref'> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  dismissible?: boolean;
  closeLabel?: string;
};

function Modal({
  open, onOpenChange, title, description, dismissible = true, closeLabel = 'Close dialog', alert,
  className, children, onClick, onKeyDownCapture, ...props
}: DialogProps & { alert?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
    return () => { if (node.open) node.close(); };
  }, [open]);

  return <dialog {...props} className={classes('p-dialog', className)} ref={dialog}
    role={alert ? 'alertdialog' : undefined} aria-labelledby={`${id}-title`}
    aria-describedby={description === undefined ? undefined : `${id}-description`}
    onKeyDownCapture={event => {
      onKeyDownCapture?.(event);
      if (event.key === 'Escape' && composing(event)) event.preventDefault();
    }}
    onCancel={event => {
      event.preventDefault();
      if (dismissible) onOpenChange(false);
    }}
    onClose={event => {
      if (open && !event.currentTarget.open) onOpenChange(false);
    }}
    onClick={event => {
      onClick?.(event);
      if (event.defaultPrevented || event.target !== event.currentTarget || !dismissible || alert) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom) onOpenChange(false);
    }}>
    <div className="p-dialog-header">
      <h2 id={`${id}-title`}>{title}</h2>
      {dismissible && <IconButton label={closeLabel} onClick={() => onOpenChange(false)}>
        <span aria-hidden="true">×</span>
      </IconButton>}
    </div>
    {description !== undefined && <p className="p-dialog-description" id={`${id}-description`}>{description}</p>}
    {children}
  </dialog>;
}

export function Dialog(props: DialogProps) {
  return <Modal {...props} />;
}

export function AlertDialog(props: DialogProps) {
  return <Modal {...props} alert />;
}

type PopupPoint = { x: number; y: number };

function usePopup(onShown: (popup: HTMLDivElement, first: boolean) => void) {
  const trigger = useRef<HTMLElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [configuration, setConfiguration] = useState<{ point?: PopupPoint; first: boolean } | null>(null);
  const open = configuration !== null;

  const close = useCallback((restoreFocus = false) => {
    const node = popup.current;
    if (typeof node?.hidePopover === 'function' && node.matches(':popover-open')) node.hidePopover();
    setConfiguration(null);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const menu = popup.current;
    const anchor = trigger.current;
    if (!configuration || !menu || !anchor) return;

    const doc = menu.ownerDocument;
    const win = doc.defaultView;
    if (!win) return;
    const supportsPopover = typeof menu.showPopover === 'function';

    const { point, first } = configuration;
    if (supportsPopover && !menu.matches(':popover-open')) menu.showPopover();

    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const bounds = menu.getBoundingClientRect();
      const scale = menu.offsetWidth ? bounds.width / menu.offsetWidth : 1;
      const currentLeft = parseFloat(menu.style.left) || 0;
      const currentTop = parseFloat(menu.style.top) || 0;
      const originX = bounds.left - currentLeft * scale;
      const originY = bounds.top - currentTop * scale;
      const padding = 4 * scale;
      const viewport = doc.documentElement;
      const rtl = win.getComputedStyle(anchor).direction === 'rtl';
      const start = point?.x ?? (rtl ? rect.right - bounds.width : rect.left);
      const below = (point?.y ?? rect.bottom) + padding;
      const above = (point?.y ?? rect.top) - bounds.height - padding;
      const fit = (requested: number, size: number, limit: number) =>
        Math.max(padding, Math.min(requested, limit - size - padding));

      menu.style.left = `${(fit(start, bounds.width, viewport.clientWidth) - originX) / (scale || 1)}px`;
      menu.style.top = `${(fit(below + bounds.height > viewport.clientHeight && above >= padding ? above : below,
        bounds.height, viewport.clientHeight) - originY) / (scale || 1)}px`;
    };
    position();
    onShown(menu, first);

    const dismiss = (event: Event) => {
      const path = event.composedPath();
      if (!path.includes(menu) && !path.includes(anchor)) close();
    };
    doc.addEventListener('pointerdown', dismiss, true);
    doc.addEventListener('focusin', dismiss, true);
    win.addEventListener('resize', position);
    doc.addEventListener('scroll', position, true);
    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    observer.observe(menu);
    return () => {
      doc.removeEventListener('pointerdown', dismiss, true);
      doc.removeEventListener('focusin', dismiss, true);
      win.removeEventListener('resize', position);
      doc.removeEventListener('scroll', position, true);
      observer.disconnect();
      if (supportsPopover && menu.matches(':popover-open')) menu.hidePopover();
    };
  }, [configuration, onShown, close]);

  return {
    popup, trigger, open, close,
    show: (first = true, point?: PopupPoint) => setConfiguration({ first, point }),
  };
}

export type MenuItem = {
  id: string;
  label: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
};

function focusMenuItem(menu: HTMLDivElement, first: boolean) {
  const items = menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
  items[first ? 0 : items.length - 1]?.focus();
}

function MenuBody({
  state, id, items, label, className,
}: {
  state: ReturnType<typeof usePopup>;
  id: string;
  items: readonly MenuItem[];
  label: string;
  className?: string;
}) {
  const keydown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || composing(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      state.close(true);
      return;
    }
    if (event.key === 'Tab') {
      state.close(true);
      return;
    }

    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    if (!items.length) return;
    const index = items.indexOf(event.currentTarget.ownerDocument.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    switch (event.key) {
      case 'ArrowDown': next = items[(index + 1) % items.length]; break;
      case 'ArrowUp': next = items[(index <= 0 ? items.length : index) - 1]; break;
      case 'Home': next = items[0]; break;
      case 'End': next = items[items.length - 1]; break;
      default:
        if (event.key.length === 1 && event.key.trim()) {
          const reordered = [...items.slice(index + 1), ...items.slice(0, index + 1)];
          next = reordered.find(item => item.textContent?.trimStart().toLocaleLowerCase()
            .startsWith(event.key.toLocaleLowerCase()));
        }
    }
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return <div id={id} ref={state.popup} popover="manual" data-open={state.open || undefined}
    className={classes('p-popup', 'p-menu', className)} role="menu" aria-label={label} onKeyDown={keydown}>
    {items.map(item => <button key={item.id} type="button" role="menuitem" tabIndex={-1}
      disabled={item.disabled} className="p-menu-item" onClick={() => {
        state.close(true);
        item.onSelect();
      }}>{item.label}</button>)}
  </div>;
}

export function DropdownMenu({
  label, items, className, triggerClassName,
}: {
  label: string;
  items: readonly MenuItem[];
  className?: string;
  triggerClassName?: string;
}) {
  const state = usePopup(focusMenuItem);
  const id = useId();
  return <>
    <Button ref={node => { state.trigger.current = node; }} className={triggerClassName}
      aria-haspopup="menu" aria-expanded={state.open} aria-controls={id}
      disabled={items.every(item => item.disabled)} onClick={() => {
        if (state.open) state.close();
        else state.show();
      }}
      onKeyDown={event => {
        if (composing(event) || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        state.show(event.key === 'ArrowDown');
      }}>{label}</Button>
    <MenuBody state={state} id={id} label={label} items={items} className={className} />
  </>;
}

export function ContextMenu({
  label, children, items, className, ...props
}: Omit<ComponentProps<'div'>, 'ref'> & { label: string; items: readonly MenuItem[] }) {
  const state = usePopup(focusMenuItem);
  const id = useId();
  const target = useRef<HTMLDivElement>(null);

  return <>
    <div role="group" aria-label={label} {...props} className={className} tabIndex={props.tabIndex ?? 0} ref={target}
      aria-haspopup="menu" aria-expanded={state.open} aria-controls={id}
      onContextMenu={event => {
        props.onContextMenu?.(event);
        if (event.defaultPrevented || items.every(item => item.disabled)) return;
        event.preventDefault();
        state.trigger.current = event.target instanceof HTMLElement && event.target.tabIndex >= 0
          ? event.target : target.current;
        state.show(true, { x: event.clientX, y: event.clientY });
      }}
      onKeyDown={event => {
        props.onKeyDown?.(event);
        if (event.defaultPrevented || composing(event) || items.every(item => item.disabled)) return;
        if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
        event.preventDefault();
        state.trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : target.current;
        state.show();
      }}>{children}</div>
    <MenuBody state={state} id={id} label={label} items={items} />
  </>;
}

function focusPopup(popup: HTMLDivElement) {
  const first = popup.querySelector<HTMLElement>(
    '[autofocus], button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]',
  );
  (first ?? popup).focus();
}

export function Popover({ label, children, className, triggerClassName }: {
  label: string;
  children: ReactNode;
  className?: string;
  triggerClassName?: string;
}) {
  const state = usePopup(focusPopup);
  const id = useId();
  return <>
    <Button ref={node => { state.trigger.current = node; }} className={triggerClassName}
      aria-haspopup="dialog" aria-expanded={state.open} aria-controls={id} onClick={() => {
        if (state.open) state.close();
        else state.show();
      }}>{label}</Button>
    <div id={id} ref={state.popup} role="dialog" aria-label={label} tabIndex={-1}
      className={classes('p-popup', 'p-popover', className)} popover="manual" data-open={state.open || undefined}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented || composing(event)) return;
        event.preventDefault();
        event.stopPropagation();
        state.close(true);
      }}>
      {children}
    </div>
  </>;
}

export function Tooltip({ children, content, className }: {
  children: ReactElement<{ 'aria-describedby'?: string }>;
  content: ReactNode;
  className?: string;
}) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return <span className={classes('p-tooltip-anchor', className)} data-dismissed={dismissed || undefined}
    onPointerLeave={() => setDismissed(false)} onBlur={() => setDismissed(false)}
    onKeyDown={event => {
      if (event.key === 'Escape' && !composing(event)) setDismissed(true);
    }}>
    {cloneElement(children, { 'aria-describedby': classes(children.props['aria-describedby'], id) })}
    <span id={id} className="p-tooltip" role="tooltip">{content}</span>
  </span>;
}
