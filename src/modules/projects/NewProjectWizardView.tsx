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
      locale={language}
      labels={t.wizard}
      creativeLanguages={t.creativeLanguages}
      validationMessages={t.validation}
      validationErrorTitle={t.media.validationErrorTitle}
      dismissErrorAria={t.feedback.dismissErrorAria}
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
