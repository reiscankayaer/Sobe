import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/700.css';
import '@fontsource/saira-condensed/800.css';
import '@fontsource/saira-stencil-one/400.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installAudioUnlock } from './audio/audio.ts';

installAudioUnlock();

// Geliştirmede telefon HTTP adresini açarsa kamera çalışmaz; HTTPS sunucusuna geçilir.
if (import.meta.env.DEV && !isSecureContext) location.replace(`https://${location.hostname}:5443/`);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
