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
  const { screen } = useStudio();

  if (screen === 'welcome') {
    return <WelcomeAuthView />;
  }

  if (screen === 'onboarding') {
    return <OnboardingView />;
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
