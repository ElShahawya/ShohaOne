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

void initFirebaseConfig()
  .then(() => {
    void syncServiceWorkerBackgroundState();
  })
  .catch((err) => {
    console.warn('Firebase runtime config notice:', err);
  })
  .finally(() => {
    createRoot(document.getElementById('root')!).render(<App />);
  });
