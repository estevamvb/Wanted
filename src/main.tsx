import '@fontsource/rye/400.css';
import '@fontsource/zilla-slab/400.css';
import '@fontsource/zilla-slab/600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/estilo.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
