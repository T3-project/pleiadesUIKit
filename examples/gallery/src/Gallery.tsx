import { useCallback, useState } from 'react';
import {
  AppWindow, Blocks, Braces, ChevronRight, CircleGauge, List, Mail, Maximize2, Minus, NotebookPen,
  PanelRight, Plus, TextCursorInput, Waypoints,
} from 'lucide-react';
import { ThemeProvider, useTheme } from '@pleiades/theme';
import type { ThemeOverrides } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import { HeaderBar, useAppZoom, WindowFrame } from '@pleiades/desktop';
import { Button, ScrollArea, SplitView } from '@pleiades/ui';
import { Appearance } from './Appearance.js';
import { ComponentSamples, EditorSample, PerformanceSample, RecordSample } from './Samples.js';
import { LayoutDemo } from './Layouts.js';

const source = tauriThemeSource();
const groups = [
  {
    name: 'Library',
    links: [
      { id: 'components', label: 'Components', icon: Blocks },
      { id: 'editor', label: 'Text & IME', icon: TextCursorInput },
      { id: 'records', label: 'Virtualized list', icon: List },
      { id: 'diagnostics', label: 'Diagnostics', icon: CircleGauge },
    ],
  },
  {
    name: 'Workspaces',
    links: [
      { id: 'notes', label: 'Notes', icon: NotebookPen },
      { id: 'ide', label: 'IDE', icon: Braces },
      { id: 'canvas', label: 'Canvas', icon: Waypoints },
      { id: 'mail', label: 'Mail', icon: Mail },
    ],
  },
] as const;
type Page = typeof groups[number]['links'][number]['id'];

export function Gallery() {
  const [overrides, setOverrides] = useState<ThemeOverrides>({});
  const update = useCallback((value: ThemeOverrides) => setOverrides(current => {
    if (!Object.keys(value).length) return {};
    return {
      appearance: { ...current.appearance, ...value.appearance },
      window: { ...current.window, ...value.window },
      motion: { ...current.motion, ...value.motion },
    };
  }), []);

  return <ThemeProvider source={source} overrides={overrides}><Workspace setOverrides={update} /></ThemeProvider>;
}

function Workspace({ setOverrides }: { setOverrides: (update: ThemeOverrides) => void }) {
  const [page, setPage] = useState<Page>('components');
  const [inspector, setInspector] = useState(() => !matchMedia('(max-width: 820px)').matches);
  const [error, setError] = useState('');
  const { theme } = useTheme();
  const zoom = useAppZoom({ storageKey: 'pleiades.gallery.zoom', onError: setError });
  const label = groups.flatMap(group => [...group.links]).find(link => link.id === page)!.label;
  const appearance = <Appearance setOverrides={setOverrides} />;

  return <WindowFrame onError={setError}>
    <div className="gallery-shell">
      <HeaderBar controlPlacement={theme.window.controlPlacement}
        leading={<div className="gallery-brand"><AppWindow size={17} aria-hidden /> Gallery</div>}
        trailing={<div className="header-actions">
          <Button variant="ghost" disabled={!zoom.canZoomOut} aria-label="Zoom out" onClick={zoom.zoomOut}><Minus size={15} /></Button>
          <Button variant="ghost" aria-label={`Reset zoom (currently ${Math.round(zoom.zoom * 100)}%)`} onClick={zoom.resetZoom}>
            {Math.round(zoom.zoom * 100)}%
          </Button>
          <Button variant="ghost" disabled={!zoom.canZoomIn} aria-label="Zoom in" onClick={zoom.zoomIn}><Plus size={15} /></Button>
          <Button variant="ghost" className="appearance-toggle" aria-label="Toggle appearance" aria-pressed={inspector}
            onClick={() => setInspector(value => !value)}><PanelRight size={17} /></Button>
        </div>}>
        <div className="breadcrumbs"><span>Pleiades</span><ChevronRight size={13} aria-hidden />{label}</div>
      </HeaderBar>
      {error && <div className="gallery-error" role="alert">{error}<Button variant="ghost" onClick={() => setError('')}>Dismiss</Button></div>}
      <div className="gallery-body">
        <SplitView primary={<nav className="gallery-navigation" aria-label="Gallery">
          {groups.map(group => <div key={group.name} className="nav-group">
            <h2>{group.name}</h2>
            {group.links.map(({ id, label, icon: Icon }) =>
              <button type="button" key={id} aria-current={id === page ? 'page' : undefined} onClick={() => setPage(id)}>
                <Icon size={16} aria-hidden /><span>{label}</span>
              </button>)}
          </div>)}
        </nav>} defaultSize={206} minSize={140} maxSize={290} label="Navigation width" storageKey="pleiades.gallery.nav">
          <div className="gallery-workspace">
            <ScrollArea className="gallery-content" smooth={theme.motion.smoothScrolling} durationMs={theme.motion.durationMs}>
              <main key={page} className="content-page">
                {page === 'components' ? <ComponentSamples />
                  : page === 'editor' ? <EditorSample />
                    : page === 'records' ? <RecordSample />
                      : page === 'diagnostics' ? <PerformanceSample />
                        : <LayoutDemo mode={page} />}
              </main>
            </ScrollArea>
            {inspector && <div className="gallery-inspector">{appearance}</div>}
          </div>
        </SplitView>
      </div>
      <footer className="gallery-footer"><span>SDK 0.1.0</span><span><Maximize2 size={12} aria-hidden />{source ? 'Tauri desktop' : 'Browser preview'}</span></footer>
    </div>
  </WindowFrame>;
}
