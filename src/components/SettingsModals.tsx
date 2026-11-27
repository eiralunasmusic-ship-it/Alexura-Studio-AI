import { useState } from 'react';
import { useStudio } from '../context/StudioContext';
import type { CollaboratorMember } from '../types/studio';

interface OverrideModalProps {
  member: CollaboratorMember | null;
  onClose: () => void;
}

export function CollaboratorOverrideModal({ member, onClose }: OverrideModalProps) {
  const { updateCollaborator, appendAuditLog, pushToast } = useStudio();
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

  if (!member) return null;

  const saveOverride = () => {
    updateCollaborator(member.id, {
      accessLevel,
      canExportMaster,
      canApproveCopilot,
      canArchive,
    });
    appendAuditLog({
      title: `Permission Matrix Override — ${member.name}`,
      badge: accessLevel,
      badgeTone: 'primary',
      collaborator: member.name,
      authorizer: 'Elena Rostova',
      category: 'override',
      timestamp: 'Just now',
      description: `${justification}. Export=${canExportMaster ? 'YES' : 'NO'}, Copilot=${canApproveCopilot ? 'YES' : 'NO'}, Vault=${canArchive ? 'YES' : 'NO'}.`,
      sig: 'SIG: 4f1a...99c2',
    });
    pushToast(
      'Collaborator Permissions Updated',
      `${member.name} set to ${accessLevel} (Audit Ledger Signed)`,
      'success'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-low border border-primary/35 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between">
          <div>
            <h2 className="font-headline-sm text-on-surface">
              Collaborator Permission Override
            </h2>
            <p className="font-label-code-sm text-[11px] text-primary">
              {member.name} • {member.role}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Assigned Role Tier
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
                label: 'Master 4K ProRes / Dolby Vision Export',
                val: canExportMaster,
                set: setCanExportMaster,
              },
              {
                label: 'Approve AI Copilot Timeline Cues',
                val: canApproveCopilot,
                set: setCanApproveCopilot,
              },
              {
                label: 'Cold Vault Archive & Restore Authority',
                val: canArchive,
                set: setCanArchive,
              },
            ].map((perm) => (
              <label
                key={perm.label}
                className="flex items-center justify-between p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer"
              >
                <span className="text-[13px] text-on-surface">{perm.label}</span>
                <input
                  type="checkbox"
                  checked={perm.val}
                  onChange={(e) => perm.set(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Cryptographic Audit Justification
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
            Cancel
          </button>
          <button
            type="button"
            onClick={saveOverride}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[13px] cursor-pointer"
          >
            Sign & Apply Override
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
  const { auditLogs } = useStudio();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'override' | 'routing' | 'lifecycle' | 'governance'>('all');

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
    <div className="fixed inset-0 z-50 flex justify-end bg-surface-container-lowest/80 backdrop-blur-sm">
      <div className="w-full max-w-xl h-full bg-surface-container-low border-l border-outline-variant/30 flex flex-col shadow-2xl">
        <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between">
          <div>
            <h2 className="font-headline-sm text-on-surface">
              Permission Override & Vault Audit Ledger
            </h2>
            <p className="font-label-code-sm text-[11px] text-tertiary">
              ALX-AUDIT-2025-0894 • Showing {filtered.length} of {auditLogs.length} events
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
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
            placeholder="Search collaborator, rule, or signature..."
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
                  {cat}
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
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-headline-sm text-[13px] text-on-surface">
                    {item.title}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-label-code-sm text-[10px]">
                    {item.badge}
                  </span>
                </div>
                <span className="font-label-code-sm text-[10.5px] text-on-surface-variant shrink-0">
                  {item.timestamp}
                </span>
              </div>
              <p className="font-body-sm text-on-surface-variant">{item.description}</p>
              <div className="flex items-center justify-between font-label-code-sm text-[10.5px] text-on-surface-variant pt-1 border-t border-outline-variant/15">
                <span>
                  Target: <strong className="text-on-surface">{item.collaborator}</strong> •
                  Auth: <span className="text-primary">{item.authorizer}</span>
                </span>
                <span className="text-tertiary">{item.sig} ✓</span>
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
            <span>Offline GPG Verify</span>
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] cursor-pointer"
          >
            Export Signed Ledger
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
  const { activeProject, pushToast } = useStudio();
  const [format, setFormat] = useState<'json' | 'csv'>('json');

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-surface-container-low border border-primary/35 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-on-surface">
                  Cryptographic Audit Ledger Export
                </h2>
                <p className="font-label-code-sm text-[11px] text-primary">
                  {activeProject.guid} • ALX-AUDIT-2025-0894
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseExport}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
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
                    Includes Merkle tree & X.509 certs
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
                    Spreadsheet compliance ledger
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
                Primary Key Offline? Emergency Failover
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCloseExport}
                  className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[12.5px] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseExport();
                    pushToast(
                      `Audit Ledger Exported (${format.toUpperCase()})`,
                      `Saved NeonHorizon_AuditLedger.${format} • SHA-256 Validated`,
                      'success'
                    );
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] cursor-pointer"
                >
                  Export & Sign (.{format})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {gpgOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-surface-container-lowest border border-tertiary/40 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-tertiary">
                  terminal
                </span>
                <div>
                  <h2 className="font-headline-sm text-on-surface">
                    Offline GPG Signature Verification
                  </h2>
                  <p className="font-label-code-sm text-[11px] text-tertiary">
                    AIR-GAPPED VERIFICATION • GnuPG v2.4.4+
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseGpg}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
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
                    pushToast('GPG Command Copied', 'Ready for offline shell', 'info');
                  }}
                  className="px-2.5 py-1 rounded bg-surface-container-high text-primary text-[11px] shrink-0 cursor-pointer"
                >
                  Copy
                </button>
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
                Close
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
  const { addHardwareKey, appendAuditLog, pushToast } = useStudio();
  const [step, setStep] = useState(1);
  const [keyLabel, setKeyLabel] = useState('YubiKey 5C Titanium (Backup)');
  const [touchConfirmed, setTouchConfirmed] = useState(false);

  const completeRegistration = () => {
    addHardwareKey({
      label: keyLabel,
      serial: `YK-${Math.floor(1000 + Math.random() * 8999)}-7741`,
      protocol: 'FIDO2 / Ed25519-SK',
      status: 'Backup Verified',
    });
    appendAuditLog({
      title: 'Backup Hardware Security Key Enrolled',
      badge: 'FIDO2 Enrolled',
      badgeTone: 'tertiary',
      collaborator: 'Elena Rostova',
      authorizer: 'Hardware Enclave',
      category: 'governance',
      timestamp: 'Just now',
      description: `Registered ${keyLabel} into studio signing quorum.`,
      sig: 'SIG: 7741...f902',
    });
    pushToast('Hardware Security Key Enrolled', `${keyLabel} active`, 'success');
    setStep(1);
    setTouchConfirmed(false);
    onCloseRegister();
  };

  const executeFailover = () => {
    appendAuditLog({
      title: 'Emergency Failover Export Executed',
      badge: 'YubiKey Nano YK-8821',
      badgeTone: 'error',
      collaborator: 'Elena Rostova',
      authorizer: 'Marcus Vance',
      category: 'lifecycle',
      timestamp: 'Just now',
      description:
        'Ledger export co-signed via secondary hardware token YubiKey 5 Nano.',
      sig: 'SIG: 8821...4402',
    });
    pushToast(
      'Emergency Failover Export Succeeded',
      'Signed with Secondary YubiKey 5 Nano (YK-8821-4402)',
      'success'
    );
    onCloseFailover();
  };

  return (
    <>
      {registerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-primary/40 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-on-surface">
                  Register Backup Hardware Security Key
                </h2>
                <p className="font-label-code-sm text-[11px] text-primary">
                  Step {step} of 3 • FIDO2 / WebAuthn Enrollment
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseRegister}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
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
                    USB-C / NFC Hardware Token Detected
                  </div>
                  <p className="font-body-sm text-on-surface-variant">
                    FIDO2 CTAP 2.1 enclave ready on Port 0x04. Proceed to verify capacitive user presence.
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
                    {touchConfirmed
                      ? 'Capacitive Presence Verified ✓'
                      : 'Tap Gold Contact on Hardware Key'}
                  </div>
                  <p className="font-body-sm text-on-surface-variant">
                    Click the sensor icon above to simulate capacitive hardware key touch.
                  </p>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-2">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Hardware Key Label
                  </label>
                  <input
                    type="text"
                    value={keyLabel}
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
                Cancel
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  disabled={step === 2 && !touchConfirmed}
                  onClick={() => setStep((s) => s + 1)}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-[12.5px] disabled:opacity-40 cursor-pointer"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={completeRegistration}
                  className="px-4 py-2 rounded-lg bg-tertiary text-on-tertiary font-semibold text-[12.5px] cursor-pointer"
                >
                  Bind Hardware Key
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {failoverOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-error/45 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-error-container/20 border-b border-outline-variant/20 flex items-center justify-between">
              <div>
                <h2 className="font-headline-sm text-error">
                  Emergency Cryptographic Failover Signing
                </h2>
                <p className="font-label-code-sm text-[11px] text-on-surface-variant">
                  YubiKey 5 Nano (Serial YK-8821-4402)
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseFailover}
                className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 font-label-code-sm text-[11px] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Hardware Slot:</span>
                  <span className="text-secondary">PIV 9c / OpenPGP</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Quorum Authorizer:</span>
                  <span className="text-tertiary">Marcus Vance (Post TD)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Merkle Root:</span>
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
                Cancel Failover
              </button>
              <button
                type="button"
                onClick={executeFailover}
                className="px-4 py-2 rounded-lg bg-error text-on-error font-semibold text-[12.5px] cursor-pointer"
              >
                Simulate Touch & Authorize Export
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
