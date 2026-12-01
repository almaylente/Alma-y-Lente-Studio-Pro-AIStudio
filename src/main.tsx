import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Silent offline-first service worker registration (no UI install prompts or offline banners)
registerSW({
  immediate: true,
  onRegisteredSW() {},
  onRegisterError() {},
});

createRoot(document.getElementById('root')!).render(<App />);
