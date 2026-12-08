import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@pleiades/theme/styles.css';
import '@pleiades/ui/styles.css';
import '@pleiades/desktop/styles.css';
import '@pleiades/editor/styles.css';
import './gallery.css';
import { Gallery } from './Gallery.js';

createRoot(document.getElementById('root')!).render(<StrictMode><Gallery /></StrictMode>);
