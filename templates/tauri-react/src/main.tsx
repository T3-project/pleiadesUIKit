/// <reference types="vite/client" />

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider, useTheme } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import { HeaderBar, useAppZoom, useBeforeClose, WindowFrame } from '@pleiades/desktop';
import { AppShell, Button, TextArea } from '@pleiades/ui';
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
    <AppShell header={<HeaderBar controlPlacement={theme.window.controlPlacement}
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
  return <main>
    <label htmlFor="draft">Draft</label>
    <TextArea id="draft" value={text} onChange={event => { setText(event.target.value); setStatus('Unsaved changes'); }} />
    <div><Button variant="primary" onClick={save}>Save</Button> <output>{status}</output></div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ThemeProvider source={source}><App /></ThemeProvider></StrictMode>);
