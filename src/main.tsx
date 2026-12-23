import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {downloadOfflineFile} from './utils/offlineDownload.ts';
import './index.css';

const isNativeCapacitor = Boolean(
  (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor?.isNativePlatform?.()
);

if (!isNativeCapacitor) {
  registerSW({immediate: true});
}

createRoot(document.getElementById('root')!).render(
  <App onDownloadOfflineFile={downloadOfflineFile} />
);
