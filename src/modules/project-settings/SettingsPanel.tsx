import { Button } from '../../components/buttons/Button';
import { ErrorState } from '../../components/feedback/ErrorState';
import { SelectField, TextField, ToggleSwitch } from '../../components/forms/FormField';
import { en } from '../../i18n/en';
import { LANGUAGE_LABELS } from '../../i18n/translations';
import type { TranslationBundle } from '../../i18n/types';
import { SUPPORTED_ASPECT_RATIOS, SUPPORTED_FPS_OPTIONS } from '../../schemas/project.schema';
import {
  COLOR_SPACE_OPTIONS,
  CREATIVE_LANGUAGE_CODES,
  EXPORT_FORMAT_OPTIONS,
  OUTPUT_SUBTITLE_LANGUAGE_CODES,
  RESOLUTION_OPTIONS,
  VIEWING_LUT_OPTIONS,
} from '../../schemas/settings.schema';
import type {
  CollaboratorMember,
  HardwareKeyDevice,
  ProjectSettings,
  SupportedLanguage,
  UserPreferences,
} from '../../types/studio';

export type SettingsCategory =
  | 'identity'
  | 'canvas'
  | 'color'
  | 'export'
  | 'lifecycle'
  | 'preferences'
  | 'permissions';

export interface SettingsPanelProps {
  category: SettingsCategory;
  projectTitle: string;
  projectGuid: string;
  settings: ProjectSettings;
  preferences: UserPreferences;
  collaborators: CollaboratorMember[];
  hardwareKeys: HardwareKeyDevice[];
  labels: {
    languageLabel: string;
    aspectRatioLabel: string;
    resolutionLabel: string;
    fpsLabel: string;
    defaultExportLabel: string;
    autosaveEnabled: string;
    autosaveInterval: string;
    userPreferencesTab: string;
  };
  bundle?: TranslationBundle['settings'];
  creativeLanguages?: TranslationBundle['creativeLanguages'];
  commonLabels?: TranslationBundle['common'];
  validationErrors?: Record<string, string>;
  onChangeTitle: (title: string) => void;
  onChangeSettings: (patch: Partial<ProjectSettings>) => void;
  onChangePreferences: (patch: Partial<UserPreferences>) => void;
  onEditOverride: (member: CollaboratorMember) => void;
  onOpenExportLedger: () => void;
  onOpenEmergencyFailover: () => void;
  onOpenGpgVerify: () => void;
  onOpenRegisterKey: () => void;
}

const SETTINGS_FPS_OPTIONS = [
  ...SUPPORTED_FPS_OPTIONS,
  '25.000 FPS',
  '50.000 FPS',
] as const;

export function SettingsPanel({
  category,
  projectTitle,
  projectGuid,
  settings,
  preferences,
  collaborators,
  hardwareKeys,
  labels,
  bundle = en.settings,
  creativeLanguages = en.creativeLanguages,
  commonLabels = en.common,
  validationErrors = {},
  onChangeTitle,
  onChangeSettings,
  onChangePreferences,
  onEditOverride,
  onOpenExportLedger,
  onOpenEmergencyFailover,
  onOpenGpgVerify,
  onOpenRegisterKey,
}: SettingsPanelProps) {
  const errorMessages = Object.values(validationErrors).filter(Boolean);
  const pipeline = settings.multilingualPipeline || {
    autoTranscribe: true,
    autoTranslateSubtitles:
      settings.output_subtitle_language !== settings.lyrics_language &&
      settings.output_subtitle_language !== 'none',
    preserveOriginalLyrics: true,
  };

  return (
    <section className="space-y-5">
      {errorMessages.length > 0 && (
        <ErrorState
          title={bundle.eyebrow}
          message={errorMessages.join(' ')}
        />
      )}

      {category === 'identity' && (
        <div className="space-y-5">
          <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
            <h2 className="font-headline-md text-on-surface">
              {bundle.categories.identity}
            </h2>
            <p className="font-body-sm text-on-surface-variant">
              {bundle.interfaceLocaleHelp}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label={bundle.fields.projectTitle}
                value={projectTitle}
                onChange={(e) => onChangeTitle(e.target.value)}
                error={validationErrors.title}
              />
              <TextField
                label={bundle.fields.projectGuid}
                value={projectGuid}
                readOnly
                inputClassName="bg-surface-container-lowest border-outline-variant/20 font-label-code-sm text-primary"
              />
              <SelectField
                label={labels.languageLabel}
                value={settings.language}
                onChange={(e) =>
                  onChangeSettings({ language: e.target.value as SupportedLanguage })
                }
                options={(['en', 'fr', 'zh-CN'] as SupportedLanguage[]).map((lang) => ({
                  value: lang,
                  label: LANGUAGE_LABELS[lang].name,
                }))}
              />
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
            <div>
              <h3 className="font-headline-sm text-on-surface">
                {bundle.creativeLangHeading}
              </h3>
              <p className="font-body-sm text-on-surface-variant mt-0.5">
                {bundle.creativeLangSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectField
                label={bundle.songLanguageLabel}
                value={settings.song_language}
                onChange={(e) => onChangeSettings({ song_language: e.target.value })}
                options={CREATIVE_LANGUAGE_CODES.map((code) => ({
                  value: code,
                  label: creativeLanguages[code],
                }))}
              />
              <SelectField
                label={bundle.lyricsLanguageLabel}
                value={settings.lyrics_language}
                onChange={(e) => onChangeSettings({ lyrics_language: e.target.value })}
                options={OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => ({
                  value: code,
                  label:
                    code === 'none'
                      ? creativeLanguages.instrumental
                      : creativeLanguages[code],
                }))}
              />
              <SelectField
                label={bundle.outputSubtitleLanguageLabel}
                value={settings.output_subtitle_language}
                onChange={(e) =>
                  onChangeSettings({ output_subtitle_language: e.target.value })
                }
                options={OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => ({
                  value: code,
                  label: creativeLanguages[code],
                }))}
              />
            </div>

            <div className="pt-2 border-t border-outline-variant/15 space-y-3">
              <div className="font-label-caps text-[10px] text-secondary">
                {bundle.multilingualPipelineHeading}
              </div>
              <ToggleSwitch
                label={bundle.autoTranscribeLabel}
                description={bundle.autoTranscribeDesc}
                checked={pipeline.autoTranscribe}
                onChange={(checked) =>
                  onChangeSettings({
                    multilingualPipeline: { ...pipeline, autoTranscribe: checked },
                  })
                }
              />
              <ToggleSwitch
                label={bundle.autoTranslateSubtitlesLabel}
                description={bundle.autoTranslateSubtitlesDesc}
                checked={pipeline.autoTranslateSubtitles}
                onChange={(checked) =>
                  onChangeSettings({
                    multilingualPipeline: {
                      ...pipeline,
                      autoTranslateSubtitles: checked,
                    },
                  })
                }
              />
              <ToggleSwitch
                label={bundle.preserveOriginalLyricsLabel}
                description={bundle.preserveOriginalLyricsDesc}
                checked={pipeline.preserveOriginalLyrics}
                onChange={(checked) =>
                  onChangeSettings({
                    multilingualPipeline: {
                      ...pipeline,
                      preserveOriginalLyrics: checked,
                    },
                  })
                }
              />
            </div>
          </div>
        </div>
      )}

      {category === 'canvas' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
          <h2 className="font-headline-md text-on-surface">
            {bundle.categories.video}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SelectField
              label={labels.aspectRatioLabel}
              value={settings.aspectRatio}
              onChange={(e) => onChangeSettings({ aspectRatio: e.target.value })}
              selectClassName="font-label-code-sm text-primary"
              options={SUPPORTED_ASPECT_RATIOS.map((ar) => ({ value: ar, label: ar }))}
            />
            <SelectField
              label={labels.resolutionLabel}
              value={settings.resolution}
              onChange={(e) => onChangeSettings({ resolution: e.target.value })}
              selectClassName="font-label-code-sm"
              options={RESOLUTION_OPTIONS.map((res) => ({ value: res, label: res }))}
            />
            <SelectField
              label={labels.fpsLabel}
              value={settings.fps}
              onChange={(e) => onChangeSettings({ fps: e.target.value })}
              selectClassName="font-label-code-sm text-tertiary"
              options={SETTINGS_FPS_OPTIONS.map((fps) => ({ value: fps, label: fps }))}
            />
          </div>
        </div>
      )}

      {category === 'color' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
          <h2 className="font-headline-md text-on-surface">
            {bundle.categories.color}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label={bundle.fields.colorSpace}
              value={settings.colorSpace}
              onChange={(e) => onChangeSettings({ colorSpace: e.target.value })}
              options={COLOR_SPACE_OPTIONS.map((cs) => ({ value: cs, label: cs }))}
            />
            <SelectField
              label={bundle.fields.viewingLut}
              value={settings.viewingLut}
              onChange={(e) => onChangeSettings({ viewingLut: e.target.value })}
              selectClassName="font-label-code-sm text-primary"
              options={VIEWING_LUT_OPTIONS.map((lut) => ({ value: lut, label: lut }))}
            />
          </div>
        </div>
      )}

      {category === 'export' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
          <h2 className="font-headline-md text-on-surface">
            {bundle.categories.video}
          </h2>
          <SelectField
            label={labels.defaultExportLabel}
            value={settings.defaultExportFormat}
            onChange={(e) => onChangeSettings({ defaultExportFormat: e.target.value })}
            selectClassName="font-label-code-sm text-primary"
            options={EXPORT_FORMAT_OPTIONS.map((fmt) => ({ value: fmt, label: fmt }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
              <div className="font-semibold text-on-surface">{labels.defaultExportLabel}</div>
              <div className="font-label-code-sm text-primary mt-1">
                {settings.defaultExportFormat}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
              <div className="font-semibold text-on-surface">{bundle.outputSubtitleLanguageLabel}</div>
              <div className="font-label-code-sm text-tertiary mt-1">
                {creativeLanguages[
                  settings.output_subtitle_language as keyof typeof creativeLanguages
                ] || settings.output_subtitle_language}
              </div>
            </div>
          </div>
        </div>
      )}

      {category === 'lifecycle' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
          <h2 className="font-headline-md text-on-surface">
            {bundle.categories.lifecycle}
          </h2>

          <ToggleSwitch
            label={labels.autosaveEnabled}
            description={bundle.autosaveEnabledDesc}
            checked={settings.autosaveEnabled}
            onChange={(checked) => onChangeSettings({ autosaveEnabled: checked })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TextField
              label={labels.autosaveInterval}
              type="number"
              min={15}
              max={600}
              disabled={!settings.autosaveEnabled}
              value={settings.autosaveIntervalSec}
              onChange={(e) =>
                onChangeSettings({ autosaveIntervalSec: Number(e.target.value) })
              }
              error={validationErrors.autosaveIntervalSec}
              inputClassName="font-label-code-sm disabled:opacity-50"
            />
            <TextField
              label={bundle.fields.autoArchiveDays}
              type="number"
              value={settings.autoArchiveDays}
              onChange={(e) =>
                onChangeSettings({ autoArchiveDays: Number(e.target.value) })
              }
              error={validationErrors.autoArchiveDays}
              inputClassName="font-label-code-sm"
            />
            <TextField
              label={bundle.fields.warningLeadDays}
              type="number"
              value={settings.warningLeadDays}
              onChange={(e) =>
                onChangeSettings({ warningLeadDays: Number(e.target.value) })
              }
              error={validationErrors.warningLeadDays}
              inputClassName="font-label-code-sm"
            />
          </div>

          <TextField
            label={bundle.fields.slackChannel}
            value={settings.slackChannel}
            onChange={(e) => onChangeSettings({ slackChannel: e.target.value })}
            inputClassName="font-label-code-sm text-tertiary"
          />
        </div>
      )}

      {category === 'preferences' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
          <h2 className="font-headline-md text-on-surface">{labels.userPreferencesTab}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label={bundle.languageLabel}
              value={preferences.language}
              onChange={(e) =>
                onChangePreferences({ language: e.target.value as SupportedLanguage })
              }
              options={(['en', 'fr', 'zh-CN'] as SupportedLanguage[]).map((lang) => ({
                value: lang,
                label: LANGUAGE_LABELS[lang].name,
              }))}
            />
            <SelectField
              label={bundle.fields.proxyResolution}
              value={preferences.proxyResolution}
              onChange={(e) => onChangePreferences({ proxyResolution: e.target.value })}
              options={[
                { value: 'Full Master (3840 × 1606)', label: 'Full Master (3840 × 1606)' },
                { value: 'Half (1920 × 803)', label: 'Half (1920 × 803)' },
                { value: 'Quarter Draft (960 × 401)', label: 'Quarter Draft (960 × 401)' },
              ]}
            />
            <SelectField
              label={bundle.fields.audioBuffer}
              value={preferences.audioBuffer}
              onChange={(e) => onChangePreferences({ audioBuffer: e.target.value })}
              options={[
                { value: '128 Samples (Ultra Low)', label: '128 Samples (Ultra Low)' },
                { value: '256 Samples (Low Latency)', label: '256 Samples (Low Latency)' },
                { value: '512 Samples (Render Safe)', label: '512 Samples (Render Safe)' },
              ]}
            />
            <SelectField
              label={bundle.fields.timecodeFormat}
              value={preferences.timecodeFormat}
              onChange={(e) => onChangePreferences({ timecodeFormat: e.target.value })}
              options={[
                { value: 'SMPTE Non-Drop (23.976)', label: 'SMPTE Non-Drop (23.976)' },
                { value: 'SMPTE Drop-Frame (29.97)', label: 'SMPTE Drop-Frame (29.97)' },
                { value: 'Film 24.000 True', label: 'Film 24.000 True' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToggleSwitch
              label={bundle.fields.gpuAcceleration}
              description={bundle.fields.gpuAccelerationDesc}
              checked={preferences.gpuAcceleration}
              onChange={(checked) => onChangePreferences({ gpuAcceleration: checked })}
            />
            <ToggleSwitch
              label={bundle.fields.autosaveDefault}
              description={bundle.fields.autosaveDefaultDesc}
              checked={preferences.autosaveDefault}
              onChange={(checked) => onChangePreferences({ autosaveDefault: checked })}
            />
          </div>
        </div>
      )}

      {category === 'permissions' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
            <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline-sm text-on-surface">
                    {bundle.teamSection.title}
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px]">
                    v2.4
                  </span>
                </div>
                <p className="font-body-sm text-on-surface-variant">
                  {bundle.teamSection.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="softPrimary" size="xs" onClick={onOpenExportLedger}>
                  {bundle.teamSection.exportLedgerBtn}
                </Button>
                <Button variant="softDanger" size="xs" onClick={onOpenEmergencyFailover}>
                  {bundle.teamSection.emergencyFailoverBtn}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/20 font-label-caps text-[10px] text-on-surface-variant bg-surface-container/60">
                    <th className="p-3.5">{bundle.categories.team}</th>
                    <th className="p-3.5">{bundle.teamSection.canExport}</th>
                    <th className="p-3.5">{bundle.teamSection.canApprove}</th>
                    <th className="p-3.5">{bundle.categories.security}</th>
                    <th className="p-3.5 text-right">{bundle.teamSection.editOverrideBtn}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-[12.5px]">
                  {collaborators.map((col) => (
                    <tr key={col.id} className="hover:bg-surface-container/40">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-primary/15 text-primary font-bold text-[11px] flex items-center justify-center shrink-0">
                            {col.initials}
                          </div>
                          <div>
                            <div className="font-semibold text-on-surface">{col.name}</div>
                            <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                              {col.role} • {col.accessLevel}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={
                            col.canExportMaster
                              ? 'text-tertiary font-semibold'
                              : 'text-on-surface-variant'
                          }
                        >
                          {col.canExportMaster ? commonLabels.yes : commonLabels.no}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={
                            col.canApproveCopilot
                              ? 'text-tertiary font-semibold'
                              : 'text-on-surface-variant'
                          }
                        >
                          {col.canApproveCopilot ? commonLabels.yes : commonLabels.no}
                        </span>
                      </td>
                      <td className="p-3.5 font-label-code-sm text-[11px] text-secondary">
                        {col.hardwareKeyStatus}
                      </td>
                      <td className="p-3.5 text-right">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => onEditOverride(col)}
                        >
                          {bundle.teamSection.editOverrideBtn}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-headline-sm text-on-surface">
                  {bundle.securitySection.title}
                </h3>
                <p className="font-body-sm text-on-surface-variant">
                  {bundle.securitySection.subtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={onOpenGpgVerify}>
                  {bundle.teamSection.gpgVerifyBtn}
                </Button>
                <Button variant="primary" size="sm" onClick={onOpenRegisterKey}>
                  + {bundle.securitySection.registerKeyBtn}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hardwareKeys.map((hk) => (
                <div
                  key={hk.id}
                  className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="material-symbols-outlined text-tertiary text-[22px]" aria-hidden="true">
                      vpn_key
                    </span>
                    <div className="min-w-0">
                      <div className="font-body-medium text-on-surface truncate">
                        {hk.label}
                      </div>
                      <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                        {hk.serial} • {hk.protocol}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-code-sm text-[10px] shrink-0">
                    {hk.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
