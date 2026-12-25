import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initFirebaseConfig } from './lib/firebase';
import { syncServiceWorkerBackgroundState, checkAndFireDueReminders } from './utils/pushNotifications';
import { initSeniorMode } from './utils/seniorMode';

initSeniorMode();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        void reg.update().catch(() => {});
        void syncServiceWorkerBackgroundState();
        void checkAndFireDueReminders();
      })
      .catch((err) => {
        console.warn('PWA ServiceWorker registration notice:', err);
      });
  });
}

// Mount immediately when Firebase config is ready (or within 450ms max so slow networks never stall first paint)
const fastBootTimeout = new Promise<void>((resolve) => window.setTimeout(resolve, 450));

void Promise.race([
  initFirebaseConfig()
    .then(() => {
      void syncServiceWorkerBackgroundState();
    })
    .catch((err) => {
      console.warn('Firebase runtime config notice:', err);
    }),
  fastBootTimeout
]).finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
