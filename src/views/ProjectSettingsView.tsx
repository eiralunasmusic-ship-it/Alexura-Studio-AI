import { useState } from 'react';
import {
  AuditExportAndGpgModals,
  CollaboratorOverrideModal,
  HardwareKeyAndFailoverModals,
  OverrideAuditLogDrawer,
} from '../components/SettingsModals';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import type { CollaboratorMember } from '../types/studio';

type SettingsCategory =
  | 'identity'
  | 'canvas'
  | 'color'
  | 'export'
  | 'lifecycle'
  | 'permissions';

const NAV_ITEMS: { id: SettingsCategory; label: string; icon: string }[] = [
  { id: 'identity', label: 'Identity & Metadata', icon: 'badge' },
  { id: 'canvas', label: 'Canvas & Timebase', icon: 'aspect_ratio' },
  { id: 'color', label: 'Color Science', icon: 'palette' },
  { id: 'export', label: 'Export & Render', icon: 'movie_edit' },
  { id: 'lifecycle', label: 'Lifecycle & Alerts', icon: 'auto_delete' },
  { id: 'permissions', label: 'Permissions & Keys', icon: 'verified_user' },
];

export function ProjectSettingsView() {
  const {
    activeProject,
    collaborators,
    hardwareKeys,
    pushToast,
    appendAuditLog,
  } = useStudio();

  const [category, setCategory] = useState<SettingsCategory>('permissions');
  const [projectTitle, setProjectTitle] = useState(activeProject.title);
  const [colorSpace, setColorSpace] = useState(activeProject.colorSpace);
  const [viewingLut, setViewingLut] = useState('Alexura_CyanNoir_v2.cube');
  const [autoArchiveDays, setAutoArchiveDays] = useState(30);
  const [warningLeadDays, setWarningLeadDays] = useState(14);
  const [slackChannel, setSlackChannel] = useState('#audio-post-alerts');
  const [autosaveSec, setAutosaveSec] = useState(60);

  // Modal states
  const [overrideMember, setOverrideMember] =
    useState<CollaboratorMember | null>(null);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [gpgModalOpen, setGpgModalOpen] = useState(false);
  const [registerKeyOpen, setRegisterKeyOpen] = useState(false);
  const [failoverOpen, setFailoverOpen] = useState(false);

  const handleSaveSettings = () => {
    appendAuditLog({
      title: 'Project Governance Configuration Saved',
      badge: `${autoArchiveDays}d Policy`,
      badgeTone: 'primary',
      collaborator: 'Elena Rostova',
      authorizer: 'Elena Rostova',
      category: 'lifecycle',
      timestamp: 'Just now',
      description: `Updated ${projectTitle} settings (${colorSpace}, ${viewingLut}, Slack ${slackChannel}).`,
      sig: 'SIG: 5c1d...8e01',
    });
    pushToast(
      'Project Settings Saved',
      `${activeProject.guid} configuration committed & signed`,
      'success'
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-primary mb-1">
            Studio Governance & Pipeline Configuration
          </div>
          <h1 className="font-headline-lg text-on-surface">
            Project Settings — {activeProject.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAuditDrawerOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary">
              history
            </span>
            <span>Audit Log Drawer</span>
          </button>
          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] cursor-pointer"
          >
            Save Configuration
          </button>
        </div>
      </div>

      {/* Main Layout: 6-Category Nav + Active Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Settings Nav */}
        <aside className="lg:col-span-3 space-y-4">
          <nav className="p-2 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-primary/15 text-primary border border-primary/35'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Reel 04 Keyframe Snapshot Card */}
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
            <div className="aspect-video relative">
              <StudioImage
                src={STUDIO_IMAGES.settingsReelSnapshot}
                alt="Reel 04 Master Snapshot"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 font-label-code-sm text-[10.5px] text-on-surface flex justify-between">
                <span>REEL 04 KEYFRAME</span>
                <span className="text-tertiary">{activeProject.guid}</span>
              </div>
            </div>
            <div className="p-3 font-label-code-sm text-[11px] text-on-surface-variant space-y-1">
              <div className="flex justify-between">
                <span>Color Space:</span>
                <span className="text-primary">{colorSpace}</span>
              </div>
              <div className="flex justify-between">
                <span>Auto-Archive:</span>
                <span className="text-secondary">{autoArchiveDays} Days</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Panel */}
        <section className="lg:col-span-9 space-y-5">
          {category === 'identity' && (
            <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
              <h2 className="font-headline-md text-on-surface">
                Identity & Production Metadata
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Master Project Title
                  </label>
                  <input
                    type="text"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13.5px] text-on-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Immutable Production GUID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={activeProject.guid}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/20 font-label-code-sm text-[13px] text-primary"
                  />
                </div>
              </div>
            </div>
          )}

          {category === 'canvas' && (
            <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
              <h2 className="font-headline-md text-on-surface">
                Canvas Geometry & SMPTE Timebase
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-label-code-sm text-[12px]">
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">ASPECT RATIO</div>
                  <div className="text-primary text-lg font-bold mt-1">
                    {activeProject.aspectRatio}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">RESOLUTION</div>
                  <div className="text-on-surface text-lg font-bold mt-1">
                    {activeProject.resolution}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">TIMEBASE</div>
                  <div className="text-tertiary text-lg font-bold mt-1">
                    {activeProject.fps}
                  </div>
                </div>
              </div>
            </div>
          )}

          {category === 'color' && (
            <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
              <h2 className="font-headline-md text-on-surface">
                Color Science & ACEScct Pipeline
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Working Color Space
                  </label>
                  <select
                    value={colorSpace}
                    onChange={(e) => setColorSpace(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface"
                  >
                    <option>ACEScct 16-bit HDR</option>
                    <option>ACEScg Linear</option>
                    <option>Rec.2020 PQ</option>
                    <option>Rec.709 Gamma 2.4</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Default Viewing Show LUT
                  </label>
                  <select
                    value={viewingLut}
                    onChange={(e) => setViewingLut(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 font-label-code-sm text-[12.5px] text-primary"
                  >
                    <option>Alexura_CyanNoir_v2.cube</option>
                    <option>Kodak_2383_D65_Print.cube</option>
                    <option>ACES_Rec709_Bypass.cube</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {category === 'export' && (
            <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
              <h2 className="font-headline-md text-on-surface">
                Master Export & Metal 3 Render Profile
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="font-semibold text-on-surface">
                    Primary Mezzanine Codec
                  </div>
                  <div className="font-label-code-sm text-primary mt-1">
                    Apple ProRes 4444 XQ (12-bit Alpha)
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="font-semibold text-on-surface">
                    Embedded Audio Bus
                  </div>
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Autosave Cadence (Sec)
                  </label>
                  <input
                    type="number"
                    value={autosaveSec}
                    onChange={(e) => setAutosaveSec(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-on-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Inactivity Auto-Archive (Days)
                  </label>
                  <input
                    type="number"
                    value={autoArchiveDays}
                    onChange={(e) => setAutoArchiveDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-on-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Warning Lead-Time (Days)
                  </label>
                  <input
                    type="number"
                    value={warningLeadDays}
                    onChange={(e) => setWarningLeadDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-on-surface"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-[10px] text-on-surface-variant">
                  Slack / Pipeline Alert Channel
                </label>
                <input
                  type="text"
                  value={slackChannel}
                  onChange={(e) => setSlackChannel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-tertiary"
                />
              </div>
            </div>
          )}

          {category === 'permissions' && (
            <div className="space-y-5">
              {/* Role-Based Permissions Matrix v2.4 */}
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
                    <button
                      type="button"
                      onClick={() => setExportModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-[12px] font-medium cursor-pointer"
                    >
                      Export Audit Ledger
                    </button>
                    <button
                      type="button"
                      onClick={() => setFailoverOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-error-container/30 hover:bg-error-container/50 text-error text-[12px] font-medium cursor-pointer"
                    >
                      Emergency Failover
                    </button>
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
                                <div className="font-semibold text-on-surface">
                                  {col.name}
                                </div>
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
                            <button
                              type="button"
                              onClick={() => setOverrideMember(col)}
                              className="px-3 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-[11.5px] font-medium cursor-pointer"
                            >
                              Edit Override
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Hardware Security Keys Panel */}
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
                    <button
                      type="button"
                      onClick={() => setGpgModalOpen(true)}
                      className="px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-tertiary text-[12px] font-medium cursor-pointer"
                    >
                      Offline GPG Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegisterKeyOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-primary text-on-primary font-semibold text-[12.5px] cursor-pointer"
                    >
                      + Register Backup Key
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {hardwareKeys.map((hk) => (
                    <div
                      key={hk.id}
                      className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="material-symbols-outlined text-tertiary text-[22px]">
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
      </div>

      {/* All Interactive Modals & Drawers */}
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
