import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Blocks, Braces, CircleGauge, List, Mail, Maximize2, Minimize2, Minus, NotebookPen, PanelLeft,
  PanelRight, Plus, TextCursorInput, Type, Waypoints,
} from 'lucide-react';
import { mergeTypography, modernThemeDefaults, ThemeProvider, useTheme } from '@pleiades/theme';
import type { ThemeOverrides, TypographyOverrides } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import { HeaderBar, useAppZoom, WindowFrame } from '@pleiades/desktop';
import { AppShell, Button, IconButton, Panel, ScrollArea, Sidebar, SidebarItem, SplitView, Toolbar, WorkspaceLayout } from '@pleiades/ui';
import { Appearance } from './Appearance.js';
import type { AppearanceGroup } from './Appearance.js';
import { ComponentSamples, EditorSample, PerformanceSample, RecordSample, TypographySample } from './Samples.js';
import { LayoutDemo } from './Layouts.js';

const source = tauriThemeSource();
const library = [
  { id: 'components', label: 'Components', icon: Blocks },
  { id: 'editor', label: 'Text & IME', icon: TextCursorInput },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'records', label: 'Virtualized list', icon: List },
  { id: 'diagnostics', label: 'Diagnostics', icon: CircleGauge },
] as const;
const workspaces = [
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'ide', label: 'IDE', icon: Braces },
  { id: 'canvas', label: 'Canvas', icon: Waypoints },
  { id: 'mail', label: 'Mail', icon: Mail },
] as const;
const groups = [
  { name: 'Library', links: library },
  { name: 'Workspaces', links: workspaces },
] as const;
type Page = typeof library[number]['id'] | typeof workspaces[number]['id'];
export type GalleryPreset = 'modern' | 'flush';

export function Gallery() {
  const [overrides, setOverrides] = useState<ThemeOverrides>({});
  const pendingTypography = useRef<TypographyOverrides | undefined>(undefined);
  const frame = useRef<number | null>(null);
  const cancelTypography = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    pendingTypography.current = undefined;
  }, []);
  useEffect(() => cancelTypography, [cancelTypography]);

  const update = useCallback(({ typography, ...value }: ThemeOverrides) => {
    if (typography) {
      pendingTypography.current = mergeTypography(pendingTypography.current, typography);
      if (frame.current === null) frame.current = requestAnimationFrame(() => {
        const pending = pendingTypography.current;
        frame.current = null;
        pendingTypography.current = undefined;
        setOverrides(current => ({ ...current, typography: mergeTypography(current.typography, pending) }));
      });
    }
    if (Object.keys(value).length) setOverrides(current => ({
      ...current,
      appearance: { ...current.appearance, ...value.appearance },
      window: { ...current.window, ...value.window },
      motion: { ...current.motion, ...value.motion },
    }));
  }, []);

  const reset = useCallback((group?: AppearanceGroup) => {
    if (!group || group === 'typography') cancelTypography();
    setOverrides(current => {
      switch (group) {
        case 'interface': return { ...current, appearance: undefined, window: undefined };
        case 'motion': return { ...current, motion: undefined };
        case 'typography': return { ...current, typography: undefined };
        default: return {};
      }
    });
  }, [cancelTypography]);

  return <ThemeProvider source={source} defaults={modernThemeDefaults} overrides={overrides}>
    <Workspace setOverrides={update} resetOverrides={reset} />
  </ThemeProvider>;
}

function Workspace({ setOverrides, resetOverrides }: {
  setOverrides: (update: ThemeOverrides) => void;
  resetOverrides: (group?: AppearanceGroup) => void;
}) {
  const [page, setPage] = useState<Page>('components');
  const [preset, setPreset] = useState<GalleryPreset>('modern');
  const [navigation, setNavigation] = useState(() => !matchMedia('(max-width: 420px)').matches);
  const [inspector, setInspector] = useState(() => !matchMedia('(max-width: 820px)').matches);
  const [fullPreview, setFullPreview] = useState(false);
  const [error, setError] = useState('');
  const { theme } = useTheme();
  const zoom = useAppZoom({ storageKey: 'pleiades.gallery.zoom', onError: setError });
  const workspace = workspaces.find(item => item.id === page);
  const view = workspace ?? library.find(item => item.id === page)!;

  useEffect(() => {
    if (!fullPreview) return;
    const exitPreview = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229) {
        setFullPreview(false);
      }
    };
    document.addEventListener('keydown', exitPreview);
    return () => document.removeEventListener('keydown', exitPreview);
  }, [fullPreview]);

  const toggleNavigation = () => {
    if (!navigation && matchMedia('(max-width: 640px)').matches) setInspector(false);
    setNavigation(value => !value);
  };
  const toggleInspector = () => {
    if (!inspector && matchMedia('(max-width: 640px)').matches) setNavigation(false);
    setInspector(value => !value);
  };
  const header = <HeaderBar controlPlacement={theme.window.controlPlacement}
    leading={!fullPreview && <IconButton label="Toggle navigation" variant="ghost" aria-pressed={navigation}
      onClick={toggleNavigation}><PanelLeft /></IconButton>}
    trailing={<Toolbar className="header-actions" aria-label="Workspace actions">
      {workspace && <Button variant="ghost" className="preview-toggle"
        aria-label={fullPreview ? 'Exit Full Workspace Preview' : 'Full Workspace Preview'}
        aria-pressed={fullPreview} onClick={() => setFullPreview(value => !value)}>
        {fullPreview ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        <span>{fullPreview ? 'Exit preview' : 'Full preview'}</span>
      </Button>}
      <div className="application-zoom" role="group" aria-label="Application zoom">
        <IconButton variant="ghost" disabled={!zoom.canZoomOut} label="Zoom out" onClick={zoom.zoomOut}><Minus /></IconButton>
        <Button variant="ghost" className="zoom-value"
          aria-label={`Reset zoom (currently ${Math.round(zoom.zoom * 100)}%)`}
          onClick={zoom.resetZoom}>{Math.round(zoom.zoom * 100)}%</Button>
        <IconButton variant="ghost" disabled={!zoom.canZoomIn} label="Zoom in" onClick={zoom.zoomIn}><Plus /></IconButton>
      </div>
      {!fullPreview && <IconButton variant="ghost" label="Toggle appearance" aria-pressed={inspector}
        onClick={toggleInspector}><PanelRight /></IconButton>}
    </Toolbar>}>
    <h1 className="view-title">{view.label}</h1>
  </HeaderBar>;

  const nav = <Panel tone="subtle" aria-label="Navigation">
    <Sidebar aria-label="Gallery">
      {groups.map(group => <div key={group.name} className="nav-group" role="group" aria-label={group.name}>
        <h2>{group.name}</h2>
        {group.links.map(({ id, label, icon: Icon }) =>
          <SidebarItem key={id} selected={id === page} icon={<Icon />} onClick={() => {
            setPage(id);
            if (matchMedia('(max-width: 520px)').matches) setNavigation(false);
          }}>{label}</SidebarItem>)}
      </div>)}
    </Sidebar>
  </Panel>;

  return <WindowFrame onError={setError}>
    <AppShell preset={preset} header={header} data-preview={fullPreview ? 'full' : undefined}>
      {error && <div className="gallery-error" role="alert">
        {error}<Button variant="ghost" onClick={() => setError('')}>Dismiss</Button>
      </div>}
      <SplitView primary={nav} defaultSize={174} minSize={140} maxSize={280} label="Navigation width"
        secondaryMinSize={210} collapsed={!navigation || fullPreview} storageKey="pleiades.gallery.nav">
        <SplitView className="gallery-inspector-split" primary={<Appearance
          setOverrides={setOverrides} preset={preset} setPreset={setPreset} zoom={zoom.zoom} onZoom={zoom.setZoom}
          onReset={group => {
            resetOverrides(group);
            if (!group || group === 'interface') {
              setPreset('modern');
              zoom.resetZoom();
            }
          }} />}
        defaultSize={224} minSize={184} maxSize={300} secondaryMinSize={170} primaryPlacement="end"
        label="Appearance width" collapsed={!inspector || fullPreview} storageKey="pleiades.gallery.appearance">
          <WorkspaceLayout>
            <main key={page} className="gallery-view" aria-label={view.label}>
              {workspace ? <LayoutDemo mode={workspace.id} /> :
                <Panel bodyClassName="gallery-library-body">
                  <ScrollArea className="gallery-content" smooth={theme.motion.smoothScrolling} durationMs={theme.motion.durationMs}>
                    {page === 'components' ? <ComponentSamples />
                      : page === 'editor' ? <EditorSample />
                        : page === 'typography' ? <TypographySample />
                      : page === 'records' ? <RecordSample />
                          : <PerformanceSample />}
                  </ScrollArea>
                </Panel>}
            </main>
          </WorkspaceLayout>
        </SplitView>
      </SplitView>
    </AppShell>
  </WindowFrame>;
}
