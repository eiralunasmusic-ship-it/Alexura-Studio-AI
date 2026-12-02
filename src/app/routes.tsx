import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { useStudio } from '../hooks/useStudio';
import { DashboardView } from '../modules/dashboard/DashboardView';
import { MediaImportView } from '../modules/media-import/MediaImportView';
import { OnboardingView } from '../modules/onboarding/OnboardingView';
import { ProjectSettingsView } from '../modules/project-settings/ProjectSettingsView';
import { NewProjectWizardView } from '../modules/projects/NewProjectWizardView';
import { ProjectLibraryView } from '../modules/projects/ProjectLibraryView';
import { AICopilotView } from '../views/AICopilotView';
import { AIStemsView } from '../views/AIStemsView';
import { FxBeatsView } from '../views/FxBeatsView';
import { LyricsPitchView } from '../views/LyricsPitchView';
import { RenderExportView } from '../views/RenderExportView';
import { StudioEngineView } from '../views/StudioEngineView';
import { TimelineEditorView } from '../views/TimelineEditorView';
import { WelcomeAuthView } from '../views/WelcomeAuthView';
import { AppShell } from './AppShell';

export function StudioRouter() {
  const { screen, setScreen, activeProjectId, t } = useStudio();

  if (screen === 'welcome') {
    return (
      <ErrorBoundary variant="fullscreen" resetKeys={[screen]} labels={t.errorBoundary}>
        <WelcomeAuthView />
      </ErrorBoundary>
    );
  }

  if (screen === 'onboarding') {
    return (
      <ErrorBoundary variant="fullscreen" resetKeys={[screen]} labels={t.errorBoundary}>
        <OnboardingView />
      </ErrorBoundary>
    );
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

  return (
    <AppShell>
      <ErrorBoundary
        variant="inline"
        resetKeys={[screen, activeProjectId]}
        labels={t.errorBoundary}
        onReturnHome={screen !== 'dashboard' ? () => setScreen('dashboard') : undefined}
      >
        {content}
      </ErrorBoundary>
    </AppShell>
  );
}
