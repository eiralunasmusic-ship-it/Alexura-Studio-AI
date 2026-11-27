import { useStudio } from '../../hooks/useStudio';
import { ProjectWizard } from './ProjectWizard';

export function NewProjectWizardView() {
  const {
    createProject,
    uploadMediaFile,
    resolveMediaUrl,
    setScreen,
    language,
    t,
  } = useStudio();

  return (
    <ProjectWizard
      defaultLanguage={language}
      labels={t.wizard}
      onUploadAudio={(file, onProgress) => uploadMediaFile(file, undefined, onProgress)}
      resolveMediaUrl={resolveMediaUrl}
      onCreateProject={async (input) => {
        await createProject(input);
        setScreen('copilot');
      }}
      onCancel={() => setScreen('library')}
    />
  );
}
