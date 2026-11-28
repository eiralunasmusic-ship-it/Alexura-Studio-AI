import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_COLLABORATORS,
  INITIAL_COPILOT_MESSAGES,
  INITIAL_HARDWARE_KEYS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PROJECTS,
  INITIAL_RENDER_JOBS,
  INITIAL_TIMELINE_CUES,
} from '../data/studioMockData';
import {
  detectBrowserLocale,
  formatMessage,
  getStoredLocale,
  getTranslations,
  LANGUAGE_LABELS,
  normalizeLocale,
  persistLocale,
  type TranslationBundle,
} from '../i18n/translations';
import { studioRepository } from '../repositories/apiRepository';
import type { CreateProjectDTO } from '../repositories/types';
import {
  toCanonicalMediaAsset,
  toCanonicalProject,
  toCanonicalRenderJob,
  type CanonicalMediaAsset,
  type CanonicalProject,
  type CanonicalRenderJob,
} from '../types/canonical';
import type {
  AIUsage,
  AuditLogEntry,
  AudioTrack,
  CollaboratorMember,
  CopilotMessage,
  HardwareKeyDevice,
  MediaAsset,
  Notification,
  ProjectSettings,
  RenderJob,
  ScreenId,
  StudioProject,
  SupportedLanguage,
  TimelineCue,
  ToastNotification,
  User,
  UserPreferences,
  VideoTrack,
  Workspace,
} from '../types/studio';
import { onAuthStateChanged } from 'firebase/auth';
import {
  getFirebaseClient,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../lib/firebase';
import { formatDecimal, formatNumber } from '../utils/format';

const DEFAULT_USER: User = {
  id: 'usr-elena-01',
  email: 'elena@alexura.cinema',
  name: 'Elena Rostova',
  studioName: 'Rostova Cinema Lab',
  role: 'Master Director',
  initials: 'ER',
  createdAt: new Date().toISOString(),
};

const DEFAULT_WORKSPACE: Workspace = {
  id: 'ws-rostova-01',
  name: 'Rostova Cinema Lab',
  ownerId: DEFAULT_USER.id,
  nodeRegion: 'US-WEST-04 • Metal 3',
  storageLimitGb: 2000,
  storageUsedGb: 357.9,
  creditsRemaining: 4850,
};

function createInitialPreferences(): UserPreferences {
  return {
    language: detectBrowserLocale(),
    gpuAcceleration: true,
    proxyResolution: 'Half (1920 × 803)',
    audioBuffer: '256 Samples (Low Latency)',
    timecodeFormat: 'SMPTE Non-Drop (23.976)',
    autosaveDefault: true,
  };
}

const DEFAULT_AI_USAGE: AIUsage = {
  creditsRemaining: 4850,
  creditsUsedMonthly: 1150,
  copilotRequests: 18,
  stemAnalyses: 9,
  renderPasses: 14,
  lastUpdated: new Date().toISOString(),
};

interface StudioContextValue {
  screen: ScreenId;
  setScreen: (s: ScreenId) => void;
  isAuthenticated: boolean;
  authToken: string | null;
  currentUser: User;
  workspace: Workspace;
  loadingBootstrap: boolean;
  signInWithCredentials: (
    email: string,
    password: string,
    target?: ScreenId
  ) => Promise<void>;
  registerAccount: (input: {
    email: string;
    password: string;
    name: string;
    studioName: string;
  }) => Promise<void>;
  signInDemo: (target?: ScreenId, email?: string) => Promise<void>;
  signInWithGoogle: (target?: ScreenId) => Promise<void>;
  signIn: (target?: ScreenId) => void;
  signOut: () => void;

  projects: StudioProject[];
  canonicalProjects: CanonicalProject[];
  activeProjectId: string;
  activeProject: StudioProject;
  activeCanonicalProject: CanonicalProject;
  setActiveProjectId: (id: string) => void;
  createProject: (input: CreateProjectDTO) => Promise<StudioProject>;
  renameProject: (id: string, title: string) => Promise<void>;
  updateProject: (id: string, patch: Partial<StudioProject>) => Promise<void>;
  duplicateProject: (id: string) => Promise<void>;
  archiveProject: (id: string, reason?: string) => Promise<void>;
  restoreProject: (id: string) => Promise<void>;
  deleteProjectPermanently: (id: string) => Promise<void>;
  keepProjectActive: (id: string) => Promise<void>;
  batchArchiveProjects: (ids: string[]) => Promise<void>;
  batchDeleteProjects: (ids: string[]) => Promise<void>;

  renderJobs: RenderJob[];
  canonicalRenderJobs: CanonicalRenderJob[];
  toggleRenderJobPause: (id: string) => void;
  enqueueRenderJob: (projectTitle: string, sequence: string, codec: string) => void;

  mediaAssets: MediaAsset[];
  canonicalMediaAssets: CanonicalMediaAsset[];
  audioTracks: AudioTrack[];
  videoTracks: VideoTrack[];
  uploadMediaFile: (
    file: File,
    projectId?: string,
    onProgress?: (percent: number) => void
  ) => Promise<MediaAsset>;
  replaceMediaFile: (
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<MediaAsset>;
  addMediaAsset: (asset: Omit<MediaAsset, 'id' | 'createdAt'>) => void;
  fixTranscodeAsset: (id: string) => void;
  deleteMediaAsset: (id: string) => Promise<void>;
  resolveMediaUrl: (url?: string) => string | undefined;

  projectSettingsMap: Record<string, ProjectSettings>;
  activeProjectSettings: ProjectSettings;
  saveProjectSettings: (projectId: string, settings: ProjectSettings) => Promise<void>;

  userPreferences: UserPreferences;
  saveUserPreferences: (prefs: UserPreferences) => Promise<void>;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage, options?: { silent?: boolean }) => Promise<void>;
  t: TranslationBundle;

  notifications: Notification[];
  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;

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

  aiUsage: AIUsage;
  setAiUsage: React.Dispatch<React.SetStateAction<AIUsage>>;
  neuralCredits: number;
  topUpCredits: (amount: number) => Promise<void>;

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
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(false);

  const [currentUser, setCurrentUser] = useState<User>(DEFAULT_USER);
  const [workspace, setWorkspace] = useState<Workspace>(DEFAULT_WORKSPACE);
  const [projects, setProjects] = useState<StudioProject[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [renderJobs, setRenderJobs] = useState<RenderJob[]>(INITIAL_RENDER_JOBS);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(INITIAL_MEDIA_ASSETS);
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);
  const [videoTracks, setVideoTracks] = useState<VideoTrack[]>([]);
  const [projectSettingsMap, setProjectSettingsMap] = useState<
    Record<string, ProjectSettings>
  >({});
  const [userPreferences, setUserPreferences] = useState<UserPreferences>(
    createInitialPreferences
  );
  const hasExplicitLocaleChoiceRef = useRef<boolean>(Boolean(getStoredLocale()));

  const [aiUsage, setAiUsage] = useState<AIUsage>(DEFAULT_AI_USAGE);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [timelineCues, setTimelineCues] = useState<TimelineCue[]>(INITIAL_TIMELINE_CUES);
  const [copilotMessages, setCopilotMessages] =
    useState<CopilotMessage[]>(INITIAL_COPILOT_MESSAGES);
  const [collaborators, setCollaborators] =
    useState<CollaboratorMember[]>(INITIAL_COLLABORATORS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [hardwareKeys, setHardwareKeys] =
    useState<HardwareKeyDevice[]>(INITIAL_HARDWARE_KEYS);

  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  const [activeRenderSpec, setActiveRenderSpec] = useState({
    title: 'Neon Horizon - 4K Master',
    presetLabel: 'Cinematic 4K Master • ProRes 4444 XQ • Rec.2020 PQ',
    codec: '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB',
  });

  const language = normalizeLocale(userPreferences.language);
  const t = getTranslations(language);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  useEffect(() => {
    if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return;
    let unsubscribe: (() => void) | undefined;
    try {
      const { auth, configured } = getFirebaseClient();
      if (!configured || !auth) return;
      void testFirestoreConnection();
      unsubscribe = onAuthStateChanged(auth, (fbUser) => {
        if (!fbUser) return;
        void fbUser
          .getIdToken()
          .then((idToken) => hydrateFromServer(idToken, screen === 'welcome' ? 'dashboard' : screen))
          .catch(() => {});
      });
    } catch {
      // Ignore in test environments without browser Firebase SDK support
    }
    return () => {
      unsubscribe?.();
    };
  }, []);

  const toastTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timerId of toastTimersRef.current) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current = [];
    };
  }, []);

  const pushToast = (
    title: string,
    subtitle?: string,
    tone: ToastNotification['tone'] = 'info'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, tone }]);
    const timerId = window.setTimeout(() => {
      toastTimersRef.current = toastTimersRef.current.filter((tId) => tId !== timerId);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
    toastTimersRef.current.push(timerId);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const hydrateFromServer = async (token: string, targetScreen: ScreenId) => {
    setLoadingBootstrap(true);
    studioRepository.setAuthToken(token);
    setAuthToken(token);
    try {
      const data = await studioRepository.bootstrap();
      setCurrentUser(data.user);
      setWorkspace(data.workspace);
      setProjects(data.projects);
      if (data.projects.length > 0) {
        setActiveProjectId(data.projects[0].id);
      }
      setMediaAssets(data.mediaAssets);
      setAudioTracks(data.audioTracks);
      setVideoTracks(data.videoTracks);
      setProjectSettingsMap(data.projectSettings);
      setRenderJobs(data.renderJobs);
      setAiUsage(data.aiUsage);
      setNotifications(data.notifications);

      const serverLocale = normalizeLocale(data.preferences.language);
      const localLocale = normalizeLocale(userPreferences.language);
      const resolvedLocale = hasExplicitLocaleChoiceRef.current ? localLocale : serverLocale;
      const mergedPrefs: UserPreferences = {
        ...data.preferences,
        language: resolvedLocale,
      };
      setUserPreferences(mergedPrefs);
      persistLocale(resolvedLocale);
      if (hasExplicitLocaleChoiceRef.current && localLocale !== serverLocale) {
        void studioRepository.savePreferences(mergedPrefs);
      }

      setTimelineCues(data.timelineCues);
      setCopilotMessages(data.copilotMessages);
      setCollaborators(data.collaborators);
      setAuditLogs(data.auditLogs);
      setHardwareKeys(data.hardwareKeys);
      setIsAuthenticated(true);
      setScreen(targetScreen);
    } finally {
      setLoadingBootstrap(false);
    }
  };

  const signInWithCredentials = async (
    email: string,
    password: string,
    target: ScreenId = 'dashboard'
  ) => {
    const res = await studioRepository.login(email, password);
    await hydrateFromServer(res.token, target);
  };

  const registerAccount = async (input: {
    email: string;
    password: string;
    name: string;
    studioName: string;
  }) => {
    const res = await studioRepository.register(input);
    await hydrateFromServer(res.token, 'onboarding');
  };

  const signInDemo = async (target: ScreenId = 'dashboard', email?: string) => {
    const res = await studioRepository.loginDemoWorkspace(email);
    await hydrateFromServer(res.token, target);
  };

  const signInWithGoogle = async (target: ScreenId = 'dashboard') => {
    const { idToken } = await signInWithGooglePopup();
    await studioRepository.loginWithFirebaseIdToken(idToken);
    await hydrateFromServer(idToken, target);
  };

  const signIn = (target: ScreenId = 'dashboard') => {
    void signInDemo(target);
  };

  const signOut = () => {
    void studioRepository.logout();
    void signOutFirebase().catch(() => {});
    setAuthToken(null);
    setIsAuthenticated(false);
    setScreen('welcome');
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ||
    projects.find((p) => p.status !== 'Archived') ||
    projects[0] ||
    INITIAL_PROJECTS[0];

  const activeProjectSettings: ProjectSettings = projectSettingsMap[activeProject.id] || {
    projectId: activeProject.id,
    language: normalizeLocale(activeProject.interface_locale || activeProject.language || language),
    interface_locale: normalizeLocale(
      activeProject.interface_locale || activeProject.language || language
    ),
    song_language: activeProject.song_language || 'en',
    lyrics_language: activeProject.lyrics_language || activeProject.song_language || 'en',
    output_subtitle_language:
      activeProject.output_subtitle_language || activeProject.lyrics_language || 'en',
    multilingualPipeline: {
      autoTranscribe: true,
      autoTranslateSubtitles:
        (activeProject.output_subtitle_language || 'en') !==
        (activeProject.lyrics_language || 'en'),
      preserveOriginalLyrics: true,
    },
    resolution: activeProject.resolution,
    aspectRatio: activeProject.aspectRatio,
    fps: activeProject.fps,
    colorSpace: activeProject.colorSpace,
    viewingLut: 'Alexura_CyanNoir_v2.cube',
    defaultExportFormat: activeProject.defaultExportFormat || 'ProRes 4444 XQ • 4K HDR',
    autosaveEnabled: activeProject.autosaveEnabled ?? true,
    autosaveIntervalSec: activeProject.autosaveIntervalSec ?? 60,
    autoArchiveDays: 30,
    warningLeadDays: 14,
    slackChannel: '#audio-post-alerts',
  };

  const createProject = async (input: CreateProjectDTO): Promise<StudioProject> => {
    const res = await studioRepository.createProject({
      ...input,
      interface_locale: input.interface_locale || language,
    });
    setProjects((prev) => [res.project, ...prev]);
    setWorkspace(res.workspace);
    setAiUsage(res.aiUsage);
    setActiveProjectId(res.project.id);
    pushToast(
      t.toasts.projectCreatedTitle,
      formatMessage(t.toasts.projectCreatedSub, { title: res.project.title }),
      'success'
    );
    return res.project;
  };

  const renameProject = async (id: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const updated = await studioRepository.updateProject(id, { title: clean });
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    pushToast(t.toasts.projectRenamedTitle, updated.title, 'success');
  };

  const updateProject = async (id: string, patch: Partial<StudioProject>) => {
    const updated = await studioRepository.updateProject(id, patch);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const duplicateProject = async (id: string) => {
    const copy = await studioRepository.duplicateProject(id);
    setProjects((prev) => [copy, ...prev]);
    pushToast(t.toasts.projectDuplicatedTitle, copy.title, 'info');
  };

  const archiveProject = async (id: string, reason?: string) => {
    const target = projects.find((p) => p.id === id);
    const updated = await studioRepository.archiveProject(id, reason);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    if (target) {
      pushToast(
        t.toasts.projectArchivedTitle,
        formatMessage(t.toasts.projectArchivedSub, { title: target.title }),
        'info'
      );
    }
  };

  const restoreProject = async (id: string) => {
    const updated = await studioRepository.restoreProject(id);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    setActiveProjectId(id);
    pushToast(
      t.toasts.projectRestoredTitle,
      formatMessage(t.toasts.projectRestoredSub, { title: updated.title }),
      'success'
    );
  };

  const deleteProjectPermanently = async (id: string) => {
    const target = projects.find((p) => p.id === id);
    const res = await studioRepository.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setWorkspace(res.workspace);
    if (target) {
      pushToast(
        t.toasts.projectDeletedTitle,
        formatMessage(t.toasts.projectDeletedSub, {
          title: target.title,
          size: formatDecimal(target.sizeGb, language, 1),
        }),
        'warning'
      );
    }
  };

  const keepProjectActive = async (id: string) => {
    const updated = await studioRepository.updateProject(id, {
      autoArchiveDaysRemaining: 30,
    });
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    pushToast(t.toasts.retentionResetTitle, t.toasts.retentionResetSub, 'success');
  };

  const batchArchiveProjects = async (ids: string[]) => {
    if (ids.length === 0) return;
    const res = await studioRepository.batchProjects('archive', ids);
    setProjects(res.projects);
    setWorkspace(res.workspace);
    pushToast(
      formatMessage(t.toasts.batchArchivedTitle, {
        count: formatNumber(ids.length, language),
      }),
      t.library.vaultBannerTitle,
      'info'
    );
  };

  const batchDeleteProjects = async (ids: string[]) => {
    if (ids.length === 0) return;
    const res = await studioRepository.batchProjects('delete', ids);
    setProjects(res.projects);
    setWorkspace(res.workspace);
    pushToast(
      formatMessage(t.toasts.batchDeletedTitle, {
        count: formatNumber(ids.length, language),
      }),
      undefined,
      'warning'
    );
  };

  const toggleRenderJobPause = (id: string) => {
    const target = renderJobs.find((j) => j.id === id);
    if (!target || target.status === 'Completed') return;
    const nextStatus = target.status === 'Paused' ? 'Rendering' : 'Paused';
    const nextSpeed = nextStatus === 'Paused' ? 'Paused' : '18.4 fps (Metal 3)';
    setRenderJobs((prev) =>
      prev.map((j) => (j.id === id ? { ...j, status: nextStatus, fpsSpeed: nextSpeed } : j))
    );
    void studioRepository.updateRenderJob(id, { status: nextStatus, fpsSpeed: nextSpeed });
  };

  const enqueueRenderJob = (projectTitle: string, sequence: string, codec: string) => {
    void studioRepository
      .createRenderJob({
        projectId: activeProject.id,
        projectTitle,
        sequence,
        codec,
      })
      .then((res) => {
        setRenderJobs((prev) => [res.job, ...prev]);
        setWorkspace(res.workspace);
        setAiUsage(res.aiUsage);
        pushToast(
          t.toasts.renderQueuedTitle,
          formatMessage(t.toasts.renderQueuedSub, { title: `${projectTitle} — ${sequence}` }),
          'success'
        );
      })
      .catch((err) => {
        pushToast(t.feedback.retryLabel, String(err), 'error');
      });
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

  const uploadMediaFile = async (
    file: File,
    projectId?: string,
    onProgress?: (percent: number) => void
  ): Promise<MediaAsset> => {
    const res = await studioRepository.uploadMedia(file, projectId, onProgress);
    setMediaAssets((prev) => [res.asset, ...prev]);
    setWorkspace(res.workspace);
    pushToast(
      t.toasts.mediaUploadedTitle,
      formatMessage(t.toasts.mediaUploadedSub, { name: res.asset.name }),
      'success'
    );
    return res.asset;
  };

  const replaceMediaFile = async (
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<MediaAsset> => {
    const res = await studioRepository.replaceMedia(assetId, file, onProgress);
    setMediaAssets((prev) => prev.map((a) => (a.id === assetId ? res.asset : a)));
    setWorkspace(res.workspace);
    pushToast(
      t.toasts.mediaReplacedTitle,
      formatMessage(t.toasts.mediaReplacedSub, { name: res.asset.name }),
      'success'
    );
    return res.asset;
  };

  const addMediaAsset = (asset: Omit<MediaAsset, 'id' | 'createdAt'>) => {
    const fullAsset: MediaAsset = {
      ...asset,
      id: `asset-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setMediaAssets((prev) => [fullAsset, ...prev]);
    pushToast(
      t.toasts.mediaUploadedTitle,
      formatMessage(t.toasts.mediaUploadedSub, { name: fullAsset.name }),
      'success'
    );
  };

  const fixTranscodeAsset = (id: string) => {
    const updatedSpec = '3840 × 1606 • 23.976p';
    setMediaAssets((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'Synced',
              errorNote: undefined,
              durationOrRes: updatedSpec,
            }
          : a
      )
    );
    void studioRepository.updateMedia(id, {
      status: 'Synced',
      errorNote: undefined,
      durationOrRes: updatedSpec,
    });
    pushToast(t.toasts.mediaReplacedTitle, updatedSpec, 'success');
  };

  const deleteMediaAsset = async (id: string) => {
    const target = mediaAssets.find((a) => a.id === id);
    const res = await studioRepository.deleteMedia(id);
    setMediaAssets((prev) => prev.filter((a) => a.id !== id));
    setWorkspace(res.workspace);
    if (target) {
      pushToast(t.toasts.mediaDeletedTitle, t.toasts.mediaDeletedSub, 'info');
    }
  };

  const saveProjectSettings = async (projectId: string, settings: ProjectSettings) => {
    const saved = await studioRepository.saveProjectSettings(projectId, {
      ...settings,
      interface_locale: settings.interface_locale || settings.language,
    });
    setProjectSettingsMap((prev) => ({ ...prev, [projectId]: saved }));
    const nowIso = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              language: saved.language || p.language,
              interface_locale: saved.interface_locale || saved.language || p.interface_locale,
              song_language: saved.song_language || p.song_language,
              lyrics_language: saved.lyrics_language || p.lyrics_language,
              output_subtitle_language:
                saved.output_subtitle_language || p.output_subtitle_language,
              resolution: saved.resolution || p.resolution,
              aspectRatio: saved.aspectRatio || p.aspectRatio,
              fps: saved.fps || p.fps,
              colorSpace: saved.colorSpace || p.colorSpace,
              defaultExportFormat: saved.defaultExportFormat || p.defaultExportFormat,
              autosaveEnabled: saved.autosaveEnabled ?? p.autosaveEnabled,
              autosaveIntervalSec: saved.autosaveIntervalSec ?? p.autosaveIntervalSec,
              updatedAt: 'Just now',
              updatedAtIso: nowIso,
            }
          : p
      )
    );
  };

  const saveUserPreferences = async (prefs: UserPreferences) => {
    const normalizedLang = normalizeLocale(prefs.language);
    hasExplicitLocaleChoiceRef.current = true;
    persistLocale(normalizedLang);
    const nextPrefs = { ...prefs, language: normalizedLang };
    if (isAuthenticated) {
      const saved = await studioRepository.savePreferences(nextPrefs);
      setUserPreferences({ ...saved, language: normalizedLang });
    } else {
      setUserPreferences(nextPrefs);
    }
  };

  const setLanguage = async (
    lang: SupportedLanguage,
    options?: { silent?: boolean }
  ) => {
    const normalized = normalizeLocale(lang);
    hasExplicitLocaleChoiceRef.current = true;
    persistLocale(normalized);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = normalized;
    }

    const nextPrefs = { ...userPreferences, language: normalized };
    setUserPreferences(nextPrefs);

    if (!options?.silent) {
      const bundle = getTranslations(normalized);
      pushToast(
        bundle.toasts.languageUpdatedTitle,
        formatMessage(bundle.toasts.languageUpdatedSub, {
          language: LANGUAGE_LABELS[normalized].name,
        }),
        'info'
      );
    }

    if (isAuthenticated) {
      const saved = await studioRepository.savePreferences(nextPrefs);
      setUserPreferences({ ...saved, language: normalized });
    }
  };

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (isAuthenticated) {
      await studioRepository.markNotificationRead(id);
    }
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (isAuthenticated) {
      const updated = await studioRepository.markAllNotificationsRead();
      setNotifications(updated);
    }
  };

  const dismissNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (isAuthenticated) {
      await studioRepository.deleteNotification(id);
    }
  };

  const addTimelineCue = (cue: Omit<TimelineCue, 'id'>) => {
    const optimistic: TimelineCue = { ...cue, id: `cue-${Date.now()}` };
    setTimelineCues((prev) => [...prev, optimistic]);
    if (isAuthenticated) {
      void studioRepository.addTimelineCue(cue);
    }
  };

  const appendCopilotMessage = (msg: CopilotMessage) => {
    setCopilotMessages((prev) => {
      const next = [...prev, msg];
      if (isAuthenticated) {
        void studioRepository.updateCopilotMessages(next);
      }
      return next;
    });
  };

  const setProposalDecision = (
    messageId: string,
    decision: 'approved' | 'declined'
  ) => {
    setCopilotMessages((prev) => {
      const next = prev.map((m) =>
        m.id === messageId ? { ...m, proposalState: decision } : m
      );
      if (isAuthenticated) {
        void studioRepository.updateCopilotMessages(next);
      }
      return next;
    });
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
      pushToast(
        t.toasts.copilotApprovedTitle,
        `${msg.proposal.title} • ${msg.proposal.timecode}`,
        'success'
      );
    } else if (decision === 'declined') {
      pushToast(t.toasts.copilotDeclinedTitle, t.toasts.copilotDeclinedSub, 'info');
    }
  };

  const updateCollaborator = (id: string, patch: Partial<CollaboratorMember>) => {
    setCollaborators((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
    if (isAuthenticated) {
      void studioRepository.updateCollaborator(id, patch);
    }
  };

  const appendAuditLog = (entry: Omit<AuditLogEntry, 'id'>) => {
    setAuditLogs((prev) => [{ ...entry, id: `aud-${Date.now()}` }, ...prev]);
    if (isAuthenticated) {
      void studioRepository.appendAuditLog(entry);
    }
  };

  const addHardwareKey = (
    device: Omit<HardwareKeyDevice, 'id' | 'registeredAt'>
  ) => {
    setHardwareKeys((prev) => [
      ...prev,
      {
        ...device,
        id: `hk-${Date.now()}`,
        registeredAt: new Date().toISOString(),
      },
    ]);
    if (isAuthenticated) {
      void studioRepository.addHardwareKey(device);
    }
  };

  const topUpCredits = async (amount: number) => {
    if (isAuthenticated) {
      const res = await studioRepository.topUpCredits(amount);
      setWorkspace(res.workspace);
      setAiUsage(res.aiUsage);
    } else {
      setAiUsage((prev) => ({
        ...prev,
        creditsRemaining: prev.creditsRemaining + amount,
      }));
    }
    pushToast(
      t.topbar.credits,
      `+${formatNumber(amount, language)} ${t.topbar.creditsPillSuffix}`,
      'success'
    );
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const resolveMediaUrl = (url?: string) => {
    if (!url) return undefined;
    if (!authToken || !url.startsWith('/api/media/')) return url;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}token=${encodeURIComponent(authToken)}`;
  };

  return (
    <StudioContext.Provider
      value={{
        screen,
        setScreen,
        isAuthenticated,
        authToken,
        currentUser,
        workspace,
        loadingBootstrap,
        signInWithCredentials,
        registerAccount,
        signInDemo,
        signInWithGoogle,
        signIn,
        signOut,
        projects,
        canonicalProjects: projects.map((p) =>
          toCanonicalProject(p, projectSettingsMap[p.id], currentUser.id, workspace.id)
        ),
        activeProjectId,
        activeProject,
        activeCanonicalProject: toCanonicalProject(
          activeProject,
          activeProjectSettings,
          currentUser.id,
          workspace.id
        ),
        setActiveProjectId,
        createProject,
        renameProject,
        updateProject,
        duplicateProject,
        archiveProject,
        restoreProject,
        deleteProjectPermanently,
        keepProjectActive,
        batchArchiveProjects,
        batchDeleteProjects,
        renderJobs,
        canonicalRenderJobs: renderJobs.map((j) => toCanonicalRenderJob(j, activeProject.id)),
        toggleRenderJobPause,
        enqueueRenderJob,
        mediaAssets,
        canonicalMediaAssets: mediaAssets.map((a) => toCanonicalMediaAsset(a, activeProject.id)),
        audioTracks,
        videoTracks,
        uploadMediaFile,
        replaceMediaFile,
        addMediaAsset,
        fixTranscodeAsset,
        deleteMediaAsset,
        resolveMediaUrl,
        projectSettingsMap,
        activeProjectSettings,
        saveProjectSettings,
        userPreferences,
        saveUserPreferences,
        language,
        setLanguage,
        t,
        notifications,
        unreadNotificationsCount,
        markNotificationRead,
        markAllNotificationsRead,
        dismissNotification,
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
        aiUsage,
        setAiUsage,
        neuralCredits: aiUsage.creditsRemaining,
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
