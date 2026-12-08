import { useLayoutEffect, useRef, useState } from 'react';
import { Braces, FileText, Inbox, Mail, Network, Plus, RotateCcw } from 'lucide-react';
import { Button, SplitView, SidebarItem, TextArea } from '@pleiades/ui';
import { useTheme } from '@pleiades/theme';

const notes = [
  { title: 'Daily notes', body: 'Outline the next iteration.\n\nReview window state and panel behavior at 125% scale.' },
  { title: 'Design decisions', body: 'Keep a narrow navigation surface and give the editor the remaining width.' },
  { title: 'Keyboard review', body: 'Check the order of the header, panel separator and editor.' },
];
const files = [
  { title: 'main.ts', body: 'export function greet(name: string) {\n  return `Hello, ${name}`;\n}' },
  { title: 'config.json', body: '{\n  "schemaVersion": 1,\n  "appearance": { "mode": "system" }\n}' },
];
const messages = [
  { title: 'Design review', body: 'Please review the keyboard navigation and window control placement before the next demo.' },
  { title: 'Build complete', body: 'The Gallery build has finished. The next step is to open it on the target platform.' },
];
const title = { notes: 'Notes', ide: 'IDE', canvas: 'Canvas', mail: 'Mail' };
const description = {
  notes: 'Two columns with a persistent note list width.',
  ide: 'Navigation and source editor with a collapsible output panel.',
  canvas: 'A custom rendering surface inside the same window system.',
  mail: 'Mailbox, thread list and reading pane with independent widths.',
};

export function LayoutDemo({ mode }: { mode: keyof typeof title }) {
  return <>
    <div className="page-heading"><h1>{title[mode]}</h1><p>{description[mode]}</p></div>
    <div className="layout-demo">
      {mode === 'canvas' ? <CanvasDemo /> : <TextLayout mode={mode} />}
    </div>
  </>;
}

function TextLayout({ mode }: { mode: 'notes' | 'ide' | 'mail' }) {
  const initial = mode === 'notes' ? notes : mode === 'ide' ? files : messages;
  const [documents, setDocuments] = useState(initial);
  const [index, setIndex] = useState(0);
  const [output, setOutput] = useState(true);
  const [mailbox, setMailbox] = useState<'Inbox' | 'Archive'>('Inbox');
  const current = documents[index];
  const Icon = mode === 'notes' ? FileText : mode === 'ide' ? Braces : Mail;
  const list = <div className="layout-sidebar">
    <h2>{mode === 'notes' ? 'Notebook' : mode === 'ide' ? 'Explorer' : mailbox}</h2>
    {mailbox !== 'Archive' ? documents.map((item, position) => <SidebarItem key={item.title} icon={<Icon size={14} />}
      selected={position === index} onClick={() => setIndex(position)}>{item.title}</SidebarItem>) : <p>No archived messages</p>}
  </div>;

  const editor = <div className="layout-editor">
    <div className="section-heading"><h2>{current.title}</h2>
      {mode === 'ide' && <Button variant="ghost" onClick={() => setOutput(value => !value)} aria-pressed={output}>Output</Button>}
    </div>
    {mode === 'mail' ? <p>{current.body}</p> : <TextArea aria-label="Document text" value={current.body}
      onChange={event => {
        const body = event.target.value;
        setDocuments(items => items.map((item, position) => position === index ? { ...item, body } : item));
      }} />}
  </div>;
  const content = mode === 'ide'
    ? <SplitView orientation="vertical" primaryPlacement="end" primary={<div className="layout-output"><code>Workspace ready · {current.title}</code></div>}
      label="Output height" defaultSize={96} minSize={56} maxSize={160} collapsed={!output} storageKey="pleiades.gallery.ide-output">{editor}</SplitView>
    : mode === 'mail' && mailbox === 'Archive' ? <div className="layout-editor"><h2>Archive</h2><p>Choose Inbox to view sample messages.</p></div> : editor;
  const workspace = <SplitView primary={list} label="Document list width" defaultSize={mode === 'mail' ? 135 : 164}
    minSize={96} maxSize={250} secondaryMinSize={150} storageKey={`pleiades.gallery.${mode}-list`}>{content}</SplitView>;

  if (mode !== 'mail') return workspace;
  return <SplitView primary={<div className="layout-sidebar">
    <h2>Mailbox</h2>
    <SidebarItem icon={<Inbox size={14} />} selected={mailbox === 'Inbox'} onClick={() => setMailbox('Inbox')}>Inbox</SidebarItem>
    <SidebarItem selected={mailbox === 'Archive'} onClick={() => setMailbox('Archive')}>Archive</SidebarItem>
  </div>} label="Mailbox width" defaultSize={112} minSize={84} maxSize={175} secondaryMinSize={230}
    collapseBelow={350} storageKey="pleiades.gallery.mailbox">{workspace}</SplitView>;
}

type Point = { x: number; y: number };
const nodes: Point[] = [{ x: .2, y: .53 }, { x: .45, y: .3 }, { x: .68, y: .6 }, { x: .82, y: .32 }];

function CanvasDemo() {
  const [points, setPoints] = useState(nodes);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  useLayoutEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = element;
      const scale = devicePixelRatio * (Number(getComputedStyle(document.documentElement).getPropertyValue('--p-css-zoom')) || 1);
      element.width = Math.round(width * scale);
      element.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      const palette = getComputedStyle(element);
      context.fillStyle = palette.getPropertyValue('--p-control-border');
      for (let x = 12; x < width; x += 16) {
        for (let y = 12; y < height; y += 16) context.fillRect(x, y, 1, 1);
      }
      context.strokeStyle = palette.getPropertyValue('--p-control-border');
      context.lineWidth = 2;
      context.beginPath();
      points.forEach(({ x, y }, index) => {
        if (index === 0) context.moveTo(x * width, y * height);
        else context.lineTo(x * width, y * height);
      });
      context.stroke();
      points.forEach(({ x, y }, index) => {
        context.beginPath();
        context.roundRect(x * width - 17, y * height - 13, 34, 26, 5);
        context.fillStyle = palette.getPropertyValue('--p-accent-ui');
        context.fill();
        context.fillStyle = palette.getPropertyValue('--p-on-accent');
        context.font = '12px system-ui';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(index + 1), x * width, y * height);
      });
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    window.addEventListener('resize', draw);
    draw();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [points, theme]);

  const addNode = () => setPoints(current => {
    const index = current.length - nodes.length;
    return [...current, { x: .16 + (index % 6) * .13, y: .72 + (Math.floor(index / 6) % 2) * .13 }];
  });
  return <div className="canvas-demo">
    <div className="canvas-tools"><Network size={16} aria-hidden />
      <Button variant="ghost" onClick={addNode} disabled={points.length >= 16}><Plus size={14} /> Add node</Button>
      <Button variant="ghost" onClick={() => setPoints(nodes)}><RotateCcw size={14} /> Reset</Button>
      <span aria-live="polite">{points.length} nodes</span>
    </div>
    <canvas ref={canvas} aria-label={`Sequential graph of ${points.length} nodes`} role="img" />
  </div>;
}
