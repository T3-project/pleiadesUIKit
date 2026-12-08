import { useLayoutEffect, useRef, useState } from 'react';
import {
  Archive, Braces, FileJson, FileText, Inbox, Mail, NotebookPen, Plus, RotateCcw,
} from 'lucide-react';
import {
  Button, IconButton, Panel, ScrollArea, SearchField, Sidebar, SidebarItem, SplitView, TextArea, Toolbar,
} from '@pleiades/ui';
import { useTheme } from '@pleiades/theme';

type Document = { title: string; body: string; summary: string };
const notes: Document[] = [
  { title: 'Modern layout review', summary: 'Panel spacing and hierarchy', body: [
    'Workspace review',
    '',
    'Keep navigation close to the document and leave the main pane free for writing. A soft border separates adjacent panels while the shared background runs underneath.',
    '',
    'Review checklist',
    '• Compare the light and dark palettes.',
    '• Resize the notebook at 125% application zoom.',
    '• Open Full Workspace Preview and check that the draft stays in place.',
    '',
    'The toolbar should follow the pane it belongs to. Keep window controls in the header so the same workspace can grow from one to three panels.',
  ].join('\n') },
  { title: 'Keyboard review', summary: 'Focus and navigation', body: 'Tab through the toolbar, move to the panel separator, and check the focus ring in light and dark.' },
  { title: 'Release notes', summary: 'Preview changes', body: 'Modern adds inset panels, shared geometry, and compact pane toolbars.' },
  { title: 'Meeting notes', summary: 'Thursday design review', body: 'Review the shell on a narrow window. Record any panel that clips its toolbar or body.' },
];
const files: Document[] = [
  { title: 'main.ts', summary: 'Workspace entry point', body: [
    "import { loadWorkspace } from './workspace';",
    '',
    'interface WorkspaceOptions {',
    "  preset: 'modern' | 'flush';",
    '  restorePanels: boolean;',
    '}',
    '',
    'const options: WorkspaceOptions = {',
    "  preset: 'modern',",
    '  restorePanels: true,',
    '};',
    '',
    'export async function start() {',
    '  const workspace = await loadWorkspace(options);',
    '  await workspace.restoreSession();',
    '  return workspace;',
    '}',
  ].join('\n') },
  { title: 'workspace.ts', summary: 'Session and pane state', body: [
    'export function loadWorkspace() {',
    '  return {',
    '    async restoreSession() {',
    '      // Restore each panel at its saved width.',
    '    },',
    '  };',
    '}',
  ].join('\n') },
  { title: 'config.json', summary: 'Appearance settings', body: '{\n  "schemaVersion": 1,\n  "appearance": { "mode": "system" }\n}' },
];
const messages = [
  { title: 'Design review', sender: 'Alex Rivera', time: '09:41', body: 'Please review the keyboard navigation and window control placement before the next demo.\n\nThe Preview action gives the reading pane the same space it would have in a standalone window. Check both the three-pane layout and the layout after collapsing the mailbox.' },
  { title: 'Build complete', sender: 'Build service', time: '08:27', body: 'The Gallery build has finished. Open it on the target platform and verify that the theme follows the system.' },
  { title: 'Workspace feedback', sender: 'Sam Park', time: 'Yesterday', body: 'The new pane spacing makes switching documents easier. I will check the compact density on a smaller window.' },
];

export function LayoutDemo({ mode }: { mode: 'notes' | 'ide' | 'canvas' | 'mail' }) {
  if (mode === 'canvas') return <CanvasDemo />;
  if (mode === 'mail') return <MailLayout />;
  return <TextLayout mode={mode} />;
}

function TextLayout({ mode }: { mode: 'notes' | 'ide' }) {
  const { theme } = useTheme();
  const [documents, setDocuments] = useState(mode === 'notes' ? notes : files);
  const [index, setIndex] = useState(0);
  const [query, setQuery] = useState('');
  const [output, setOutput] = useState(true);
  const current = documents[index];
  const editingCode = mode === 'ide';
  const addNote = () => {
    setQuery('');
    setIndex(documents.length);
    setDocuments(items => [...items, { title: `Untitled ${items.length + 1}`, summary: 'New note', body: '' }]);
  };
  const updateDocument = (body: string) => {
    setDocuments(items => items.map((item, position) => position === index ? { ...item, body } : item));
  };

  const list = <Panel tone="subtle" aria-label={editingCode ? 'Explorer' : 'Notebook'}
    header={<h2>{editingCode ? 'Explorer' : 'Notebook'}</h2>}
    toolbar={!editingCode && <IconButton label="New note" onClick={addNote}><Plus /></IconButton>}>
    {!editingCode && <div className="document-filter">
      <SearchField label="Filter notes" placeholder="Search notes" value={query} onChange={event => setQuery(event.target.value)} />
    </div>}
    <Sidebar aria-label={editingCode ? 'Source files' : 'Notes'}>
      {documents.map((item, position) => {
        if (query && !item.title.toLowerCase().includes(query.trim().toLowerCase())) return null;
        const Icon = editingCode ? item.title.endsWith('.json') ? FileJson : Braces : FileText;
        return <SidebarItem key={item.title} className={editingCode ? undefined : 'stacked-row'}
          icon={<Icon />} selected={position === index} onClick={() => setIndex(position)}>
          <span className="document-name">{item.title}</span>
          {!editingCode && <span className="row-detail">{item.summary}</span>}
        </SidebarItem>;
      })}
    </Sidebar>
  </Panel>;

  const editor = <Panel tone="raised" aria-label={editingCode ? 'Source editor' : 'Note editor'} header={<h2>{current.title}</h2>}
    toolbar={editingCode && <Button variant="ghost" aria-pressed={output} onClick={() => setOutput(value => !value)}>Output</Button>}
    bodyClassName={editingCode ? 'code-pane' : 'note-pane'}>
    {editingCode
      ? <SourceEditor key={current.title} value={current.body} onChange={updateDocument} />
      : <>
        <span className="note-path"><NotebookPen size={14} aria-hidden /> Notebook <span aria-hidden>›</span> {current.title}</span>
        <TextArea className="document-text p-editor-typography" aria-label="Document text" value={current.body} spellCheck
          placeholder="Write a note…" onChange={event => updateDocument(event.target.value)} />
      </>}
  </Panel>;

  const content = editingCode ? <SplitView orientation="vertical" primaryPlacement="end"
    primary={<Panel aria-label="Output" header={<h2>Output</h2>}>
      <ScrollArea className="output-text" smooth={theme.motion.smoothScrolling} durationMs={theme.motion.durationMs}>
        <code>Workspace ready · {current.title}<br />Type check complete. No errors.</code>
      </ScrollArea>
    </Panel>} label="Output height" defaultSize={96} minSize={56} maxSize={250} collapsed={!output}
    storageKey="pleiades.gallery.ide-output">{editor}</SplitView> : editor;

  return <SplitView primary={list} label="Document list width" defaultSize={editingCode ? 168 : 198}
    minSize={110} maxSize={296} secondaryMinSize={170} storageKey={`pleiades.gallery.${mode}-list`}>
    {content}
  </SplitView>;
}

function SourceEditor({ value, onChange }: { value: string; onChange: (body: string) => void }) {
  const lineNumbers = useRef<HTMLDivElement>(null);

  return <div className="source-editor p-code-typography">
    <div className="line-number-gutter" aria-hidden="true">
      <div ref={lineNumbers}>{value.split('\n').map((_, index) => <div key={index}>{index + 1}</div>)}</div>
    </div>
    <TextArea className="document-text p-code-typography" aria-label="Document text" value={value} wrap="off" spellCheck={false}
      onScroll={event => {
        if (lineNumbers.current) lineNumbers.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`;
      }} onChange={event => onChange(event.target.value)} />
  </div>;
}

function MailLayout() {
  const { theme } = useTheme();
  const [mailbox, setMailbox] = useState<'Inbox' | 'Archive'>('Inbox');
  const [index, setIndex] = useState(0);
  const current = messages[index];
  const mailboxes = <Panel tone="subtle" aria-label="Mailboxes" header={<h2>Mailbox</h2>}>
    <Sidebar aria-label="Mailboxes">
      <SidebarItem icon={<Inbox />} selected={mailbox === 'Inbox'} onClick={() => setMailbox('Inbox')}>Inbox</SidebarItem>
      <SidebarItem icon={<Archive />} selected={mailbox === 'Archive'} onClick={() => setMailbox('Archive')}>Archive</SidebarItem>
    </Sidebar>
  </Panel>;
  const threads = <Panel aria-label="Threads" header={<h2>{mailbox}</h2>}>
    {mailbox === 'Archive' ? <p className="empty-pane">No archived messages</p> :
      <Sidebar aria-label="Messages">
        {messages.map((message, position) => <SidebarItem key={message.title} className="stacked-row"
          icon={<Mail />} selected={position === index} onClick={() => setIndex(position)}>
          <span className="document-name">{message.title}</span><span className="row-detail">{message.sender}</span>
        </SidebarItem>)}
      </Sidebar>}
  </Panel>;

  return <SplitView primary={mailboxes} label="Mailbox width" defaultSize={136} minSize={96} maxSize={220}
    secondaryMinSize={290} collapseBelow={440} storageKey="pleiades.gallery.mailbox">
    <SplitView primary={threads} label="Document list width" defaultSize={214} minSize={100} maxSize={318}
      secondaryMinSize={142} storageKey="pleiades.gallery.mail-list">
      <Panel tone="raised" aria-label="Reading pane" header={<h2>{mailbox === 'Archive' ? 'Archive' : current.title}</h2>}>
        <ScrollArea className="mail-reading" smooth={theme.motion.smoothScrolling} durationMs={theme.motion.durationMs}>
          {mailbox === 'Archive' ? <p className="empty-pane">Choose Inbox to view sample messages.</p> :
            <>
              <div className="message-metadata"><span>{current.sender}</span><time>{current.time}</time></div>
              <p>{current.body}</p>
            </>}
        </ScrollArea>
      </Panel>
    </SplitView>
  </SplitView>;
}

type Node = { x: number; y: number; label: string };
const nodes: Node[] = [
  { x: .15, y: .54, label: 'Input' }, { x: .38, y: .34, label: 'Transform' },
  { x: .62, y: .60, label: 'Review' }, { x: .84, y: .39, label: 'Export' },
];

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
      if (!width || !height) return;
      const scale = devicePixelRatio * (Number(getComputedStyle(document.documentElement).getPropertyValue('--p-css-zoom')) || 1);
      element.width = Math.round(width * scale);
      element.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);

      const styles = getComputedStyle(element);
      const token = (name: string) => styles.getPropertyValue(`--p-${name}`).trim();
      const grid = Number.parseFloat(token('space-16'));
      const radius = Number.parseFloat(token('panel-radius'));
      const border = Number.parseFloat(token('border-width'));
      const fontSize = Number.parseFloat(token('font-secondary'));
      const nodeWidth = Math.min(width / 6, grid * 6);
      const nodeHeight = grid * 2;

      context.globalAlpha = .5;
      context.fillStyle = token('control-border');
      for (let x = grid; x < width; x += grid) {
        for (let y = grid; y < height; y += grid) context.fillRect(x, y, border, border);
      }
      context.globalAlpha = 1;
      context.strokeStyle = token('control-border');
      context.lineWidth = border;
      context.beginPath();
      points.forEach(({ x, y }, index) => {
        if (index === 0) context.moveTo(x * width, y * height);
        else context.lineTo(x * width, y * height);
      });
      context.stroke();

      context.font = `${fontSize}px ${token('font-family')}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      points.forEach(({ x, y, label }, index) => {
        const centerX = x * width;
        const centerY = y * height;
        const highlighted = index === 0;
        context.beginPath();
        context.roundRect(centerX - nodeWidth / 2, centerY - nodeHeight / 2, nodeWidth, nodeHeight, radius);
        context.fillStyle = token(highlighted ? 'accent-ui' : 'surface-raised');
        context.fill();
        if (!highlighted) context.stroke();
        context.fillStyle = token(highlighted ? 'on-accent' : 'text');
        context.fillText(label, centerX, centerY, Math.max(nodeWidth - grid / 2, 1));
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
    return [...current, { x: .13 + (index % 6) * .145, y: .76 + (Math.floor(index / 6) % 2) * .13, label: `Node ${index + 1}` }];
  });

  return <Panel aria-label="Workflow canvas" header={<h2>Workflow</h2>}
    toolbar={<Toolbar className="canvas-tools" aria-label="Canvas actions">
      <Button variant="ghost" onClick={addNode} disabled={points.length >= 16}><Plus size={14} /> Add node</Button>
      <IconButton label="Reset canvas" onClick={() => setPoints(nodes)}><RotateCcw /></IconButton>
    </Toolbar>}>
    <canvas className="workflow-canvas" ref={canvas} aria-label={`Sequential graph of ${points.length} nodes`} role="img" />
  </Panel>;
}
