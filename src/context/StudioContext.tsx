import React, { createContext, useContext, useState } from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_COLLABORATORS,
  INITIAL_COPILOT_MESSAGES,
  INITIAL_HARDWARE_KEYS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PROJECTS,
  INITIAL_RENDER_JOBS,
  INITIAL_TIMELINE_CUES,
  STUDIO_IMAGES,
} from '../data/studioMockData';
import type {
  AuditLogEntry,
  CollaboratorMember,
  CopilotMessage,
  HardwareKeyDevice,
  MediaAsset,
  RenderJob,
  ScreenId,
  StudioProject,
  TimelineCue,
  ToastNotification,
} from '../types/studio';

interface NewProjectInput {
  title: string;
  slug: string;
  language: string;
  seed: number;
  audioTrack: string;
  bpm: number;
  duration: string;
  paradigm: StudioProject['paradigm'];
  aspectRatio: string;
  resolution: string;
  fps: string;
}

interface StudioContextValue {
  screen: ScreenId;
  setScreen: (s: ScreenId) => void;
  isAuthenticated: boolean;
  signIn: (target?: ScreenId) => void;
  signOut: () => void;
  projects: StudioProject[];
  activeProjectId: string;
  activeProject: StudioProject;
  setActiveProjectId: (id: string) => void;
  createProject: (input: NewProjectInput) => StudioProject;
  duplicateProject: (id: string) => void;
  archiveProject: (id: string, reason?: string) => void;
  restoreProject: (id: string) => void;
  deleteProjectPermanently: (id: string) => void;
  keepProjectActive: (id: string) => void;
  batchArchiveProjects: (ids: string[]) => void;
  batchDeleteProjects: (ids: string[]) => void;
  renderJobs: RenderJob[];
  toggleRenderJobPause: (id: string) => void;
  enqueueRenderJob: (projectTitle: string, sequence: string, codec: string) => void;
  mediaAssets: MediaAsset[];
  addMediaAsset: (asset: Omit<MediaAsset, 'id' | 'createdAt'>) => void;
  fixTranscodeAsset: (id: string) => void;
  deleteMediaAsset: (id: string) => void;
  timelineCues: TimelineCue[];
  addTimelineCue: (cue: Omit<TimelineCue, 'id'>) => void;
  copilotMessages: CopilotMessage[];
  appendCopilotMessage: (msg: CopilotMessage) => void;
  setProposalDecision: (messageId: string, decision: 'approved' | 'declined') => void;
  collaborators: CollaboratorMember[];
  updateCollaborator: (id: string, patch: Partial<CollaboratorMember>) => void;
  auditLogs: AuditLogEntry[];
  appendAuditLog: (entry: Omit<AuditLogEntry, 'id'>) => void;
  hardwareKeys: HardwareKeyDevice[];
  addHardwareKey: (device: Omit<HardwareKeyDevice, 'id' | 'registeredAt'>) => void;
  neuralCredits: number;
  topUpCredits: (amount: number) => void;
  toasts: ToastNotification[];
  pushToast: (title: string, subtitle?: string, tone?: ToastNotification['tone']) => void;
  dismissToast: (id: string) => void;
  preferencesOpen: boolean;
  setPreferencesOpen: (open: boolean) => void;
  renderModalOpen: boolean;
  setRenderModalOpen: (open: boolean) => void;
  previewSheetOpen: boolean;
  setPreviewSheetOpen: (open: boolean) => void;
  activeRenderSpec: { title: string; presetLabel: string; codec: string };
  openRenderQueueWithJob: (title?: string, presetLabel?: string, codec?: string) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreen] = useState<ScreenId>('welcome');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [projects, setProjects] = useState<StudioProject[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [renderJobs, setRenderJobs] = useState<RenderJob[]>(INITIAL_RENDER_JOBS);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(INITIAL_MEDIA_ASSETS);
  const [timelineCues, setTimelineCues] = useState<TimelineCue[]>(INITIAL_TIMELINE_CUES);
  const [copilotMessages, setCopilotMessages] =
    useState<CopilotMessage[]>(INITIAL_COPILOT_MESSAGES);
  const [collaborators, setCollaborators] =
    useState<CollaboratorMember[]>(INITIAL_COLLABORATORS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [hardwareKeys, setHardwareKeys] =
    useState<HardwareKeyDevice[]>(INITIAL_HARDWARE_KEYS);
  const [neuralCredits, setNeuralCredits] = useState<number>(4850);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  const [activeRenderSpec, setActiveRenderSpec] = useState({
    title: "Neon Horizon - 4K Master",
    presetLabel: 'Cinematic 4K Master • ProRes 4444 XQ • Rec.2020 PQ',
    codec: '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB',
  });

  const pushToast = (
    title: string,
    subtitle?: string,
    tone: ToastNotification['tone'] = 'info'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ||
    projects.find((p) => p.status !== 'Archived') ||
    projects[0];

  const signIn = (target: ScreenId = 'dashboard') => {
    setIsAuthenticated(true);
    setScreen(target);
  };

  const signOut = () => {
    setIsAuthenticated(false);
    setScreen('welcome');
  };

  const createProject = (input: NewProjectInput): StudioProject => {
    const formatTag: StudioProject['formatTag'] =
      input.aspectRatio === '9:16'
        ? 'Social Vertical'
        : input.aspectRatio === '2.39:1'
          ? 'Anamorphic'
          : input.resolution.includes('4K')
            ? '4K HDR'
            : '2K DCI';

    const newProj: StudioProject = {
      id: `proj-${Date.now()}`,
      guid: `NX-${Math.floor(1000 + Math.random() * 8999)}-NEW`,
      title: input.title || 'Untitled Master Sequence',
      slug: input.slug || 'untitled-master-sequence',
      paradigm: input.paradigm,
      status: 'Active',
      formatTag,
      aspectRatio: input.aspectRatio,
      resolution: input.resolution,
      fps: input.fps,
      bpm: input.bpm,
      duration: input.duration,
      audioTrack: input.audioTrack,
      thumbnail: STUDIO_IMAGES.dashNeonHorizon,
      updatedAt: 'Just now',
      sizeGb: 12.4,
      autoArchiveDaysRemaining: 30,
      scenesCount: 8,
      colorSpace: 'ACEScct 16-bit HDR',
    };

    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setNeuralCredits((c) => Math.max(0, c - 45));
    pushToast(
      'Master Workspace Initialized',
      `${newProj.title} (${newProj.aspectRatio} • ${newProj.fps})`,
      'success'
    );
    return newProj;
  };

  const duplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const copy: StudioProject = {
      ...source,
      id: `proj-${Date.now()}`,
      guid: `NX-${Math.floor(1000 + Math.random() * 8999)}-DUP`,
      title: `${source.title} (Copy)`,
      slug: `${source.slug}-copy`,
      updatedAt: 'Just now',
      status: source.status === 'Archived' ? 'Active' : source.status,
      autoArchiveDaysRemaining: 30,
    };
    setProjects((prev) => [copy, ...prev]);
    pushToast('Project Cloned', `${copy.title} created on local NVMe scratch`, 'info');
  };

  const archiveProject = (id: string, reason?: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'Archived',
              archivedAt: 'Just now',
              archiveReason: reason || 'Manual studio archive to cold vault',
              coldVaultTier: 'Obsidian Glacier S3-Deep',
              autoArchiveDaysRemaining: undefined,
            }
          : p
      )
    );
    pushToast(
      'Moved to Cold Storage Vault',
      `${target.title} compressed (${target.sizeGb.toFixed(1)} GB reclaimed)`,
      'info'
    );
  };

  const restoreProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'Active',
              updatedAt: 'Restored just now',
              autoArchiveDaysRemaining: 30,
              archivedAt: undefined,
              archiveReason: undefined,
            }
          : p
      )
    );
    setActiveProjectId(id);
    pushToast(
      'Project Restored from Obsidian Vault',
      `${target.title} rehydrated to active NVMe timeline`,
      'success'
    );
  };

  const deleteProjectPermanently = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setProjects((prev) => prev.filter((p) => p.id !== id));
    pushToast(
      'Project Permanently Purged',
      `${target.title} erased & ${target.sizeGb.toFixed(1)} GB scratch freed`,
      'warning'
    );
  };

  const keepProjectActive = (id: string) => {
    const target = projects.find((p) => p.id === id);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, autoArchiveDaysRemaining: 30, updatedAt: 'Touched just now' }
          : p
      )
    );
    if (target) {
      pushToast(
        'Inactivity Timer Reset',
        `${target.title} extended by +30 days`,
        'success'
      );
    }
  };

  const batchArchiveProjects = (ids: string[]) => {
    if (ids.length === 0) return;
    setProjects((prev) =>
      prev.map((p) =>
        ids.includes(p.id)
          ? {
              ...p,
              status: 'Archived',
              archivedAt: 'Just now',
              archiveReason: 'Batch vault compression action',
              coldVaultTier: 'Obsidian Glacier S3-Deep',
              autoArchiveDaysRemaining: undefined,
            }
          : p
      )
    );
    pushToast(
      `Archived ${ids.length} Studio Projects`,
      'Assets moved to Obsidian Cold Storage Vault',
      'info'
    );
  };

  const batchDeleteProjects = (ids: string[]) => {
    if (ids.length === 0) return;
    setProjects((prev) => prev.filter((p) => !ids.includes(p.id)));
    pushToast(`Deleted ${ids.length} Projects`, 'Local NVMe cache reclaimed', 'warning');
  };

  const toggleRenderJobPause = (id: string) => {
    setRenderJobs((prev) =>
      prev.map((job) => {
        if (job.id !== id || job.status === 'Completed') return job;
        const nextStatus = job.status === 'Paused' ? 'Rendering' : 'Paused';
        return {
          ...job,
          status: nextStatus,
          fpsSpeed: nextStatus === 'Paused' ? 'Paused' : '18.4 fps (Metal 3)',
        };
      })
    );
  };

  const enqueueRenderJob = (projectTitle: string, sequence: string, codec: string) => {
    const job: RenderJob = {
      id: `job-${Date.now()}`,
      projectTitle,
      sequence,
      codec,
      progress: 12,
      status: 'Rendering',
      eta: '02m 15s',
      fpsSpeed: '19.8 fps (Metal 3)',
    };
    setRenderJobs((prev) => [job, ...prev]);
    setNeuralCredits((c) => Math.max(0, c - 30));
    pushToast('Render Node Dispatched', `${projectTitle} — ${sequence}`, 'success');
  };

  const openRenderQueueWithJob = (
    title?: string,
    presetLabel?: string,
    codec?: string
  ) => {
    const targetTitle = title || `${activeProject.title} - 4K Master`;
    const targetPreset =
      presetLabel || 'Cinematic 4K Master • ProRes 4444 XQ • Rec.2020 PQ';
    const targetCodec = codec || '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB';
    setActiveRenderSpec({
      title: targetTitle,
      presetLabel: targetPreset,
      codec: targetCodec,
    });
    setRenderModalOpen(true);
  };

  const addMediaAsset = (asset: Omit<MediaAsset, 'id' | 'createdAt'>) => {
    const fullAsset: MediaAsset = {
      ...asset,
      id: `asset-${Date.now()}`,
      createdAt: 'Just now',
    };
    setMediaAssets((prev) => [fullAsset, ...prev]);
    pushToast('Media Asset Ingested', `${fullAsset.name} verified & indexed`, 'success');
  };

  const fixTranscodeAsset = (id: string) => {
    setMediaAssets((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'Synced',
              errorNote: undefined,
              durationOrRes: '3840 × 1606 • 23.976p (Conformed)',
            }
          : a
      )
    );
    pushToast(
      'Frame Rate Conformed',
      'Asset re-wrapped to 23.976 FPS CFR in ACEScct pipeline',
      'success'
    );
  };

  const deleteMediaAsset = (id: string) => {
    const target = mediaAssets.find((a) => a.id === id);
    setMediaAssets((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      pushToast('Media Unlinked', `${target.name} removed from project bin`, 'info');
    }
  };

  const addTimelineCue = (cue: Omit<TimelineCue, 'id'>) => {
    setTimelineCues((prev) => [
      ...prev,
      {
        ...cue,
        id: `cue-${Date.now()}`,
      },
    ]);
  };

  const appendCopilotMessage = (msg: CopilotMessage) => {
    setCopilotMessages((prev) => [...prev, msg]);
  };

  const setProposalDecision = (
    messageId: string,
    decision: 'approved' | 'declined'
  ) => {
    setCopilotMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, proposalState: decision } : m))
    );
    const msg = copilotMessages.find((m) => m.id === messageId);
    if (decision === 'approved' && msg?.proposal) {
      addTimelineCue({
        timecode: msg.proposal.timecode,
        label: msg.proposal.title,
        cameraSpec: msg.proposal.cameraSpec,
        audioTrigger: msg.proposal.audioTrigger,
        positionPercent: 56 + (timelineCues.length % 4) * 7,
        approved: true,
      });
      setNeuralCredits((c) => Math.max(0, c - 15));
      pushToast(
        'Directorial Cue Applied to Timeline',
        `${msg.proposal.title} locked at ${msg.proposal.timecode}`,
        'success'
      );
    } else if (decision === 'declined') {
      pushToast(
        'Proposal Declined',
        'Adjust camera or color prompt in Copilot chat to refine',
        'info'
      );
    }
  };

  const updateCollaborator = (id: string, patch: Partial<CollaboratorMember>) => {
    setCollaborators((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const appendAuditLog = (entry: Omit<AuditLogEntry, 'id'>) => {
    setAuditLogs((prev) => [{ ...entry, id: `aud-${Date.now()}` }, ...prev]);
  };

  const addHardwareKey = (
    device: Omit<HardwareKeyDevice, 'id' | 'registeredAt'>
  ) => {
    setHardwareKeys((prev) => [
      ...prev,
      {
        ...device,
        id: `hk-${Date.now()}`,
        registeredAt: 'Just now',
      },
    ]);
  };

  const topUpCredits = (amount: number) => {
    setNeuralCredits((prev) => prev + amount);
    pushToast(
      'Neural Compute Credits Added',
      `+${amount.toLocaleString()} Metal 3 / Veo-4 render credits credited`,
      'success'
    );
  };

  return (
    <StudioContext.Provider
      value={{
        screen,
        setScreen,
        isAuthenticated,
        signIn,
        signOut,
        projects,
        activeProjectId,
        activeProject,
        setActiveProjectId,
        createProject,
        duplicateProject,
        archiveProject,
        restoreProject,
        deleteProjectPermanently,
        keepProjectActive,
        batchArchiveProjects,
        batchDeleteProjects,
        renderJobs,
        toggleRenderJobPause,
        enqueueRenderJob,
        mediaAssets,
        addMediaAsset,
        fixTranscodeAsset,
        deleteMediaAsset,
        timelineCues,
        addTimelineCue,
        copilotMessages,
        appendCopilotMessage,
        setProposalDecision,
        collaborators,
        updateCollaborator,
        auditLogs,
        appendAuditLog,
        hardwareKeys,
        addHardwareKey,
        neuralCredits,
        topUpCredits,
        toasts,
        pushToast,
        dismissToast,
        preferencesOpen,
        setPreferencesOpen,
        renderModalOpen,
        setRenderModalOpen,
        previewSheetOpen,
        setPreviewSheetOpen,
        activeRenderSpec,
        openRenderQueueWithJob,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
