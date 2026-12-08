/// <reference types="vite/client" />

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { modernThemeDefaults, ThemeProvider, useTheme } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import { HeaderBar, useAppZoom, useBeforeClose, WindowFrame } from '@pleiades/desktop';
import { AppShell, Button, Panel, TextArea, Toolbar } from '@pleiades/ui';
import '@pleiades/theme/styles.css';
import '@pleiades/ui/styles.css';
import '@pleiades/desktop/styles.css';
import './styles.css';

const key = 'pleiades.starter.document';
const source = tauriThemeSource();

function App() {
  const { theme } = useTheme();
  const [error, setError] = useState('');
  const zoom = useAppZoom({ storageKey: 'pleiades.starter.zoom', onError: setError });
  return <WindowFrame onError={setError}>
    <AppShell preset="modern" header={<HeaderBar controlPlacement={theme.window.controlPlacement}
      trailing={<Button variant="ghost" onClick={zoom.resetZoom} aria-label="Reset zoom">{Math.round(zoom.zoom * 100)}%</Button>}>
      Workspace
    </HeaderBar>}>
      {error && <p role="alert">{error}</p>}
      <Document />
    </AppShell>
  </WindowFrame>;
}

function Document() {
  const [text, setText] = useState(() => {
    try { return localStorage.getItem(key) ?? ''; }
    catch { return ''; }
  });
  const [status, setStatus] = useState('');
  const save = () => {
    try {
      localStorage.setItem(key, text);
      setStatus('Saved');
      return true;
    } catch {
      setStatus('Could not save the document');
      return false;
    }
  };
  useBeforeClose(save);
  return <Panel aria-label="Document" header={<label htmlFor="draft">Draft</label>}
    toolbar={<Toolbar aria-label="Document actions">
      <Button variant="primary" onClick={save}>Save</Button>
      <output>{status}</output>
    </Toolbar>} bodyClassName="draft-body">
    <TextArea id="draft" value={text} onChange={event => { setText(event.target.value); setStatus('Unsaved changes'); }} />
  </Panel>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ThemeProvider source={source} defaults={modernThemeDefaults}><App /></ThemeProvider></StrictMode>);
