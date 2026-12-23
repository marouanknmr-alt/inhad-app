import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

const IS_STANDALONE_OFFLINE =
  import.meta.env.VITE_OFFLINE_SINGLEFILE === 'true' ||
  (typeof window !== 'undefined' && window.location.protocol === 'file:');

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (IS_STANDALONE_OFFLINE || isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 left-4 z-40 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200 md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>دون إنترنت · بياناتك محفوظة محلياً</span>
    </div>
  );
}
