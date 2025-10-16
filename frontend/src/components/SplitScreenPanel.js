import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';

// Lazy load components
const TribeAIMusic = lazy(() => import('./TribeAIMusic'));
const TribeStudio = lazy(() => import('./TribeStudio'));
const TribeOffice = lazy(() => import('./TribeOffice'));
const LawLibrary = lazy(() => import('./LawLibrary'));

// Loading component
const TabLoader = () => (
  <div className="flex items-center justify-center h-96">
    <div className="text-center">
      <Loader2 className="w-12 h-12 animate-spin text-cyan-400 mx-auto mb-4" />
      <p className="text-slate-400">Loading...</p>
    </div>
  </div>
);

const SplitScreenPanel = ({ tabValue, audioEnabled = true }) => {
  const renderContent = () => {
    switch (tabValue) {
      case 'music':
        return (
          <Suspense fallback={<TabLoader />}>
            <TribeAIMusic audioEnabled={audioEnabled} />
          </Suspense>
        );
      case 'studio':
        return (
          <Suspense fallback={<TabLoader />}>
            <TribeStudio />
          </Suspense>
        );
      case 'office':
        return (
          <Suspense fallback={<TabLoader />}>
            <TribeOffice />
          </Suspense>
        );
      case 'law':
        return (
          <Suspense fallback={<TabLoader />}>
            <LawLibrary />
          </Suspense>
        );
      case 'chat':
        return (
          <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-6">
            <p className="text-slate-400 text-center">Chat feature not available in split screen mode. Please use normal mode for full chat experience.</p>
          </div>
        );
      default:
        return (
          <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-6">
            <p className="text-slate-400 text-center">Select a tab from above</p>
          </div>
        );
    }
  };

  return <div className="h-full">{renderContent()}</div>;
};

export default SplitScreenPanel;
