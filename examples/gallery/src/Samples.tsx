import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Check, Command, RotateCw, Settings2 } from 'lucide-react';
import { useTheme } from '@pleiades/theme';
import { SmoothCaret } from '@pleiades/editor';
import { useBeforeClose } from '@pleiades/desktop';
import {
  Badge, Button, Dialog, DropdownMenu, Input, Popover, ProgressBar, SearchField, Select, Spinner,
  Switch, ToggleButton, VirtualizedList,
} from '@pleiades/ui';

export function ComponentSamples() {
  const [dialog, setDialog] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [action, setAction] = useState('');
  const [progress, setProgress] = useState(64);

  return <>
    <div className="page-heading"><h1>Components</h1><p>Controls, menus and layout primitives for desktop applications.</p></div>
    <section className="showcase">
      <div className="section-heading"><h2>Buttons</h2><code>Button · ToggleButton</code></div>
      <div className="sample-row">
        <Button variant="primary" onClick={() => setAction('Changes applied')}><Check size={15} /> Apply changes</Button>
        <Button variant="secondary" onClick={() => setAction('Preview opened')}>Preview</Button>
        <Button variant="ghost" onClick={() => setAction('')}>Clear status</Button>
        <Button variant="danger" onClick={() => setDialog(true)}>Delete</Button>
      </div>
      <div className="sample-row">
        <ToggleButton pressed={pressed} onClick={() => setPressed(value => !value)}>Pinned</ToggleButton>
        <Button loading>Syncing</Button><Button disabled>Unavailable</Button>
      </div>
    </section>
    <section className="showcase">
      <div className="section-heading"><h2>Form controls</h2><code>Input · Select · Switch</code></div>
      <div className="form-samples">
        <label>Workspace name<Input placeholder="Untitled workspace" /></label>
        <label>Search<SearchField label="Find a command" placeholder="Find a command" /></label>
        <label>Export format <Select defaultValue="markdown"><option value="markdown">Markdown</option><option value="json">JSON</option></Select></label>
        <Switch className="switch-sample" defaultChecked>Autosave</Switch>
      </div>
    </section>
    <section className="showcase">
      <div className="section-heading"><h2>Overlays</h2><code>Dialog · Menu · Popover</code></div>
      <div className="sample-row">
        <Button onClick={() => setDialog(true)}>Open dialog</Button>
        <DropdownMenu label="Actions" items={[
          { id: 'status', label: 'Show sample status', onSelect: () => setAction('Sample is ready') },
          { id: 'progress', label: 'Reset progress', onSelect: () => { setProgress(0); setAction('Progress reset'); } },
        ]} />
        <Popover label="Options"><div className="popover-sample"><Settings2 size={16} /> <label><input type="checkbox" defaultChecked /> Include annotations</label></div></Popover>
      </div>
      {action && <p className="action-feedback" role="status">{action}</p>}
    </section>
    <section className="showcase">
      <div className="section-heading"><h2>Progress & status</h2><code>ProgressBar · Badge</code></div>
      <div className="progress-sample"><ProgressBar value={progress} max={100} label="Sample sync progress" /><output>{progress}%</output>
        <Button aria-label="Advance progress" variant="ghost" onClick={() => setProgress(value => value === 100 ? 0 : Math.min(100, value + 12))}><RotateCw size={15} /></Button>
      </div>
      <div className="sample-row"><Badge>Ready</Badge><Spinner label="Loading" /></div>
    </section>
    <section className="showcase type-sample">
      <div className="section-heading"><h2>Typography</h2><code>Semantic text</code></div>
      <strong className="type-display">Design for working space.</strong>
      <span>Tools, editor and the document side by side.</span>
      <code><Command size={13} /> Ctrl + 0 · Reset application zoom</code>
    </section>
    <Dialog open={dialog} onOpenChange={setDialog} title="Review sample">
      <p>Confirm the action to inspect focus restoration.</p>
      <div className="dialog-actions">
        <Button onClick={() => setDialog(false)}>Cancel</Button>
        <Button variant="primary" onClick={() => { setDialog(false); setAction('Sample confirmed'); }}>Confirm</Button>
      </div>
    </Dialog>
  </>;
}

export function EditorSample() {
  const { theme } = useTheme();
  const editableRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const [phase, setPhase] = useState('Ready');

  useBeforeClose(() => !composing.current);

  return <>
    <div className="page-heading"><h1>Text & IME</h1><p>Type Vietnamese, move the caret or select a range to compare native and smooth caret behavior.</p></div>
    <section className="showcase">
      <div className="section-heading"><h2>Composition area</h2><Badge>{phase}</Badge></div>
      <div className="editor-scroll" ref={scrollRef}>
        <div role="textbox" aria-label="Composition area" aria-multiline contentEditable suppressContentEditableWarning
          ref={editableRef} className="demo-editor" spellCheck={false}
          onCompositionStart={() => { composing.current = true; setPhase('Composing'); }}
          onCompositionEnd={() => { composing.current = false; setPhase('Committed'); }}>
          Pleiades — Tiếng Việt
        </div>
        <SmoothCaret editableRef={editableRef} scrollRef={scrollRef} enabled={theme.motion.smoothCaret} />
      </div>
    </section>
  </>;
}

const records = Array.from({ length: 50_000 }, (_, index) => ({ id: index + 1, name: `Workspace record ${(index + 1).toString().padStart(5, '0')}` }));

export function RecordSample() {
  const [query, setQuery] = useState('');
  const visible = query ? records.filter(record => record.name.toLowerCase().includes(query.toLowerCase())) : records;
  return <>
    <div className="page-heading"><h1>Virtualized list</h1><p>Scroll through 50,000 fixed-height records.</p></div>
    <section className="showcase">
      <div className="section-heading">
        <SearchField value={query} onChange={event => setQuery(event.target.value)} label="Filter records" placeholder="Filter records" />
        <Badge>{visible.length.toLocaleString()} rows</Badge>
      </div>
      <VirtualizedList items={visible} rowHeight={32} style={{ height: 354 }} aria-label="Workspace records"
        renderItem={record => <div className="record"><ArrowDownToLine size={14} aria-hidden /><span>{record.name}</span><code>{record.id}</code></div>} />
      {!visible.length && <p role="status">No matching records</p>}
    </section>
  </>;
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
  return <>
    <div className="page-heading"><h1>Diagnostics</h1><p>Measure animation-frame interval in the current window.</p></div>
    <section className="showcase">
      <div className="sample-row"><Button variant="primary" onClick={sample}>Sample frames</Button><output role="status">{result}</output></div>
      <dl className="diagnostics"><dt>Device pixel ratio</dt><dd>{devicePixelRatio.toFixed(2)}</dd><dt>Viewport</dt><dd>{innerWidth} × {innerHeight} CSS px</dd></dl>
    </section>
  </>;
}
