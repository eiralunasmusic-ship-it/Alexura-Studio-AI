import { PreferencesModal } from '../components/PreferencesModal';
import { RenderQueueAndPreviewModal } from '../components/RenderQueueAndPreviewModal';
import { KeyboardShortcutsModal } from '../components/dialogs/KeyboardShortcutsModal';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { ShortcutHudToast } from '../components/feedback/ShortcutHudToast';
import { ToastContainer } from '../components/feedback/Toast';
import { GlobalShortcutManager } from '../components/shortcuts/GlobalShortcutManager';
import { StudioProvider } from '../context/StudioContext';
import { StudioRouter } from './routes';

export default function App() {
  return (
    <ErrorBoundary variant="fullscreen">
      <StudioProvider>
        <GlobalShortcutManager />
        <StudioRouter />
        <RenderQueueAndPreviewModal />
        <PreferencesModal />
        <KeyboardShortcutsModal />
        <ShortcutHudToast />
        <ToastContainer />
      </StudioProvider>
    </ErrorBoundary>
  );
}
