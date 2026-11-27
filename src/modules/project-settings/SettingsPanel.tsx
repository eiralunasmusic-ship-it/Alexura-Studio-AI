import { Button } from '../../components/buttons/Button';
import { ErrorState } from '../../components/feedback/ErrorState';
import { SelectField, TextField, ToggleSwitch } from '../../components/forms/FormField';
import { LANGUAGE_LABELS } from '../../i18n/translations';
import { SUPPORTED_ASPECT_RATIOS, SUPPORTED_FPS_OPTIONS } from '../../schemas/project.schema';
import {
  COLOR_SPACE_OPTIONS,
  EXPORT_FORMAT_OPTIONS,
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

export function SettingsPanel({
  category,
  projectTitle,
  projectGuid,
  settings,
  preferences,
  collaborators,
  hardwareKeys,
  labels,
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

  return (
    <section className="space-y-5">
      {errorMessages.length > 0 && (
        <ErrorState
          title="Configuration Validation Error"
          message={errorMessages.join(' ')}
        />
      )}

      {category === 'identity' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
          <h2 className="font-headline-md text-on-surface">
            Identity, Language & Production Metadata
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Master Project Title"
              value={projectTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              error={validationErrors.title}
            />
            <TextField
              label="Immutable Production GUID"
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
              options={[
                { value: 'en', label: 'English' },
                { value: 'fr', label: 'Français' },
                { value: 'zh-CN', label: '简体中文 (Simplified Chinese)' },
              ]}
            />
          </div>
        </div>
      )}

      {category === 'canvas' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
          <h2 className="font-headline-md text-on-surface">
            Canvas Geometry & SMPTE Timebase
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
              options={SUPPORTED_FPS_OPTIONS.map((fps) => ({ value: fps, label: fps }))}
            />
          </div>
        </div>
      )}

      {category === 'color' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
          <h2 className="font-headline-md text-on-surface">
            Color Science & ACEScct Pipeline
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Working Color Space"
              value={settings.colorSpace}
              onChange={(e) => onChangeSettings({ colorSpace: e.target.value })}
              options={COLOR_SPACE_OPTIONS.map((cs) => ({ value: cs, label: cs }))}
            />
            <SelectField
              label="Default Viewing Show LUT"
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
            Master Export & Metal 3 Render Profile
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
              <div className="font-semibold text-on-surface">Active Delivery Codec</div>
              <div className="font-label-code-sm text-primary mt-1">
                {settings.defaultExportFormat}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
              <div className="font-semibold text-on-surface">Embedded Audio Bus</div>
              <div className="font-label-code-sm text-tertiary mt-1">
                24-bit / 96 kHz Uncompressed PCM + Stems
              </div>
            </div>
          </div>
        </div>
      )}

      {category === 'lifecycle' && (
        <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
          <h2 className="font-headline-md text-on-surface">
            Autosave, Auto-Archive Lifecycle & Routing Channels
          </h2>

          <ToggleSwitch
            label={labels.autosaveEnabled}
            description="Periodically snapshot timeline cues & project metadata to server"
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
              label="Inactivity Auto-Archive (Days)"
              type="number"
              value={settings.autoArchiveDays}
              onChange={(e) =>
                onChangeSettings({ autoArchiveDays: Number(e.target.value) })
              }
              error={validationErrors.autoArchiveDays}
              inputClassName="font-label-code-sm"
            />
            <TextField
              label="Warning Lead-Time (Days)"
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
            label="Slack / Pipeline Alert Channel"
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
              label="Workspace UI Language"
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
              label="Timeline Proxy Resolution"
              value={preferences.proxyResolution}
              onChange={(e) => onChangePreferences({ proxyResolution: e.target.value })}
              options={[
                { value: 'Full Master (3840 × 1606)', label: 'Full Master (3840 × 1606)' },
                { value: 'Half (1920 × 803)', label: 'Half (1920 × 803)' },
                { value: 'Quarter Draft (960 × 401)', label: 'Quarter Draft (960 × 401)' },
              ]}
            />
            <SelectField
              label="CoreAudio I/O Buffer"
              value={preferences.audioBuffer}
              onChange={(e) => onChangePreferences({ audioBuffer: e.target.value })}
              options={[
                { value: '128 Samples (Ultra Low)', label: '128 Samples (Ultra Low)' },
                { value: '256 Samples (Low Latency)', label: '256 Samples (Low Latency)' },
                { value: '512 Samples (Render Safe)', label: '512 Samples (Render Safe)' },
              ]}
            />
            <SelectField
              label="SMPTE Display Standard"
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
              label="Metal 3 GPU Acceleration"
              checked={preferences.gpuAcceleration}
              onChange={(checked) => onChangePreferences({ gpuAcceleration: checked })}
            />
            <ToggleSwitch
              label="Autosave Default on New Projects"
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
                    Role-Based Permissions Matrix
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px]">
                    v2.4 QUORUM
                  </span>
                </div>
                <p className="font-body-sm text-on-surface-variant">
                  Fine-grained export, AI Copilot approval, and Cold Vault controls.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="softPrimary" size="xs" onClick={onOpenExportLedger}>
                  Export Audit Ledger
                </Button>
                <Button variant="softDanger" size="xs" onClick={onOpenEmergencyFailover}>
                  Emergency Failover
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/20 font-label-caps text-[10px] text-on-surface-variant bg-surface-container/60">
                    <th className="p-3.5">Collaborator</th>
                    <th className="p-3.5">Role Tier</th>
                    <th className="p-3.5">4K Master</th>
                    <th className="p-3.5">Copilot Cues</th>
                    <th className="p-3.5">Hardware Key</th>
                    <th className="p-3.5 text-right">Override</th>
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
                              {col.role}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-label-code-sm text-[11px] text-primary">
                        {col.accessLevel}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={
                            col.canExportMaster
                              ? 'text-tertiary font-semibold'
                              : 'text-on-surface-variant'
                          }
                        >
                          {col.canExportMaster ? 'Allowed' : 'Restricted'}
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
                          {col.canApproveCopilot ? 'Allowed' : 'View Only'}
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
                          Edit Override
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
                  Hardware FIDO2 Security Keys
                </h3>
                <p className="font-body-sm text-on-surface-variant">
                  Dual-quorum Ed25519-SK tokens required for Cold Vault unlock and audit ledger exports.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={onOpenGpgVerify}>
                  Offline GPG Verify
                </Button>
                <Button variant="primary" size="sm" onClick={onOpenRegisterKey}>
                  + Register Backup Key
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
