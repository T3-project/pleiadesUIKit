import {
  useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type Key, type KeyboardEvent, type ReactNode,
} from 'react';
import { SearchField } from './controls.js';
import { Dialog } from './overlays.js';
import { classes, ScrollArea } from './primitives.js';

export type TabItem = { id: string; label: ReactNode; content: ReactNode; disabled?: boolean };

export function Tabs({ items, label, value, defaultValue, onValueChange, className, ...props }: ComponentProps<'div'> & {
  items: readonly TabItem[];
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}) {
  const base = useId();
  const [active, setActive] = useState(defaultValue);
  const enabled = items.filter(item => !item.disabled);
  const selected = enabled.find(item => item.id === (value ?? active)) ?? enabled[0];

  const select = (id: string) => {
    if (id === selected?.id) return;
    if (value === undefined) setActive(id);
    onValueChange?.(id);
  };

  function keydown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey || !enabled.length) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
    const index = buttons.indexOf(event.currentTarget.ownerDocument.activeElement as HTMLButtonElement);
    const adjust = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = (index - adjust + enabled.length) % enabled.length; break;
      case 'ArrowRight': next = (index + adjust + enabled.length) % enabled.length; break;
      case 'Home': next = 0; break;
      case 'End': next = enabled.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(enabled[next].id);
    buttons[next]?.focus();
  }

  return <div {...props} className={classes('p-tabs', className)}>
    <div className="p-tab-list" role="tablist" aria-label={label} onKeyDown={keydown}>
      {items.map(item => <button key={item.id} className="p-tab" type="button" role="tab"
        disabled={item.disabled} id={`${base}-tab-${item.id}`} aria-controls={`${base}-panel-${item.id}`}
        aria-selected={selected === item} tabIndex={selected === item ? 0 : -1}
        onClick={() => select(item.id)}>{item.label}</button>)}
    </div>
    {items.map(item => <div key={item.id} id={`${base}-panel-${item.id}`} className="p-tab-panel"
      role="tabpanel" aria-labelledby={`${base}-tab-${item.id}`} tabIndex={0} hidden={selected !== item}>
      {item.content}
    </div>)}
  </div>;
}

export type BreadcrumbItem = { id: string; label: ReactNode; href?: string };

export function Breadcrumb({ items, label = 'Breadcrumb', className, ...props }: ComponentProps<'nav'> & {
  items: readonly BreadcrumbItem[];
  label?: string;
}) {
  return <nav {...props} aria-label={label} className={classes('p-breadcrumb', className)}>
    <ol>{items.map((item, index) => <li key={item.id}>
      {index > 0 && <span aria-hidden="true">/</span>}
      {index === items.length - 1 ? <span aria-current="page">{item.label}</span>
        : item.href ? <a href={item.href}>{item.label}</a> : item.label}
    </li>)}</ol>
  </nav>;
}

export function List({ className, ...props }: ComponentProps<'ul'>) {
  return <ul {...props} className={classes('p-list', className)} />;
}

export function ListItem({ className, ...props }: ComponentProps<'li'>) {
  return <li {...props} className={classes('p-list-item', className)} />;
}

export function virtualRange({
  top, height, count, rowHeight, overscan,
}: {
  top: number;
  height: number;
  count: number;
  rowHeight: number;
  overscan: number;
}) {
  const clampedTop = Math.min(Math.max(0, top), Math.max(0, count * rowHeight - height));
  return {
    start: Math.max(0, Math.floor(clampedTop / rowHeight) - overscan),
    end: Math.min(count, Math.ceil((clampedTop + height) / rowHeight) + overscan),
  };
}

export function VirtualizedList<Item>({
  items, rowHeight, renderItem, itemKey, overscan = 4, className, onScroll, ...props
}: Omit<ComponentProps<typeof ScrollArea>, 'children' | 'ref'> & {
  items: readonly Item[];
  rowHeight: number;
  overscan?: number;
  itemKey?: (item: Item, index: number) => Key;
  renderItem: (item: Item, index: number) => ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const row = Number.isFinite(rowHeight) ? Math.max(1, rowHeight) : 1;
  const previousRow = useRef(row);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && previousRow.current !== row) {
      element.scrollTop = top * row / previousRow.current;
      setTop(element.scrollTop);
    }
    previousRow.current = row;
  }, [row, top]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => setHeight(element.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  const { start, end } = virtualRange({ top, height, count: items.length, rowHeight: row, overscan: Math.max(0, Math.floor(overscan)) });
  const renderRow = (index: number) => <li key={itemKey?.(items[index], index) ?? index}
    aria-posinset={index + 1} aria-setsize={items.length}
    className="p-virtual-row" style={{ top: index * row, height: row }}
    onFocus={() => setFocusedIndex(index)} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocusedIndex(null);
    }}>{renderItem(items[index], index)}</li>;

  const rendered = Array.from({ length: end - start }, (_, offset) => start + offset);
  if (focusedIndex !== null && focusedIndex < items.length) {
    if (focusedIndex < start) rendered.unshift(focusedIndex);
    if (focusedIndex >= end) rendered.push(focusedIndex);
  }

  return <ScrollArea {...props} ref={scroller} className={classes('p-virtual-list', className)}
    onScroll={event => { setTop(event.currentTarget.scrollTop); onScroll?.(event); }}>
    <ul className="p-list p-virtual-spacer" role="list" style={{ height: items.length * row }}>
      {rendered.map(renderRow)}
    </ul>
  </ScrollArea>;
}

export function EmptyState({ heading, description, children, className, ...props }: ComponentProps<'div'> & {
  heading: ReactNode;
  description?: ReactNode;
}) {
  return <div {...props} className={classes('p-empty-state', className)}>
    <strong>{heading}</strong>
    {description !== undefined && <p>{description}</p>}
    {children}
  </div>;
}

export type TreeItem = { id: string; label: ReactNode; children?: readonly TreeItem[] };

function flattenTree(items: readonly TreeItem[], expanded: readonly string[], parent?: string): {
  item: TreeItem; parent?: string;
}[] {
  return items.flatMap(item => [
    { item, parent },
    ...(item.children?.length && expanded.includes(item.id) ? flattenTree(item.children, expanded, item.id) : []),
  ]);
}

export function TreeView({
  items, label, expanded, defaultExpanded = [], onExpandedChange,
  selected, defaultSelected, onSelectedChange, className, ...props
}: ComponentProps<'ul'> & {
  items: readonly TreeItem[];
  label: string;
  expanded?: readonly string[];
  defaultExpanded?: readonly string[];
  onExpandedChange?: (expanded: readonly string[]) => void;
  selected?: string;
  defaultSelected?: string;
  onSelectedChange?: (id: string) => void;
}) {
  const id = useId();
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const [localSelected, setLocalSelected] = useState(defaultSelected);
  const [tabStop, setTabStop] = useState<string>();
  const refs = useRef(new Map<string, HTMLLIElement>());
  const open = expanded ?? localExpanded;
  const current = selected ?? localSelected;
  const visible = flattenTree(items, open);
  const focusable = visible.find(({ item }) => item.id === tabStop || (!tabStop && item.id === current))?.item.id
    ?? visible[0]?.item.id;

  const expand = (id: string, next: boolean) => {
    const result = next ? [...open, id] : open.filter(item => item !== id);
    if (expanded === undefined) setLocalExpanded(result);
    onExpandedChange?.(result);
  };
  const select = (id: string) => {
    if (selected === undefined) setLocalSelected(id);
    onSelectedChange?.(id);
  };

  function keydown(event: KeyboardEvent<HTMLLIElement>, item: TreeItem) {
    if (event.target !== event.currentTarget || event.nativeEvent.isComposing || event.keyCode === 229
      || event.altKey || event.ctrlKey || event.metaKey) return;
    const index = visible.findIndex(node => node.item === item);
    const branch = !!item.children?.length;
    const opened = open.includes(item.id);
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const expandKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    const collapseKey = rtl ? 'ArrowRight' : 'ArrowLeft';
    let target: string | undefined;
    switch (event.key) {
      case 'ArrowDown': target = visible[index + 1]?.item.id; break;
      case 'ArrowUp': target = visible[index - 1]?.item.id; break;
      case 'Home': target = visible[0]?.item.id; break;
      case 'End': target = visible.at(-1)?.item.id; break;
      case expandKey:
        if (branch && !opened) expand(item.id, true);
        else if (opened) target = item.children?.[0]?.id;
        break;
      case collapseKey:
        if (opened) expand(item.id, false);
        else target = visible[index]?.parent;
        break;
      case 'Enter':
      case ' ': select(item.id); break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (target !== undefined) refs.current.get(target)?.focus();
  }

  const tree = (nodes: readonly TreeItem[]): ReactNode => nodes.map(item => {
    const branch = !!item.children?.length;
    const opened = branch && open.includes(item.id);
    const labelId = `${id}-${encodeURIComponent(item.id)}`;
    return <li key={item.id} role="treeitem" tabIndex={focusable === item.id ? 0 : -1}
      aria-labelledby={labelId}
      aria-expanded={branch ? opened : undefined} aria-selected={current === item.id} className="p-tree-item"
      onKeyDown={event => keydown(event, item)} onFocus={event => {
        if (event.target === event.currentTarget) setTabStop(item.id);
      }}
      ref={node => {
        if (node) refs.current.set(item.id, node);
        return () => { refs.current.delete(item.id); };
      }}>
      <span className="p-tree-label" onClick={() => {
        refs.current.get(item.id)?.focus();
        select(item.id);
      }}>
        <span className="p-tree-marker" aria-hidden="true" onClick={event => {
          if (!branch) return;
          event.stopPropagation();
          refs.current.get(item.id)?.focus();
          expand(item.id, !opened);
        }}>{branch ? opened ? '▾' : '▸' : ''}</span>
        <span id={labelId}>{item.label}</span>
      </span>
      {opened && <ul role="group">{tree(item.children ?? [])}</ul>}
    </li>;
  });
  return <ul {...props} role="tree" aria-label={label} className={classes('p-tree', className)}>{tree(items)}</ul>;
}

export type CommandItem = { id: string; label: string; keywords?: string; onSelect: () => void };

export function CommandPalette({ commands, open, onOpenChange, title = 'Command palette', searchLabel = 'Search commands',
  emptyLabel = 'No matching commands',
}: {
  commands: readonly CommandItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  searchLabel?: string;
  emptyLabel?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const prepared = query.trim().toLocaleLowerCase();
  const visible = commands.filter(command => `${command.label} ${command.keywords ?? ''}`.toLocaleLowerCase().includes(prepared));
  const active = visible[Math.min(highlight, visible.length - 1)];
  const activeId = active && `${id}-${active.id}`;

  function dismiss() {
    setQuery('');
    setHighlight(0);
    onOpenChange(false);
  }

  function run(command: CommandItem) {
    dismiss();
    command.onSelect();
  }

  useLayoutEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeId]);

  return <Dialog open={open} onOpenChange={dismiss} title={title} className="p-command-dialog">
    <SearchField label={searchLabel} role="combobox" aria-autocomplete="list" aria-controls={id}
      aria-activedescendant={activeId} aria-expanded={open} autoFocus value={query}
      onChange={event => {
        setQuery(event.currentTarget.value);
        setHighlight(0);
      }}
      onKeyDown={event => {
        if (!visible.length || event.nativeEvent.isComposing || event.keyCode === 229) return;
        const index = Math.min(highlight, visible.length - 1);
        switch (event.key) {
          case 'ArrowDown': setHighlight((index + 1) % visible.length); break;
          case 'ArrowUp': setHighlight((index - 1 + visible.length) % visible.length); break;
          case 'Enter': if (active) run(active); break;
          default: return;
        }
        event.preventDefault();
      }} />
    <ul id={id} role="listbox" aria-label={title} className="p-list p-command-results">
      {visible.map((command, index) => (
        <li key={command.id} id={`${id}-${command.id}`} role="option" aria-selected={command === active}
          className="p-menu-item" onPointerMove={() => setHighlight(index)}
          onMouseDown={event => event.preventDefault()} onClick={() => run(command)}>{command.label}</li>
      ))}
    </ul>
    {!visible.length && <span role="status">{emptyLabel}</span>}
  </Dialog>;
}
