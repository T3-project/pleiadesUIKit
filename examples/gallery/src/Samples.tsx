import { useEffect, useRef, useState } from 'react';
import { Check, FileText, RotateCw } from 'lucide-react';
import { useTheme } from '@pleiades/theme';
import { SmoothCaret } from '@pleiades/editor';
import { useBeforeClose } from '@pleiades/desktop';
import {
  Badge, Button, Checkbox, Dialog, DropdownMenu, Input, Popover, ProgressBar, SearchField, Select, Spinner,
  Switch, ToggleButton, VirtualizedList,
} from '@pleiades/ui';

export function ComponentSamples() {
  const [dialog, setDialog] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [action, setAction] = useState('');
  const [progress, setProgress] = useState(64);

  return <div className="sample-list static-indicator-samples">
    <section className="sample-section">
      <h2>Buttons</h2>
      <div className="sample-row">
        <Button variant="primary" onClick={() => setAction('Changes applied')}><Check size={15} /> Apply changes</Button>
        <Button onClick={() => setAction('Preview opened')}>Preview</Button>
        <Button variant="danger" onClick={() => setDialog(true)}>Delete</Button>
      </div>
      <div className="sample-row">
        <ToggleButton pressed={pressed} onClick={() => setPressed(value => !value)}>Pinned</ToggleButton>
        <Button loading>Syncing</Button><Button disabled>Unavailable</Button>
      </div>
    </section>
    <section className="sample-section">
      <h2>Form controls</h2>
      <div className="form-samples">
        <label>Workspace name<Input placeholder="Untitled workspace" /></label>
        <label>Search<SearchField label="Find a command" placeholder="Find a command" /></label>
        <label>Export format <Select defaultValue="markdown"><option value="markdown">Markdown</option><option value="json">JSON</option></Select></label>
      </div>
      <div className="sample-row"><Switch defaultChecked>Autosave</Switch><Checkbox>Show hidden files</Checkbox></div>
    </section>
    <section className="sample-section">
      <h2>Overlays</h2>
      <div className="sample-row">
        <Button onClick={() => setDialog(true)}>Open dialog</Button>
        <DropdownMenu label="Actions" items={[
          { id: 'status', label: 'Show sample status', onSelect: () => setAction('Sample is ready') },
          { id: 'progress', label: 'Reset progress', onSelect: () => { setProgress(0); setAction('Progress reset'); } },
        ]} />
        <Popover label="Options"><Checkbox defaultChecked>Include annotations</Checkbox></Popover>
      </div>
      {action && <p className="action-feedback" role="status">{action}</p>}
    </section>
    <section className="sample-section">
      <h2>Progress and status</h2>
      <div className="progress-sample"><ProgressBar value={progress} max={100} label="Sample sync progress" /><output>{progress}%</output>
        <Button aria-label="Advance progress" variant="ghost" onClick={() => setProgress(value => value === 100 ? 0 : Math.min(100, value + 12))}><RotateCw size={15} /></Button>
      </div>
      <div className="sample-row"><Badge>Ready</Badge><Spinner label="Loading" /></div>
    </section>
    <section className="sample-section">
      <h2>Application shortcuts</h2>
      <dl className="shortcut-list">
        <dt>Zoom in</dt><dd><kbd>Ctrl</kbd> <kbd>+</kbd></dd>
        <dt>Zoom out</dt><dd><kbd>Ctrl</kbd> <kbd>−</kbd></dd>
        <dt>Reset zoom</dt><dd><kbd>Ctrl</kbd> <kbd>0</kbd></dd>
      </dl>
    </section>
    <Dialog open={dialog} onOpenChange={setDialog} title="Review sample">
      <p>Confirm the action to inspect focus restoration.</p>
      <div className="dialog-actions">
        <Button onClick={() => setDialog(false)}>Cancel</Button>
        <Button variant="primary" onClick={() => { setDialog(false); setAction('Sample confirmed'); }}>Confirm</Button>
      </div>
    </Dialog>
  </div>;
}

export function EditorSample() {
  const { theme } = useTheme();
  const editableRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const [phase, setPhase] = useState('Ready');

  useBeforeClose(() => !composing.current);

  return <section className="sample-list text-sample">
    <div className="section-heading"><h2>Composition area</h2><Badge>{phase}</Badge></div>
    <div className="editor-scroll" ref={scrollRef}>
      <div role="textbox" aria-label="Composition area" aria-multiline contentEditable suppressContentEditableWarning
        ref={editableRef} className="demo-editor p-editor-typography" spellCheck={false}
        onCompositionStart={() => { composing.current = true; setPhase('Composing'); }}
        onCompositionEnd={() => { composing.current = false; setPhase('Committed'); }}>
        Pleiades — Tiếng Việt
      </div>
      <SmoothCaret editableRef={editableRef} scrollRef={scrollRef} enabled={theme.motion.smoothCaret} />
    </div>
  </section>;
}

const records = Array.from({ length: 50_000 }, (_, index) => ({ id: index + 1, name: `Workspace record ${(index + 1).toString().padStart(5, '0')}` }));

export function RecordSample() {
  const { theme: { typography: { ui } } } = useTheme();
  const [query, setQuery] = useState('');
  const visible = query ? records.filter(record => record.name.toLowerCase().includes(query.toLowerCase())) : records;
  return <section className="records-sample">
    <div className="section-heading record-actions">
      <SearchField value={query} onChange={event => setQuery(event.target.value)} label="Filter records" placeholder="Filter records" />
      <Badge>{visible.length.toLocaleString()} rows</Badge>
    </div>
    <VirtualizedList items={visible} rowHeight={Math.max(32, Math.ceil(ui.fontSize * ui.lineHeight + 8))} className="record-list" aria-label="Workspace records"
      renderItem={record => <div className="record"><FileText size={14} aria-hidden /><span>{record.name}</span><code>{record.id}</code></div>} />
    {!visible.length && <p className="empty-pane" role="status">No matching records</p>}
  </section>;
}

export function PerformanceSample() {
  const [result, setResult] = useState('Run a frame sample.');
  const stop = useRef(0);
  useEffect(() => () => cancelAnimationFrame(stop.current), []);
  const sample = () => {
    cancelAnimationFrame(stop.current);
    const intervals: number[] = [];
    let last = 0;
    setResult('Sampling 60 frame intervals…');
    const frame = (now: number) => {
      if (last) intervals.push(now - last);
      last = now;
      if (intervals.length < 60) { stop.current = requestAnimationFrame(frame); return; }
      const sorted = intervals.slice().sort((a, b) => a - b);
      setResult(`Median ${sorted[29].toFixed(2)} ms · P95 ${sorted[56].toFixed(2)} ms`);
    };
    stop.current = requestAnimationFrame(frame);
  };
  return <section className="sample-list">
    <h2>Rendering</h2>
    <div className="sample-row"><Button variant="primary" onClick={sample}>Sample frames</Button><output role="status">{result}</output></div>
    <dl className="diagnostics">
      <dt>Device pixel ratio</dt><dd>{devicePixelRatio.toFixed(2)}</dd>
      <dt>Viewport</dt><dd>{innerWidth} × {innerHeight} CSS px</dd>
    </dl>
  </section>;
}


export function TypographySample() {
  return <div className="sample-list typography-preview">
    <section className="sample-section">
      <h2>Interface</h2>
      <p>Tiếng Việt · Trường ĐH ở Huế giữ gìn ký ức qua những trang viết.</p>
      <p>English · The quick brown fox jumps over the lazy dog.</p>
      <p>0123456789 · € ₫ ± × → ≠ ∑</p>
      <p><span>Regular</span> · <strong>Bold</strong> · <em>Italic</em></p>
    </section>
    <section className="sample-section">
      <h2>Editor</h2>
      <p className="p-editor-typography">Buổi sáng, phố thức dậy cùng tiếng rao và mùi cà phê.</p>
    </section>
    <section className="sample-section">
      <h2>Code</h2>
      <pre className="p-code-typography">{`const ready = (value: number) => value >= 10 && value !== 42;
const greeting = 'Chào thế giới!';`}</pre>
    </section>
  </div>;
}
