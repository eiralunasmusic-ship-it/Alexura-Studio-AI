import { useEffect, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { formatMessage } from '../i18n/translations';
import type { CollaboratorMember } from '../types/studio';
import { formatLocalizedTimestamp, formatNumber } from '../utils/format';

interface OverrideModalProps {
  member: CollaboratorMember | null;
  onClose: () => void;
}

export function CollaboratorOverrideModal({ member, onClose }: OverrideModalProps) {
  const { currentUser, updateCollaborator, appendAuditLog, pushToast, t } = useStudio();
  const [accessLevel, setAccessLevel] = useState<CollaboratorMember['accessLevel']>(
    member?.accessLevel || 'Lead Editor'
  );
  const [canExportMaster, setCanExportMaster] = useState(
    member?.canExportMaster ?? true
  );
  const [canApproveCopilot, setCanApproveCopilot] = useState(
    member?.canApproveCopilot ?? true
  );
  const [canArchive, setCanArchive] = useState(member?.canArchive ?? false);
  const [justification, setJustification] = useState(
    'Reel 04 DI delivery authorization'
  );

  useEffect(() => {
    if (!member) return;
    setAccessLevel(member.accessLevel);
    setCanExportMaster(member.canExportMaster);
    setCanApproveCopilot(member.canApproveCopilot);
    setCanArchive(member.canArchive);
  }, [member]);

  useEffect(() => {
    if (!member) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, onClose]);

  if (!member) return null;

  const saveOverride = () => {
    updateCollaborator(member.id, {
      accessLevel,
      canExportMaster,
      canApproveCopilot,
      canArchive,
    });
    appendAuditLog({
      title: `${t.governanceModals.overrideTitle} — ${member.name}`,
      badge: accessLevel,
      badgeTone: 'primary',
      collaborator: member.name,
      authorizer: currentUser.name,
      category: 'override',
      timestamp: new Date().toISOString(),
      description: `${justification}. Export=${canExportMaster ? 'YES' : 'NO'}, Copilot=${canApproveCopilot ? 'YES' : 'NO'}, Vault=${canArchive ? 'YES' : 'NO'}.`,
      sig: 'SIG: 4f1a...99c2',
    });
    pushToast(
      t.toasts.overrideUpdatedTitle,
      `${member.name} → ${accessLevel}`,
      'success'
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.governanceModals.overrideTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-low border border-primary/35 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-headline-sm text-on-surface truncate">
              {t.governanceModals.overrideTitle}
            </h2>
            <p className="font-label-code-sm text-[11px] text-primary truncate">
              {formatMessage(t.governanceModals.overrideSubtitle, { name: member.name })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              {t.governanceModals.accessRoleLabel}
            </label>
            <select
              value={accessLevel}
              onChange={(e) =>
                setAccessLevel(e.target.value as CollaboratorMember['accessLevel'])
              }
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface"
            >
              <option>Owner / Master</option>
              <option>Lead Editor</option>
              <option>Colorist</option>
              <option>Audio Mixer</option>
              <option>Reviewer</option>
            </select>
          </div>

          <div className="space-y-2">
            {[
              {
                label: t.governanceModals.allowExportLabel,
                val: canExportMaster,
                set: setCanExportMaster,
              },
              {
                label: t.governanceModals.allowCopilotLabel,
                val: canApproveCopilot,
                set: setCanApproveCopilot,
              },
              {
                label: t.governanceModals.allowArchiveLabel,
                val: canArchive,
                set: setCanArchive,
              },
            ].map((perm) => (
              <label
                key={perm.label}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer"
              >
                <span className="text-[13px] text-on-surface">{perm.label}</span>
                <input
                  type="checkbox"
                  checked={perm.val}
                  onChange={(e) => perm.set(e.target.checked)}
                  className="w-4 h-4 accent-primary shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Audit Note
            </label>
            <input
              type="text"
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[13px] cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={saveOverride}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[13px] cursor-pointer"
          >
            {t.governanceModals.commitRoleBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OverrideAuditLogDrawer({
  open,
  onClose,
  onOpenExport,
  onOpenGpg,
}: {
  open: boolean;
  onClose: () => void;
  onOpenExport: () => void;
  onOpenGpg: () => void;
}) {
  const { auditLogs, language, t } = useStudio();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'override' | 'routing' | 'lifecycle' | 'governance'>('all');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = auditLogs.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.collaborator.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-surface-container-lowest/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.governanceModals.auditLedgerTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-surface-container-low border-l border-outline-variant/30 flex flex-col shadow-2xl">
        <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-headline-sm text-on-surface truncate">
              {t.governanceModals.auditLedgerTitle}
            </h2>
            <p className="font-label-code-sm text-[11px] text-tertiary truncate">
              ALX-AUDIT-2025-0894 • {formatNumber(filtered.length, language)} / {formatNumber(auditLogs.length, language)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Filter Controls */}
        <div className="p-4 border-b border-outline-variant/20 space-y-3 bg-surface-container-low">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.library.searchPlaceholder}
            className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'override', 'routing', 'lifecycle', 'governance'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-label-code-sm text-[10.5px] uppercase cursor-pointer ${
                    category === cat
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {cat === 'all' ? t.common.all : cat}
                </button>
              )
            )}
          </div>
        </div>

        {/* Timeline Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-headline-sm text-[13px] text-on-surface">
                    {item.title}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-label-code-sm text-[10px]">
                    {item.badge}
                  </span>
                </div>
                <span className="font-label-code-sm text-[10.5px] text-on-surface-variant shrink-0">
                  {formatLocalizedTimestamp(item.timestamp, language)}
                </span>
              </div>
              <p className="font-body-sm text-on-surface-variant">{item.description}</p>
              <div className="flex items-center justify-between font-label-code-sm text-[10.5px] text-on-surface-variant pt-1 border-t border-outline-variant/15 gap-2">
                <span className="truncate">
                  <strong className="text-on-surface">{item.collaborator}</strong> •{' '}
                  <span className="text-primary">{item.authorizer}</span>
                </span>
                <span className="text-tertiary shrink-0">{item.sig} ✓</span>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenGpg}
            className="px-3.5 py-2 rounded-lg bg-surface-container-high text-tertiary font-label-code-sm text-[11.5px] flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">terminal</span>
            <span>{t.settings.teamSection.gpgVerifyBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] cursor-pointer"
          >
            {t.governanceModals.downloadJsonBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AuditExportAndGpgModals({
  exportOpen,
  onCloseExport,
  gpgOpen,
  onCloseGpg,
  onOpenEmergency,
}: {
  exportOpen: boolean;
  onCloseExport: () => void;
  gpgOpen: boolean;
  onCloseGpg: () => void;
  onOpenEmergency: () => void;
}) {
  const { activeProject, pushToast, t } = useStudio();
  const [format, setFormat] = useState<'json' | 'csv'>('json');

  useEffect(() => {
    if (!exportOpen && !gpgOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exportOpen) onCloseExport();
        if (gpgOpen) onCloseGpg();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, gpgOpen, onCloseExport, onCloseGpg]);

  const jsonPreview = `{
  "$schema": "https://alexura.cinema/schemas/audit-v2.json",
  "project_guid": "${activeProject.guid}",
  "ledger_sequence": "ALX-AUDIT-2025-0894",
  "merkle_root": "7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1f",
  "signature_chain": ["0x882AC014", "0x9A2F4D81"]
}`;

  const csvPreview = `Sequence_ID,Timestamp_UTC,Category,Target,Authorizer,Digital_Sig
ALX-0894-01,2025-10-24T14:08Z,Vault Freeze,Marcus Vance,Elena Rostova,9a2f4d81
ALX-0894-02,2025-10-23T18:42Z,Routing,Sarah Lin,Marcus Vance,3b1c90e4`;

  return (
    <>
      {exportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.governanceModals.auditLedgerTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseExport();
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-surface-container-low border border-primary/35 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline-sm text-on-surface truncate">
                  {t.governanceModals.auditLedgerTitle}
                </h2>
                <p className="font-label-code-sm text-[11px] text-primary truncate">
                  {activeProject.guid} • ALX-AUDIT-2025-0894
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseExport}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormat('json')}
                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                    format === 'json'
                      ? 'bg-primary/15 border-primary/45 text-primary'
                      : 'bg-surface-container border-outline-variant/20 text-on-surface-variant'
                  }`}
                >
                  <div className="font-headline-sm text-[13px]">RFC 7159 JSON-LD</div>
                  <div className="font-label-code-sm text-[10.5px] mt-0.5">
                    Merkle + X.509
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('csv')}
                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                    format === 'csv'
                      ? 'bg-primary/15 border-primary/45 text-primary'
                      : 'bg-surface-container border-outline-variant/20 text-on-surface-variant'
                  }`}
                >
                  <div className="font-headline-sm text-[13px]">RFC 4180 CSV</div>
                  <div className="font-label-code-sm text-[10.5px] mt-0.5">
                    CSV Ledger
                  </div>
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/25 font-mono text-[11px] text-tertiary overflow-x-auto">
                {format === 'json' ? jsonPreview : csvPreview}
              </pre>
            </div>

            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onCloseExport();
                  onOpenEmergency();
                }}
                className="px-3 py-2 rounded-lg bg-error-container/30 text-error text-[12px] font-medium cursor-pointer"
              >
                {t.settings.teamSection.emergencyFailoverBtn}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCloseExport}
                  className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[12.5px] cursor-pointer"
                >
                  {t.common.close}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const content = format === 'json' ? jsonPreview : csvPreview;
                    const filename = `${activeProject.slug || 'alexura'}_audit.${format}`;
                    try {
                      const blob = new Blob([content], {
                        type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = filename;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                    } catch {
                      // fallback in non-DOM test environments
                    }
                    onCloseExport();
                    pushToast(
                      t.toasts.auditExportedTitle,
                      filename,
                      'success'
                    );
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] cursor-pointer"
                >
                  {t.governanceModals.downloadJsonBtn} (.{format})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {gpgOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.governanceModals.gpgTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseGpg();
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-surface-container-lowest border border-tertiary/40 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-tertiary shrink-0">
                  terminal
                </span>
                <div className="min-w-0">
                  <h2 className="font-headline-sm text-on-surface truncate">
                    {t.governanceModals.gpgTitle}
                  </h2>
                  <p className="font-label-code-sm text-[11px] text-tertiary truncate">
                    {t.governanceModals.gpgSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseGpg}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-surface-container-low border border-primary/30 font-mono text-[12px] text-primary flex items-center justify-between gap-2">
                <code className="truncate">
                  $ gpg --verify alexura_audit_log.jsonld.asc alexura_audit_log.jsonld
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(
                        'gpg --verify alexura_audit_log.jsonld.asc alexura_audit_log.jsonld'
                      )
                      .catch(() => {});
                    pushToast(t.common.copied, 'gpg --verify', 'info');
                  }}
                  className="px-2.5 py-1 rounded bg-surface-container-high text-primary text-[11px] shrink-0 cursor-pointer"
                >
                  {t.common.copy}
                </button>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-tertiary/15 border border-tertiary/30 text-tertiary font-label-code-sm text-[11px] inline-block">
                {t.governanceModals.gpgSignatureValid}
              </div>

              <pre className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 font-mono text-[11px] leading-relaxed text-on-surface overflow-x-auto">
{`gpg: Signature made Mon 19 May 2025 14:22:04 UTC
gpg:                using EDDSA-SK key 0x9D4E2A8C4199F0B2
gpg: Good signature from "Elena Rostova <elena@alexura.cinema>" [ultimate]
gpg: Note: Hardware token FIDO2/Ed25519-SK presence verified (YubiKey 5C NFC)`}
              </pre>
            </div>

            <div className="px-5 py-3.5 bg-surface-container-low border-t border-outline-variant/20 flex justify-end">
              <button
                type="button"
                onClick={onCloseGpg}
                className="px-5 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[13px] cursor-pointer"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function HardwareKeyAndFailoverModals({
  registerOpen,
  onCloseRegister,
  failoverOpen,
  onCloseFailover,
}: {
  registerOpen: boolean;
  onCloseRegister: () => void;
  failoverOpen: boolean;
  onCloseFailover: () => void;
}) {
  const { currentUser, addHardwareKey, appendAuditLog, pushToast, t, language } = useStudio();
  const [step, setStep] = useState(1);
  const [keyLabel, setKeyLabel] = useState('YubiKey 5C Titanium (Backup)');
  const [touchConfirmed, setTouchConfirmed] = useState(false);

  useEffect(() => {
    if (!registerOpen && !failoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (registerOpen) onCloseRegister();
        if (failoverOpen) onCloseFailover();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerOpen, failoverOpen, onCloseRegister, onCloseFailover]);

  const completeRegistration = () => {
    addHardwareKey({
      label: keyLabel,
      serial: `YK-${Math.floor(1000 + Math.random() * 8999)}-7741`,
      protocol: 'FIDO2 / Ed25519-SK',
      status: 'Backup Verified',
    });
    appendAuditLog({
      title: t.governanceModals.registerKeyTitle,
      badge: 'FIDO2',
      badgeTone: 'tertiary',
      collaborator: currentUser.name,
      authorizer: 'Hardware Enclave',
      category: 'governance',
      timestamp: new Date().toISOString(),
      description: `${keyLabel}`,
      sig: 'SIG: 7741...f902',
    });
    pushToast(t.toasts.keyRegisteredTitle, keyLabel, 'success');
    setStep(1);
    setTouchConfirmed(false);
    onCloseRegister();
  };

  const executeFailover = () => {
    appendAuditLog({
      title: t.governanceModals.failoverTitle,
      badge: 'YubiKey Nano YK-8821',
      badgeTone: 'error',
      collaborator: currentUser.name,
      authorizer: 'Marcus Vance',
      category: 'lifecycle',
      timestamp: new Date().toISOString(),
      description: 'YubiKey 5 Nano co-signed failover.',
      sig: 'SIG: 8821...4402',
    });
    pushToast(t.toasts.failoverExecutedTitle, 'YK-8821-4402', 'success');
    onCloseFailover();
  };

  return (
    <>
      {registerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.governanceModals.registerKeyTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseRegister();
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-primary/40 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline-sm text-on-surface truncate">
                  {t.governanceModals.registerKeyTitle}
                </h2>
                <p className="font-label-code-sm text-[11px] text-primary">
                  {formatMessage(t.onboarding.stepOf, {
                    current: formatNumber(step, language),
                    total: formatNumber(3, language),
                  })}{' '}
                  • FIDO2 / WebAuthn
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseRegister}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              {step === 1 && (
                <div className="space-y-3 text-center py-2">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[30px]">
                      usb
                    </span>
                  </div>
                  <div className="font-headline-sm text-on-surface">
                    FIDO2 CTAP 2.1
                  </div>
                  <p className="font-body-sm text-on-surface-variant">
                    {t.governanceModals.registerKeySubtitle}
                  </p>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3 text-center py-2">
                  <button
                    type="button"
                    onClick={() => setTouchConfirmed(true)}
                    className={`w-16 h-16 mx-auto rounded-full border-2 flex items-center justify-center cursor-pointer transition-all ${
                      touchConfirmed
                        ? 'bg-tertiary/20 border-tertiary text-tertiary'
                        : 'bg-secondary/15 border-secondary text-secondary animate-pulse'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[30px]">
                      fingerprint
                    </span>
                  </button>
                  <div className="font-headline-sm text-on-surface">
                    {touchConfirmed ? '✓ FIDO2' : 'FIDO2 Touch'}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-2">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    {t.governanceModals.keyNicknameLabel}
                  </label>
                  <input
                    type="text"
                    value={keyLabel}
                    placeholder={t.governanceModals.keyNicknamePlaceholder}
                    onChange={(e) => setKeyLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-between">
              <button
                type="button"
                onClick={onCloseRegister}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[12.5px] cursor-pointer"
              >
                {t.common.cancel}
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  disabled={step === 2 && !touchConfirmed}
                  onClick={() => setStep((s) => s + 1)}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] disabled:opacity-40 cursor-pointer"
                >
                  {t.common.next} →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={completeRegistration}
                  className="px-4 py-2 rounded-lg bg-tertiary text-on-tertiary font-semibold text-[12.5px] cursor-pointer"
                >
                  {t.governanceModals.registerKeyBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {failoverOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.governanceModals.failoverTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseFailover();
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-error/45 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-error-container/20 border-b border-outline-variant/20 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline-sm text-error truncate">
                  {t.governanceModals.failoverTitle}
                </h2>
                <p className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
                  {t.governanceModals.failoverSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseFailover}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="font-body-sm text-on-surface-variant">
                {t.governanceModals.failoverWarning}
              </p>
              <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 font-label-code-sm text-[11px] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">PIV 9c / OpenPGP</span>
                  <span className="text-secondary">YK-8821-4402</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Quorum</span>
                  <span className="text-tertiary">Marcus Vance</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Merkle</span>
                  <span className="text-primary">7f83b1657ff1fc53...</span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-between gap-2">
              <button
                type="button"
                onClick={onCloseFailover}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[12.5px] cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={executeFailover}
                className="px-4 py-2 rounded-lg bg-error text-on-error font-semibold text-[12.5px] cursor-pointer"
              >
                {t.governanceModals.failoverExecuteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
