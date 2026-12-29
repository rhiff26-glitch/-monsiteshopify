import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/tenor-sans';
import '@fontsource-variable/albert-sans';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
