import { PreferencesModal } from '../components/PreferencesModal';
import { RenderQueueAndPreviewModal } from '../components/RenderQueueAndPreviewModal';
import { ToastContainer } from '../components/feedback/Toast';
import { StudioProvider } from '../context/StudioContext';
import { StudioRouter } from './routes';

export default function App() {
  return (
    <StudioProvider>
      <StudioRouter />
      <RenderQueueAndPreviewModal />
      <PreferencesModal />
      <ToastContainer />
    </StudioProvider>
  );
}
