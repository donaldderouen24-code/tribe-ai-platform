import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Wifi, WifiOff } from 'lucide-react';

const useOnlineStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('🟢 Back online! All features available.');
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast.error('🔴 You\'re offline. Some features limited.', {
        duration: 5000,
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
};

export const OfflineIndicator = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-0 left-0 right-0 bg-orange-500 text-white px-4 py-2 text-center z-50 flex items-center justify-center gap-2">
      <WifiOff className="w-4 h-4" />
      <span className="text-sm font-medium">
        Offline Mode - Limited Features Available
      </span>
    </div>
  );
};

export const OfflineWrapper = ({ children, requiresInternet = false, featureName = 'This feature' }) => {
  const isOnline = useOnlineStatus();

  if (!requiresInternet || isOnline) {
    return children;
  }

  return (
    <div className="p-8 text-center">
      <WifiOff className="w-16 h-16 mx-auto mb-4 text-slate-400" />
      <h3 className="text-xl font-bold text-slate-200 mb-2">Internet Required</h3>
      <p className="text-slate-400 mb-4">
        {featureName} requires an internet connection to work.
      </p>
      <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 max-w-md mx-auto">
        <p className="text-sm text-slate-300 mb-2">
          <strong className="text-cyan-400">Available Offline:</strong>
        </p>
        <ul className="text-sm text-slate-400 text-left list-disc list-inside">
          <li>Tribe Studio (Canvas Drawing)</li>
          <li>Tribe Office (Document Creation)</li>
        </ul>
      </div>
    </div>
  );
};

export default useOnlineStatus;
