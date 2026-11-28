import { useEffect, useState } from 'react';
import {
  AuditExportAndGpgModals,
  CollaboratorOverrideModal,
  HardwareKeyAndFailoverModals,
  OverrideAuditLogDrawer,
} from '../../components/SettingsModals';
import { StudioImage } from '../../components/StudioImage';
import { Button } from '../../components/buttons/Button';
import { PageHeader } from '../../components/layout/PageHeader';
import { STUDIO_IMAGES } from '../../data/studioMockData';
import { useStudio } from '../../hooks/useStudio';
import { formatMessage } from '../../i18n/translations';
import { validateRenameTitle } from '../../schemas/project.schema';
import { validateProjectSettings } from '../../schemas/settings.schema';
import type { CollaboratorMember, ProjectSettings, UserPreferences } from '../../types/studio';
import { cn } from '../../utils/cn';
import { SettingsPanel, type SettingsCategory } from './SettingsPanel';

export function ProjectSettingsView() {
  const {
    activeProject,
    activeProjectSettings,
    saveProjectSettings,
    renameProject,
    userPreferences,
    saveUserPreferences,
    setLanguage,
    collaborators,
    hardwareKeys,
    pushToast,
    appendAuditLog,
    t,
  } = useStudio();

  const NAV_ITEMS: { id: SettingsCategory; label: string; icon: string }[] = [
    { id: 'identity', label: t.settings.categories.identity, icon: 'badge' },
    { id: 'canvas', label: t.settings.categories.video, icon: 'aspect_ratio' },
    { id: 'color', label: t.settings.categories.color, icon: 'palette' },
    { id: 'export', label: t.settings.defaultExportLabel, icon: 'movie_edit' },
    { id: 'lifecycle', label: t.settings.categories.lifecycle, icon: 'auto_delete' },
    { id: 'preferences', label: t.settings.userPreferencesTab, icon: 'tune' },
    { id: 'permissions', label: t.settings.categories.team, icon: 'verified_user' },
  ];

  const [category, setCategory] = useState<SettingsCategory>('identity');
  const [projectTitle, setProjectTitle] = useState(activeProject.title);
  const [settingsDraft, setSettingsDraft] = useState<ProjectSettings>(activeProjectSettings);
  const [prefsDraft, setPrefsDraft] = useState<UserPreferences>(userPreferences);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [overrideMember, setOverrideMember] =
    useState<CollaboratorMember | null>(null);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [gpgModalOpen, setGpgModalOpen] = useState(false);
  const [registerKeyOpen, setRegisterKeyOpen] = useState(false);
  const [failoverOpen, setFailoverOpen] = useState(false);

  useEffect(() => {
    setProjectTitle(activeProject.title);
    setSettingsDraft(activeProjectSettings);
    setValidationErrors({});
  }, [activeProject.id, activeProject.title, activeProjectSettings]);

  useEffect(() => {
    setPrefsDraft(userPreferences);
  }, [userPreferences]);

  const handleSaveSettings = async () => {
    const titleValidation = validateRenameTitle(projectTitle, t.validation);
    const settingsValidation = validateProjectSettings(settingsDraft, t.validation);
    const mergedErrors = {
      ...titleValidation.errors,
      ...settingsValidation.errors,
    };
    if (Object.keys(mergedErrors).length > 0) {
      setValidationErrors(mergedErrors);
      return;
    }

    setValidationErrors({});
    setSaving(true);
    try {
      const cleanTitle = titleValidation.data!;
      if (cleanTitle !== activeProject.title) {
        await renameProject(activeProject.id, cleanTitle);
      }
      await saveProjectSettings(activeProject.id, {
        ...settingsDraft,
        interface_locale: settingsDraft.language,
        projectId: activeProject.id,
      });
      await saveUserPreferences(prefsDraft);
      if (prefsDraft.language !== userPreferences.language) {
        await setLanguage(prefsDraft.language, { silent: true });
      }

      appendAuditLog({
        title: t.toasts.settingsSavedTitle,
        badge: `${settingsDraft.aspectRatio} • ${settingsDraft.fps}`,
        badgeTone: 'primary',
        collaborator: 'Elena Rostova',
        authorizer: 'Elena Rostova',
        category: 'lifecycle',
        timestamp: new Date().toISOString(),
        description: `${cleanTitle} (${settingsDraft.defaultExportFormat})`,
        sig: 'SIG: 5c1d...8e01',
      });
      pushToast(
        t.toasts.settingsSavedTitle,
        formatMessage(t.toasts.settingsSavedSub, { title: cleanTitle }),
        'success'
      );
    } catch (err) {
      pushToast(
        t.toasts.settingsErrorTitle,
        err instanceof Error ? err.message : t.toasts.settingsErrorTitle,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <PageHeader
        eyebrow={t.settings.eyebrow}
        title={`${t.settings.titlePrefix} — ${activeProject.title}`}
        subtitle={t.settings.subtitle}
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              leftIcon="history"
              onClick={() => setAuditDrawerOpen(true)}
            >
              {t.settings.teamSection.exportLedgerBtn}
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={saving}
              onClick={() => void handleSaveSettings()}
            >
              {saving ? t.settings.saving : t.settings.saveConfig}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 space-y-4">
          <nav
            aria-label={t.settings.eyebrow}
            className="p-2 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium cursor-pointer transition-colors',
                    active
                      ? 'bg-primary/15 text-primary border border-primary/35'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
                  )}
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
            <div className="aspect-video relative">
              <StudioImage
                src={STUDIO_IMAGES.settingsReelSnapshot}
                alt={activeProject.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 font-label-code-sm text-[10.5px] text-on-surface flex justify-between">
                <span>{t.sidebar.activeMaster}</span>
                <span className="text-tertiary">{activeProject.guid}</span>
              </div>
            </div>
            <div className="p-3 font-label-code-sm text-[11px] text-on-surface-variant space-y-1">
              <div className="flex justify-between gap-2">
                <span>{t.settings.aspectRatioLabel}:</span>
                <span className="text-primary truncate">
                  {settingsDraft.aspectRatio} • {settingsDraft.fps}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>{t.settings.autosaveEnabled}:</span>
                <span className="text-tertiary">
                  {settingsDraft.autosaveEnabled
                    ? `${settingsDraft.autosaveIntervalSec}s`
                    : t.common.disabled}
                </span>
              </div>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9">
          <SettingsPanel
            category={category}
            projectTitle={projectTitle}
            projectGuid={activeProject.guid}
            settings={settingsDraft}
            preferences={prefsDraft}
            collaborators={collaborators}
            hardwareKeys={hardwareKeys}
            bundle={t.settings}
            creativeLanguages={t.creativeLanguages}
            commonLabels={t.common}
            labels={{
              languageLabel: t.settings.languageLabel,
              aspectRatioLabel: t.settings.aspectRatioLabel,
              resolutionLabel: t.settings.resolutionLabel,
              fpsLabel: t.settings.fpsLabel,
              defaultExportLabel: t.settings.defaultExportLabel,
              autosaveEnabled: t.settings.autosaveEnabled,
              autosaveInterval: t.settings.autosaveInterval,
              userPreferencesTab: t.settings.userPreferencesTab,
            }}
            validationErrors={validationErrors}
            onChangeTitle={(next) => {
              setProjectTitle(next);
              setValidationErrors((prev) => {
                const copy = { ...prev };
                delete copy.title;
                return copy;
              });
            }}
            onChangeSettings={(patch) =>
              setSettingsDraft((prev) => ({ ...prev, ...patch }))
            }
            onChangePreferences={(patch) => {
              setPrefsDraft((prev) => ({ ...prev, ...patch }));
              if (patch.language) {
                void setLanguage(patch.language, { silent: true });
              }
            }}
            onEditOverride={(col) => setOverrideMember(col)}
            onOpenExportLedger={() => setExportModalOpen(true)}
            onOpenEmergencyFailover={() => setFailoverOpen(true)}
            onOpenGpgVerify={() => setGpgModalOpen(true)}
            onOpenRegisterKey={() => setRegisterKeyOpen(true)}
          />
        </div>
      </div>

      <CollaboratorOverrideModal
        member={overrideMember}
        onClose={() => setOverrideMember(null)}
      />
      <OverrideAuditLogDrawer
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        onOpenExport={() => {
          setAuditDrawerOpen(false);
          setExportModalOpen(true);
        }}
        onOpenGpg={() => {
          setAuditDrawerOpen(false);
          setGpgModalOpen(true);
        }}
      />
      <AuditExportAndGpgModals
        exportOpen={exportModalOpen}
        onCloseExport={() => setExportModalOpen(false)}
        gpgOpen={gpgModalOpen}
        onCloseGpg={() => setGpgModalOpen(false)}
        onOpenEmergency={() => setFailoverOpen(true)}
      />
      <HardwareKeyAndFailoverModals
        registerOpen={registerKeyOpen}
        onCloseRegister={() => setRegisterKeyOpen(false)}
        failoverOpen={failoverOpen}
        onCloseFailover={() => setFailoverOpen(false)}
      />
    </div>
  );
}
