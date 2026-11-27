import { AppShell } from './components/AppShell';
import { PreferencesModal } from './components/PreferencesModal';
import { RenderQueueAndPreviewModal } from './components/RenderQueueAndPreviewModal';
import { ToastContainer } from './components/ToastContainer';
import { StudioProvider, useStudio } from './context/StudioContext';
import { AICopilotView } from './views/AICopilotView';
import { AIStemsView } from './views/AIStemsView';
import { DashboardView } from './views/DashboardView';
import { FxBeatsView } from './views/FxBeatsView';
import { LyricsPitchView } from './views/LyricsPitchView';
import { MediaImportView } from './views/MediaImportView';
import { NewProjectWizardView } from './views/NewProjectWizardView';
import { ProjectLibraryView } from './views/ProjectLibraryView';
import { ProjectSettingsView } from './views/ProjectSettingsView';
import { RenderExportView } from './views/RenderExportView';
import { StudioEngineView } from './views/StudioEngineView';
import { StudioOnboardingView } from './views/StudioOnboardingView';
import { TimelineEditorView } from './views/TimelineEditorView';
import { WelcomeAuthView } from './views/WelcomeAuthView';

function StudioRouter() {
  const { screen } = useStudio();

  if (screen === 'welcome') {
    return <WelcomeAuthView />;
  }

  if (screen === 'onboarding') {
    return <StudioOnboardingView />;
  }

  let content = <DashboardView />;
  if (screen === 'dashboard') content = <DashboardView />;
  else if (screen === 'library') content = <ProjectLibraryView />;
  else if (screen === 'new-project') content = <NewProjectWizardView />;
  else if (screen === 'media') content = <MediaImportView />;
  else if (screen === 'copilot') content = <AICopilotView />;
  else if (screen === 'settings') content = <ProjectSettingsView />;
  else if (screen === 'timeline') content = <TimelineEditorView />;
  else if (screen === 'music-analyzer') content = <AIStemsView />;
  else if (screen === 'lyrics-studio') content = <LyricsPitchView />;
  else if (screen === 'fx-beats') content = <FxBeatsView />;
  else if (screen === 'export-studio') content = <RenderExportView />;
  else content = <StudioEngineView engineId={screen} />;

  return <AppShell>{content}</AppShell>;
}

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
