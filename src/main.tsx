// Entry point: Spectrum 2 page styles, fonts for the DOM text, the layout stylesheet, and the app.
import '@react-spectrum/s2/page.css';
import '@fontsource-variable/inter';
import './ui/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('missing #root element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
