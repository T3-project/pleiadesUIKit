import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject,
} from 'react';
import { Button } from './controls.js';
import { classes } from './primitives.js';

export type LayoutPreset = 'modern' | 'flush';

function hasSlot(content: ReactNode) {
  return content != null && typeof content !== 'boolean';
}

export type AppShellProps = ComponentProps<'div'> & {
  header?: ReactNode;
  footer?: ReactNode;
  preset?: LayoutPreset;
};

export function AppShell({ header, footer, preset, className, children, ...props }: AppShellProps) {
  return <div {...props} className={classes('p-app-shell', className)}
    data-layout-preset={preset} data-has-header={hasSlot(header) || undefined}>
    {header}
    <div className="p-app-content">{children}</div>
    {footer}
  </div>;
}

export type PanelProps = ComponentProps<'section'> & {
  header?: ReactNode;
  toolbar?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
  tone?: 'default' | 'raised' | 'subtle';
  preset?: LayoutPreset;
};

export function Panel({
  className, header, toolbar, footer, bodyClassName, tone = 'default', preset, children, ...props
}: PanelProps) {
  const hasHeader = hasSlot(header);
  const hasToolbar = hasSlot(toolbar);
  const hasFooter = hasSlot(footer);
  const hasBar = hasHeader || hasToolbar;
  const hasBody = hasBar || hasFooter || bodyClassName != null;
  return <section {...props} className={classes('p-panel', className)}
    data-panel-tone={tone} data-layout-preset={preset}>
    {hasBar && <div className="p-panel-bar">
      {hasHeader && <header className="p-panel-header">{header}</header>}
      {hasToolbar && <div className="p-panel-toolbar">{toolbar}</div>}
    </div>}
    {hasBody ? <div className={classes('p-panel-body', bodyClassName)}>{children}</div> : children}
    {hasFooter && <footer className="p-panel-footer">{footer}</footer>}
  </section>;
}

export type PanelGroupProps = ComponentProps<'div'> & {
  orientation?: 'horizontal' | 'vertical';
  preset?: LayoutPreset;
};

export function PanelGroup({ orientation = 'horizontal', preset, className, ...props }: PanelGroupProps) {
  return <div {...props} className={classes('p-panel-group', className)} data-orientation={orientation}
    data-layout-preset={preset} />;
}

export type WorkspaceLayoutProps = ComponentProps<'div'> & {
  sidebar?: ReactNode;
  inspector?: ReactNode;
  inset?: boolean;
  preset?: LayoutPreset;
};

export function WorkspaceLayout({
  sidebar, inspector, children, inset, preset, className, ...props
}: WorkspaceLayoutProps) {
  return <div {...props} className={classes('p-workspace-layout', className)}
    data-workspace-inset={inset || undefined} data-layout-preset={preset}>
    {sidebar}
    <div className="p-workspace">{children}</div>
    {inspector}
  </div>;
}

export function Sidebar({ className, preset, ...props }: ComponentProps<'nav'> & { preset?: LayoutPreset }) {
  return <nav {...props} className={classes('p-sidebar', className)} data-layout-preset={preset} />;
}

export function SidebarItem({ selected, className, children, icon, trailing, ...props }: ComponentProps<'button'> & {
  selected?: boolean;
  icon?: ReactNode;
  trailing?: ReactNode;
}) {
  return <Button {...props} variant="ghost" className={classes('p-sidebar-item', className)}
    aria-current={selected ? 'page' : props['aria-current']}>
    {icon && <span className="p-sidebar-icon" aria-hidden="true">{icon}</span>}
    <span className="p-sidebar-label">{children}</span>
    {trailing}
  </Button>;
}

export function NavigationSidebar({ header, footer, label, className, children, ...props }: ComponentProps<'aside'> & {
  header?: ReactNode;
  footer?: ReactNode;
  label: string;
}) {
  return <aside {...props} className={classes('p-navigation-sidebar', className)}>
    {header}
    <Sidebar aria-label={label}>{children}</Sidebar>
    {footer}
  </aside>;
}

export function ActivityBar({ className, ...props }: ComponentProps<'nav'>) {
  return <nav {...props} className={classes('p-activity-bar', className)} />;
}

export function StatusBar({ className, ...props }: ComponentProps<'footer'>) {
  return <footer {...props} className={classes('p-status-bar', className)} />;
}

export function Toolbar({ className, preset, ...props }: ComponentProps<'div'> & { preset?: LayoutPreset }) {
  return <div role="group" {...props} className={classes('p-toolbar', className)} data-layout-preset={preset} />;
}

const defaultHandleSize = 8;

export function fitSplitSize({
  available, preferred, min, max, remaining, handleSize = defaultHandleSize,
}: {
  available: number | null;
  preferred: number;
  min: number;
  max: number;
  remaining: number;
  handleSize?: number;
}) {
  const ceiling = Math.max(0, Math.floor(available === null ? max : Math.min(max, available - handleSize - remaining)));
  const floor = Math.min(Math.ceil(min), ceiling);
  return { size: Math.max(floor, Math.min(ceiling, Math.round(preferred))), min: floor, max: ceiling };
}

type SplitOrientation = 'horizontal' | 'vertical';
type SplitPlacement = 'start' | 'end';

type ResizeSession = {
  initial: number;
  start: number;
  scale: number;
  direction: number;
  pointerId: number;
  target: HTMLDivElement;
};

function ResizeHandle({
  elementRef, label, orientation, placement, primaryId, size, min, max, reset, change, commit, cancel,
}: {
  elementRef: RefObject<HTMLDivElement | null>;
  label: string;
  orientation: SplitOrientation;
  placement: SplitPlacement;
  primaryId: string;
  size: number;
  min: number;
  max: number;
  reset: () => void;
  change: (size: number) => void;
  commit: () => void;
  cancel: () => void;
}) {
  const drag = useRef<ResizeSession | null>(null);
  const vertical = orientation === 'vertical';
  const [dragging, setDragging] = useState(false);
  const callbacks = useRef({ commit, cancel });
  callbacks.current = { commit, cancel };

  const end = useCallback((revert = false) => {
    const session = drag.current;
    if (!session) return;
    drag.current = null;
    setDragging(false);
    if (session.target.hasPointerCapture(session.pointerId)) session.target.releasePointerCapture(session.pointerId);
    if (revert) callbacks.current.cancel();
    else callbacks.current.commit();
  }, []);

  useEffect(() => {
    const blur = () => end();
    const hidden = () => { if (document.hidden) end(); };
    window.addEventListener('blur', blur);
    window.addEventListener('resize', blur);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', blur);
      document.removeEventListener('visibilitychange', hidden);
      end();
    };
  }, [end]);

  const coordinate = (event: PointerEvent) => vertical ? event.clientY : event.clientX;
  const direction = (target: HTMLDivElement) => {
    const rtl = !vertical && getComputedStyle(target).direction === 'rtl';
    return (placement === 'end' ? -1 : 1) * (rtl ? -1 : 1);
  };

  const endPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === drag.current?.pointerId) end();
  };

  return <div ref={elementRef} className="p-resize-handle" role="separator" aria-label={label} aria-controls={primaryId}
    aria-orientation={vertical ? 'horizontal' : 'vertical'} aria-valuenow={size}
    aria-valuemin={min} aria-valuemax={max} aria-valuetext={`${size} px`}
    aria-disabled={max <= min || undefined} tabIndex={max <= min ? -1 : 0}
    data-window-no-drag data-dragging={dragging || undefined}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary || max <= min) return;
      event.preventDefault();
      event.stopPropagation();
      end();
      const target = event.currentTarget;
      const bounds = target.getBoundingClientRect();
      const style = getComputedStyle(target);
      const length = parseFloat(vertical ? style.height : style.width);
      const scale = (vertical ? bounds.height : bounds.width) / length;
      target.focus({ preventScroll: true });
      target.setPointerCapture(event.pointerId);
      drag.current = {
        initial: size, start: coordinate(event), scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
        direction: direction(target), target, pointerId: event.pointerId,
      };
      setDragging(true);
    }}
    onPointerMove={event => {
      const session = drag.current;
      if (!session || event.pointerId !== session.pointerId) return;
      const delta = (coordinate(event) - session.start) * session.direction / session.scale;
      change(session.initial + delta);
    }}
    onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}
    onDoubleClick={event => {
      event.preventDefault();
      event.stopPropagation();
      end();
      if (max > min) reset();
    }}
    onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
      if (event.nativeEvent.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape' && drag.current) {
        event.preventDefault();
        event.stopPropagation();
        end(true);
        return;
      }
      if (max <= min) return;
      const lower = vertical ? 'ArrowUp' : 'ArrowLeft';
      const higher = vertical ? 'ArrowDown' : 'ArrowRight';
      const step = (event.shiftKey ? 20 : 10) * direction(event.currentTarget);
      let next: number;
      switch (event.key) {
        case lower: next = size - step; break;
        case higher: next = size + step; break;
        case 'Home': next = min; break;
        case 'End': next = max; break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      change(next);
      commit();
    }} />;
}

function readPreferred(key: string | undefined, fallback: number) {
  if (!key) return fallback;
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null && stored.trim() && Number.isFinite(Number(stored))) return Number(stored);
  } catch { /* Layout remains usable without storage. */ }
  return fallback;
}

export type SplitViewProps = Omit<ComponentProps<'div'>, 'ref'> & {
  primary: ReactNode;
  label: string;
  preset?: LayoutPreset;
  orientation?: SplitOrientation;
  primaryPlacement?: SplitPlacement;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  secondaryMinSize?: number;
  collapseBelow?: number;
  collapsed?: boolean;
  size?: number;
  onSizeChange?: (size: number) => void;
  storageKey?: string;
};

export function SplitView({
  primary, children, label, orientation = 'horizontal', primaryPlacement = 'start',
  defaultSize = 240, minSize = 120, maxSize = 640, secondaryMinSize = 160, collapseBelow,
  collapsed = false, size: controlled, onSizeChange, storageKey, preset, className, ...props
}: SplitViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const [{ available, handleSize }, setBounds] = useState<{
    available: number | null;
    handleSize: number;
  }>({ available: null, handleSize: defaultHandleSize });
  const [preferred, setPreferred] = useState(() => readPreferred(storageKey, defaultSize));
  const latest = useRef(controlled ?? preferred);
  const beforeDrag = useRef<number | null>(null);
  latest.current = controlled ?? preferred;
  const vertical = orientation === 'vertical';

  const hidden = collapsed || (collapseBelow !== undefined && available !== null && available < collapseBelow);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const handle = handleRef.current;
    const measure = () => {
      const style = getComputedStyle(element);
      const padding = vertical
        ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        : parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const available = Math.max(0, (vertical ? element.clientHeight : element.clientWidth) - padding);
      const handleStyle = handle ? getComputedStyle(handle) : undefined;
      const size = handleStyle ? parseFloat(vertical ? handleStyle.height : handleStyle.width) : defaultHandleSize;
      const handleSize = Number.isFinite(size) ? size : defaultHandleSize;
      setBounds(previous => previous.available === available && previous.handleSize === handleSize
        ? previous : { available, handleSize });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (handle) observer.observe(handle);
    measure();
    return () => observer.disconnect();
  }, [vertical, hidden]);

  const fit = (preference: number) => fitSplitSize({
    available, preferred: preference, min: minSize, max: maxSize, remaining: secondaryMinSize, handleSize,
  });
  const { size, min, max } = fit(latest.current);

  const update = (value: number) => {
    if (value === latest.current) return;
    latest.current = value;
    if (controlled === undefined) setPreferred(value);
    onSizeChange?.(value);
  };

  const persist = () => {
    beforeDrag.current = null;
    if (!storageKey || controlled !== undefined) return;
    try { localStorage.setItem(storageKey, String(latest.current)); } catch { /* Optional persistence. */ }
  };

  const primaryPanel = <div key="primary" id={id} className="p-split-primary" hidden={hidden}
    style={{ flexBasis: size }}>{primary}</div>;
  const handle = hidden ? null : <ResizeHandle key="handle" elementRef={handleRef} label={label} orientation={orientation}
    placement={primaryPlacement} primaryId={id} size={size} min={min} max={max}
    change={value => {
      beforeDrag.current ??= latest.current;
      update(fit(value).size);
    }} commit={persist}
    cancel={() => {
      if (beforeDrag.current !== null) update(beforeDrag.current);
      beforeDrag.current = null;
    }}
    reset={() => {
      update(Math.round(Math.max(minSize, Math.min(maxSize, defaultSize))));
      persist();
    }} />;
  const secondaryPanel = <div key="secondary" className="p-split-secondary">{children}</div>;

  return <div {...props} ref={root} className={classes('p-split-view', className)}
    data-orientation={orientation} data-layout-preset={preset}>
    {primaryPlacement === 'start' ? [primaryPanel, handle, secondaryPanel] : [secondaryPanel, handle, primaryPanel]}
  </div>;
}
