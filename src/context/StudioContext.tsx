import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_COLLABORATORS,
  INITIAL_COPILOT_MESSAGES,
  INITIAL_HARDWARE_KEYS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PROJECTS,
  INITIAL_RENDER_JOBS,
  INITIAL_SUBTITLE_CUES,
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
  subtitlesService,
  type SubtitleStreamRequest,
} from '../services/subtitles/subtitlesService';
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
  SubtitleCue,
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
  loadFirestoreSubtitles,
  signInWithGooglePopup,
  signOutFirebase,
  syncFirestoreSubtitles,
  testFirestoreConnection,
} from '../lib/firebase';
import { formatDecimal, formatNumber } from '../utils/format';
import {
  clampPlayheadPct,
  formatSmpteTimecode,
  parseDurationSeconds,
  parseFpsValue,
  stepPlayheadByFrames,
} from '../utils/timecode';
import {
  formatShortcutCombo,
  loadShortcutOverrides,
  loadShortcutsEnabled,
  mergeShortcutsWithOverrides,
  persistShortcutOverrides,
  persistShortcutsEnabled,
} from '../services/shortcuts/shortcutRegistry';
import type {
  ShortcutActionId,
  ShortcutHudEvent,
  ShortcutOverridesMap,
  StudioShortcut,
} from '../types/shortcuts';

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
  cancelRenderJob: (id: string) => void;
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
  analyzeMediaAsset: (
    assetId: string,
    options?: { force?: boolean; silent?: boolean }
  ) => Promise<MediaAsset | null>;
  batchTranscodeMediaAssets: (input: {
    assetIds: string[];
    lutProfile: string;
    targetCodec?: string;
    targetColorSpace?: string;
    projectId?: string;
  }) => Promise<MediaAsset[]>;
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
  addTimelineCue: (cue: Omit<TimelineCue, 'id'>) => TimelineCue;
  transportPlaying: boolean;
  setTransportPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  toggleTransportPlay: () => void;
  transportLoop: boolean;
  setTransportLoop: React.Dispatch<React.SetStateAction<boolean>>;
  toggleTransportLoop: () => void;
  transportPlayheadPct: number;
  setTransportPlayheadPct: React.Dispatch<React.SetStateAction<number>>;
  transportSpeed: number;
  setTransportSpeed: React.Dispatch<React.SetStateAction<number>>;
  activeTimecode: string;
  activeProjectDurationSec: number;
  activeProjectFps: number;
  stepTransportFrames: (deltaFrames: number) => void;
  jumpTransportToStart: () => void;
  jumpTransportToEnd: () => void;
  createTimelineMarkerAtPlayhead: (customLabel?: string) => TimelineCue;
  jumpToTimelineMarker: (direction: 'prev' | 'next') => TimelineCue | null;

  projectSubtitlesMap: Record<string, SubtitleCue[]>;
  activeProjectSubtitles: SubtitleCue[];
  subtitleSidebarOpen: boolean;
  setSubtitleSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setProjectSubtitles: (projectId: string, cues: SubtitleCue[]) => void;
  saveProjectSubtitles: (projectId: string, cues: SubtitleCue[]) => Promise<SubtitleCue[]>;
  streamProjectSubtitles: (
    input: SubtitleStreamRequest,
    options?: { onCue?: (cue: SubtitleCue) => void; signal?: AbortSignal }
  ) => Promise<SubtitleCue[]>;

  shortcuts: StudioShortcut[];
  shortcutsEnabled: boolean;
  setShortcutsEnabled: (enabled: boolean) => void;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  updateShortcutBinding: (
    id: ShortcutActionId,
    patch: Partial<Pick<StudioShortcut, 'key' | 'metaOrCtrl' | 'shiftKey' | 'altKey' | 'enabled'>>
  ) => void;
  resetShortcuts: () => void;
  triggerShortcutAction: (id: ShortcutActionId) => void;
  shortcutHudEvent: ShortcutHudEvent | null;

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
  const [projectSubtitlesMap, setProjectSubtitlesMap] =
    useState<Record<string, SubtitleCue[]>>(INITIAL_SUBTITLE_CUES);
  const [subtitleSidebarOpen, setSubtitleSidebarOpen] = useState(false);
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
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [transportPlaying, setTransportPlaying] = useState(false);
  const [transportLoop, setTransportLoop] = useState(true);
  const [transportPlayheadPct, setTransportPlayheadPct] = useState(37.4);
  const [transportSpeed, setTransportSpeed] = useState(1);
  const [shortcutOverrides, setShortcutOverrides] = useState<ShortcutOverridesMap>(
    loadShortcutOverrides
  );
  const [shortcutsEnabled, setShortcutsEnabledState] = useState<boolean>(loadShortcutsEnabled);
  const [shortcutHudEvent, setShortcutHudEvent] = useState<ShortcutHudEvent | null>(null);
  const [activeRenderSpec, setActiveRenderSpec] = useState({
    title: 'Neon Horizon - 4K Master',
    presetLabel: 'Cinematic 4K Master • ProRes 4444 XQ • Rec.2020 PQ',
    codec: '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB',
  });

  const shortcuts = mergeShortcutsWithOverrides(shortcutOverrides);

  const language = normalizeLocale(userPreferences.language);
  const t = getTranslations(language);

  const screenRef = useRef<ScreenId>(screen);
  const copilotMessagesRef = useRef<CopilotMessage[]>(copilotMessages);
  const timelineCuesRef = useRef<TimelineCue[]>(timelineCues);
  const transportPlayingRef = useRef<boolean>(transportPlaying);
  const transportLoopRef = useRef<boolean>(transportLoop);
  const transportPlayheadPctRef = useRef<number>(transportPlayheadPct);
  const hudTimerRef = useRef<number | null>(null);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    copilotMessagesRef.current = copilotMessages;
  }, [copilotMessages]);

  useEffect(() => {
    timelineCuesRef.current = timelineCues;
  }, [timelineCues]);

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
        const currentScreen = screenRef.current;
        void fbUser
          .getIdToken()
          .then((idToken) =>
            hydrateFromServer(idToken, currentScreen === 'welcome' ? 'dashboard' : currentScreen)
          )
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
      if (hudTimerRef.current) {
        window.clearTimeout(hudTimerRef.current);
      }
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
      if (data.projectSubtitles) {
        setProjectSubtitlesMap(data.projectSubtitles);
      }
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
    studioRepository.setAuthToken(null);
    void studioRepository.logout();
    void signOutFirebase().catch(() => {});
    setAuthToken(null);
    setIsAuthenticated(false);
    setCurrentUser(DEFAULT_USER);
    setWorkspace(DEFAULT_WORKSPACE);
    setProjects(INITIAL_PROJECTS);
    setActiveProjectId(INITIAL_PROJECTS[0].id);
    setRenderJobs(INITIAL_RENDER_JOBS);
    setMediaAssets(INITIAL_MEDIA_ASSETS);
    setAudioTracks([]);
    setVideoTracks([]);
    setProjectSettingsMap({});
    setAiUsage(DEFAULT_AI_USAGE);
    setNotifications([]);
    setTimelineCues(INITIAL_TIMELINE_CUES);
    setProjectSubtitlesMap(INITIAL_SUBTITLE_CUES);
    setSubtitleSidebarOpen(false);
    setCopilotMessages(INITIAL_COPILOT_MESSAGES);
    setCollaborators(INITIAL_COLLABORATORS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setHardwareKeys(INITIAL_HARDWARE_KEYS);
    setPreferencesOpen(false);
    setRenderModalOpen(false);
    setPreviewSheetOpen(false);
    setShortcutsModalOpen(false);
    setTransportPlaying(false);
    setScreen('welcome');
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ||
    projects.find((p) => p.status !== 'Archived') ||
    projects[0] ||
    INITIAL_PROJECTS[0];

  const activeProjectDurationSec = parseDurationSeconds(activeProject.duration);
  const activeProjectFps = parseFpsValue(activeProject.fps);
  const activeTimecode = formatSmpteTimecode(
    transportPlayheadPct,
    activeProjectDurationSec,
    activeProjectFps
  );

  useEffect(() => {
    transportPlayingRef.current = transportPlaying;
  }, [transportPlaying]);

  useEffect(() => {
    transportLoopRef.current = transportLoop;
  }, [transportLoop]);

  useEffect(() => {
    transportPlayheadPctRef.current = transportPlayheadPct;
  }, [transportPlayheadPct]);

  useEffect(() => {
    if (!transportPlaying) return;
    const pctPerTick = (0.1 * transportSpeed * 100) / Math.max(1, activeProjectDurationSec);
    const timer = window.setInterval(() => {
      setTransportPlayheadPct((prev) => {
        const next = prev + pctPerTick;
        if (next >= 100) {
          if (transportLoopRef.current) {
            return 0;
          }
          setTransportPlaying(false);
          return 100;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [transportPlaying, transportSpeed, activeProjectDurationSec]);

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
    if (input.audioAssetId) {
      setMediaAssets((prev) =>
        prev.map((a) => (a.id === input.audioAssetId ? { ...a, projectId: res.project.id } : a))
      );
    }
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
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProjectId === id) {
      const fallback = remaining.find((p) => p.status !== 'Archived') || remaining[0];
      if (fallback) {
        setActiveProjectId(fallback.id);
      }
    }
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
    if (ids.includes(activeProjectId)) {
      const fallback = res.projects.find((p) => p.status !== 'Archived') || res.projects[0];
      if (fallback) {
        setActiveProjectId(fallback.id);
      }
    }
    setWorkspace(res.workspace);
    pushToast(
      formatMessage(t.toasts.batchDeletedTitle, {
        count: formatNumber(ids.length, language),
      }),
      undefined,
      'warning'
    );
  };

  const hasActiveRenderJobs = renderJobs.some(
    (j) => j.status === 'Rendering' && j.progress < 100
  );

  useEffect(() => {
    if (!hasActiveRenderJobs || import.meta.env.MODE === 'test') return;
    const timer = window.setInterval(() => {
      setRenderJobs((prev) =>
        prev.map((j) => {
          if (j.status !== 'Rendering' || j.progress >= 100) return j;
          const nextProgress = Math.min(100, j.progress + 2);
          if (nextProgress >= 100) {
            if (isAuthenticated) {
              void studioRepository
                .updateRenderJob(j.id, {
                  status: 'Completed',
                  progress: 100,
                  eta: 'Done',
                  fpsSpeed: 'Finished',
                })
                .catch(() => {});
            }
            return {
              ...j,
              progress: 100,
              status: 'Completed',
              eta: 'Done',
              fpsSpeed: 'Finished',
            };
          }
          const remainingSec = Math.max(2, Math.round((100 - nextProgress) * 1.4));
          const mins = Math.floor(remainingSec / 60)
            .toString()
            .padStart(2, '0');
          const secs = (remainingSec % 60).toString().padStart(2, '0');
          return {
            ...j,
            progress: nextProgress,
            eta: `${mins}m ${secs}s`,
          };
        })
      );
    }, 1200);
    return () => window.clearInterval(timer);
  }, [hasActiveRenderJobs, isAuthenticated]);

  const toggleRenderJobPause = (id: string) => {
    const target = renderJobs.find((j) => j.id === id);
    if (!target || target.status === 'Completed') return;
    const nextStatus = target.status === 'Paused' ? 'Rendering' : 'Paused';
    const nextSpeed = nextStatus === 'Paused' ? 'Paused' : '18.4 fps (Metal 3)';
    setRenderJobs((prev) =>
      prev.map((j) => (j.id === id ? { ...j, status: nextStatus, fpsSpeed: nextSpeed } : j))
    );
    if (isAuthenticated) {
      void studioRepository
        .updateRenderJob(id, { status: nextStatus, fpsSpeed: nextSpeed })
        .catch(() => {});
    }
  };

  const cancelRenderJob = (id: string) => {
    const target = renderJobs.find((j) => j.id === id);
    if (!target || target.status === 'Completed') return;
    setRenderJobs((prev) => prev.filter((j) => j.id !== id));
    if (isAuthenticated) {
      void studioRepository
        .updateRenderJob(id, { status: 'Paused', eta: 'Cancelled', fpsSpeed: 'Cancelled' })
        .catch(() => {});
    }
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

  const analyzeMediaAsset = async (
    assetId: string,
    options?: { force?: boolean; silent?: boolean }
  ): Promise<MediaAsset | null> => {
    try {
      const res = await studioRepository.analyzeMedia(assetId, {
        force: options?.force,
        locale: language,
      });
      setMediaAssets((prev) => prev.map((a) => (a.id === assetId ? res.asset : a)));
      setAiUsage(res.aiUsage);
      if (!options?.silent) {
        pushToast(
          t.media.aiAnalyzedToastTitle,
          `${res.asset.colorSpace || ''} • ${(res.asset.tags || []).slice(0, 3).join(', ')}`,
          'success'
        );
      }
      return res.asset;
    } catch (err) {
      if (!options?.silent) {
        pushToast(
          t.feedback.retryLabel,
          err instanceof Error ? err.message : 'AI analysis unavailable',
          'error'
        );
      }
      return null;
    }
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
    if (isAuthenticated && typeof studioRepository.analyzeMedia === 'function') {
      void analyzeMediaAsset(res.asset.id, { silent: true, force: true });
    }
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
    if (isAuthenticated && typeof studioRepository.analyzeMedia === 'function') {
      void analyzeMediaAsset(res.asset.id, { silent: true, force: true });
    }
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
    if (isAuthenticated) {
      void studioRepository
        .updateMedia(id, {
          status: 'Synced',
          errorNote: undefined,
          durationOrRes: updatedSpec,
        })
        .catch(() => {});
    }
    pushToast(t.toasts.mediaReplacedTitle, updatedSpec, 'success');
  };

  const batchTranscodeMediaAssets = async (input: {
    assetIds: string[];
    lutProfile: string;
    targetCodec?: string;
    targetColorSpace?: string;
    projectId?: string;
  }): Promise<MediaAsset[]> => {
    const uniqueIds = Array.from(new Set(input.assetIds));
    if (uniqueIds.length === 0) return [];

    if (isAuthenticated && typeof studioRepository.batchTranscodeMedia === 'function') {
      const res = await studioRepository.batchTranscodeMedia({
        ...input,
        assetIds: uniqueIds,
        projectId: input.projectId ?? activeProject?.id,
      });
      const updatedMap = new Map(res.assets.map((a) => [a.id, a]));
      setMediaAssets((prev) => prev.map((a) => updatedMap.get(a.id) ?? a));
      setRenderJobs((prev) => [res.job, ...prev]);
      setWorkspace(res.workspace);
      setAiUsage(res.aiUsage);
      pushToast(
        t.media.batchTranscodeSuccessTitle,
        formatMessage(t.media.batchTranscodeSuccessSub, {
          count: res.processedCount,
          lut: res.lutProfile,
        }),
        'success'
      );
      return res.assets;
    }

    const nowIso = new Date().toISOString();
    const resolvedCodec = input.targetCodec || 'ProRes 4444 XQ • ACEScct';
    const resolvedColorSpace = input.targetColorSpace || 'ACEScct 16-bit HDR';
    const idSet = new Set(uniqueIds);
    const updatedList: MediaAsset[] = [];

    setMediaAssets((prev) =>
      prev.map((asset) => {
        if (!idSet.has(asset.id) || asset.category !== 'Video Plates') return asset;
        const updated: MediaAsset = {
          ...asset,
          status: 'Synced',
          errorNote: undefined,
          lutProfile: input.lutProfile,
          transcodeCodec: resolvedCodec,
          codec: `${resolvedCodec} • ${input.lutProfile}`,
          colorSpace: resolvedColorSpace,
          sampleRateOrBitdepth: resolvedColorSpace,
          lastTranscodedAt: nowIso,
        };
        updatedList.push(updated);
        return updated;
      })
    );

    pushToast(
      t.media.batchTranscodeSuccessTitle,
      formatMessage(t.media.batchTranscodeSuccessSub, {
        count: updatedList.length || uniqueIds.length,
        lut: input.lutProfile,
      }),
      'success'
    );
    return updatedList;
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

  const addTimelineCue = (cue: Omit<TimelineCue, 'id'>): TimelineCue => {
    const optimistic: TimelineCue = {
      ...cue,
      id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setTimelineCues((prev) => [...prev, optimistic]);
    if (isAuthenticated) {
      void studioRepository.addTimelineCue(cue).catch(() => {});
    }
    return optimistic;
  };

  const activeProjectSubtitles = projectSubtitlesMap[activeProject.id] ?? [];

  const setProjectSubtitles = (projectId: string, cues: SubtitleCue[]) => {
    setProjectSubtitlesMap((prev) => ({
      ...prev,
      [projectId]: cues,
    }));
  };

  const saveProjectSubtitles = async (
    projectId: string,
    cues: SubtitleCue[]
  ): Promise<SubtitleCue[]> => {
    setProjectSubtitlesMap((prev) => ({
      ...prev,
      [projectId]: cues,
    }));
    let finalCues = cues;
    if (isAuthenticated && typeof studioRepository.saveProjectSubtitles === 'function') {
      const saved = await studioRepository.saveProjectSubtitles(projectId, cues);
      setProjectSubtitlesMap((prev) => ({
        ...prev,
        [projectId]: saved,
      }));
      finalCues = saved;
    }
    const { auth } = getFirebaseClient();
    if (auth?.currentUser) {
      const targetProj = projects.find((p) => p.id === projectId);
      void syncFirestoreSubtitles(projectId, finalCues, {
        title: targetProj?.title,
        workspaceId: workspace.id,
      }).catch(() => {});
    }
    return finalCues;
  };

  useEffect(() => {
    const { auth } = getFirebaseClient();
    if (!isAuthenticated || !auth?.currentUser) return;
    let cancelled = false;
    void loadFirestoreSubtitles(activeProject.id)
      .then((cloudCues) => {
        if (!cancelled && cloudCues && cloudCues.length > 0) {
          setProjectSubtitlesMap((prev) => ({
            ...prev,
            [activeProject.id]: cloudCues,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeProject.id, isAuthenticated]);

  const streamProjectSubtitles = async (
    input: SubtitleStreamRequest,
    options?: { onCue?: (cue: SubtitleCue) => void; signal?: AbortSignal }
  ): Promise<SubtitleCue[]> => {
    const targetProjectId = input.projectId || activeProject.id;
    let firstCueReceived = false;

    const result = await subtitlesService.streamGenerateAndTranslate(
      {
        ...input,
        projectId: targetProjectId,
        bpm: input.bpm ?? activeProject.bpm,
      },
      {
        onCue: (cue) => {
          setProjectSubtitlesMap((prev) => {
            const current = firstCueReceived ? prev[targetProjectId] ?? [] : [];
            firstCueReceived = true;
            return {
              ...prev,
              [targetProjectId]: [...current, cue],
            };
          });
          options?.onCue?.(cue);
        },
        onDone: (payload) => {
          if (payload.aiUsage) {
            setAiUsage(payload.aiUsage);
          }
          if (Array.isArray(payload.cues) && payload.cues.length > 0) {
            setProjectSubtitlesMap((prev) => ({
              ...prev,
              [targetProjectId]: payload.cues,
            }));
          }
        },
      },
      options?.signal
    );

    if (result.cues.length > 0) {
      setProjectSubtitlesMap((prev) => ({
        ...prev,
        [targetProjectId]: result.cues,
      }));
      const { auth } = getFirebaseClient();
      if (auth?.currentUser) {
        const targetProj = projects.find((p) => p.id === targetProjectId);
        void syncFirestoreSubtitles(targetProjectId, result.cues, {
          title: targetProj?.title,
          workspaceId: workspace.id,
        }).catch(() => {});
      }
    }
    return result.cues;
  };

  const emitShortcutHud = (
    actionId: ShortcutActionId,
    label: string,
    detail?: string
  ) => {
    const matched = shortcuts.find((s) => s.id === actionId);
    const combo = matched ? formatShortcutCombo(matched) : '';
    setShortcutHudEvent({
      id: `hud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actionId,
      combo,
      label,
      detail,
    });
    if (hudTimerRef.current) {
      window.clearTimeout(hudTimerRef.current);
    }
    hudTimerRef.current = window.setTimeout(() => {
      setShortcutHudEvent(null);
    }, 1800);
  };

  const toggleTransportPlay = () => {
    setTransportPlaying((prev) => !prev);
  };

  const toggleTransportLoop = () => {
    setTransportLoop((prev) => !prev);
  };

  const stepTransportFrames = (deltaFrames: number) => {
    setTransportPlaying(false);
    setTransportPlayheadPct((prev) =>
      stepPlayheadByFrames(prev, deltaFrames, activeProjectDurationSec, activeProjectFps)
    );
  };

  const jumpTransportToStart = () => {
    setTransportPlayheadPct(0);
  };

  const jumpTransportToEnd = () => {
    setTransportPlaying(false);
    setTransportPlayheadPct(100);
  };

  const createTimelineMarkerAtPlayhead = (customLabel?: string): TimelineCue => {
    const pct = Number(clampPlayheadPct(transportPlayheadPctRef.current).toFixed(1));
    const tc = formatSmpteTimecode(pct, activeProjectDurationSec, activeProjectFps);
    const nextIndex = timelineCuesRef.current.length + 1;
    const label =
      customLabel?.trim() ||
      formatMessage(t.shortcuts.markerDefaultLabel, {
        count: formatNumber(nextIndex, language),
      });
    const created = addTimelineCue({
      timecode: tc,
      label,
      cameraSpec: `${activeProject.aspectRatio} • ${activeProject.fps}`,
      audioTrigger: `${formatNumber(activeProject.bpm, language)} BPM Sync`,
      positionPercent: pct,
      approved: true,
    });
    pushToast(
      t.shortcuts.markerCreatedTitle,
      formatMessage(t.shortcuts.markerCreatedSub, { timecode: tc }),
      'success'
    );
    return created;
  };

  const jumpToTimelineMarker = (direction: 'prev' | 'next'): TimelineCue | null => {
    const sorted = [...timelineCuesRef.current].sort(
      (a, b) => a.positionPercent - b.positionPercent
    );
    const current = transportPlayheadPctRef.current;
    const target =
      direction === 'next'
        ? sorted.find((c) => c.positionPercent > current + 0.4)
        : [...sorted].reverse().find((c) => c.positionPercent < current - 0.4);

    if (!target) {
      pushToast(t.shortcuts.noMarkerTitle, undefined, 'info');
      return null;
    }
    setTransportPlayheadPct(clampPlayheadPct(target.positionPercent));
    return target;
  };

  const setShortcutsEnabled = (enabled: boolean) => {
    setShortcutsEnabledState(enabled);
    persistShortcutsEnabled(enabled);
  };

  const updateShortcutBinding = (
    id: ShortcutActionId,
    patch: Partial<Pick<StudioShortcut, 'key' | 'metaOrCtrl' | 'shiftKey' | 'altKey' | 'enabled'>>
  ) => {
    setShortcutOverrides((prev) => {
      const next: ShortcutOverridesMap = {
        ...prev,
        [id]: {
          ...prev[id],
          ...patch,
        },
      };
      persistShortcutOverrides(next);
      return next;
    });
  };

  const resetShortcuts = () => {
    setShortcutOverrides({});
    persistShortcutOverrides({});
    setShortcutsEnabled(true);
    pushToast(t.shortcuts.resetToastTitle, t.shortcuts.resetToastSub, 'success');
  };

  const triggerShortcutAction = (actionId: ShortcutActionId) => {
    switch (actionId) {
      case 'transport-togglePlay': {
        const nextPlaying = !transportPlayingRef.current;
        setTransportPlaying(nextPlaying);
        emitShortcutHud(
          actionId,
          nextPlaying ? t.shortcuts.playHudLabel : t.shortcuts.pauseHudLabel,
          activeTimecode
        );
        break;
      }
      case 'transport-stepBackward':
      case 'transport-stepBackwardLarge': {
        const delta = actionId === 'transport-stepBackwardLarge' ? -10 : -1;
        setTransportPlaying(false);
        const nextPct = stepPlayheadByFrames(
          transportPlayheadPctRef.current,
          delta,
          activeProjectDurationSec,
          activeProjectFps
        );
        setTransportPlayheadPct(nextPct);
        const nextTc = formatSmpteTimecode(
          nextPct,
          activeProjectDurationSec,
          activeProjectFps
        );
        emitShortcutHud(
          actionId,
          formatMessage(t.shortcuts.stepFramesLabel, { delta: `${delta}F` }),
          nextTc
        );
        break;
      }
      case 'transport-stepForward':
      case 'transport-stepForwardLarge': {
        const delta = actionId === 'transport-stepForwardLarge' ? 10 : 1;
        setTransportPlaying(false);
        const nextPct = stepPlayheadByFrames(
          transportPlayheadPctRef.current,
          delta,
          activeProjectDurationSec,
          activeProjectFps
        );
        setTransportPlayheadPct(nextPct);
        const nextTc = formatSmpteTimecode(
          nextPct,
          activeProjectDurationSec,
          activeProjectFps
        );
        emitShortcutHud(
          actionId,
          formatMessage(t.shortcuts.stepFramesLabel, { delta: `+${delta}F` }),
          nextTc
        );
        break;
      }
      case 'transport-jumpStart':
        jumpTransportToStart();
        emitShortcutHud(actionId, t.shortcuts.jumpStartHudLabel, '00:00:00:00');
        break;
      case 'transport-jumpEnd':
        jumpTransportToEnd();
        emitShortcutHud(
          actionId,
          t.shortcuts.jumpEndHudLabel,
          formatSmpteTimecode(100, activeProjectDurationSec, activeProjectFps)
        );
        break;
      case 'transport-toggleLoop': {
        const nextLoop = !transportLoopRef.current;
        setTransportLoop(nextLoop);
        emitShortcutHud(
          actionId,
          nextLoop ? t.shortcuts.loopOnHudLabel : t.shortcuts.loopOffHudLabel
        );
        break;
      }
      case 'timeline-addMarker': {
        const created = createTimelineMarkerAtPlayhead();
        emitShortcutHud(actionId, t.shortcuts.markerCreatedTitle, created.timecode);
        break;
      }
      case 'timeline-prevMarker': {
        const target = jumpToTimelineMarker('prev');
        if (target) {
          emitShortcutHud(actionId, t.shortcuts.markerJumpedTitle, `${target.label} • ${target.timecode}`);
        }
        break;
      }
      case 'timeline-nextMarker': {
        const target = jumpToTimelineMarker('next');
        if (target) {
          emitShortcutHud(actionId, t.shortcuts.markerJumpedTitle, `${target.label} • ${target.timecode}`);
        }
        break;
      }
      case 'studio-openRenderQueue':
        setRenderModalOpen(true);
        break;
      case 'studio-openShortcuts':
        setShortcutsModalOpen((open) => !open);
        break;
    }
  };

  const appendCopilotMessage = (msg: CopilotMessage) => {
    setCopilotMessages((prev) => {
      const next = [...prev, msg];
      if (isAuthenticated) {
        void studioRepository.updateCopilotMessages(next).catch(() => {});
      }
      return next;
    });
  };

  const setProposalDecision = (
    messageId: string,
    decision: 'approved' | 'declined'
  ) => {
    const matchedMsg = copilotMessagesRef.current.find((m) => m.id === messageId);
    setCopilotMessages((prev) => {
      const next = prev.map((m) =>
        m.id === messageId ? { ...m, proposalState: decision } : m
      );
      if (isAuthenticated) {
        void studioRepository.updateCopilotMessages(next).catch(() => {});
      }
      return next;
    });
    if (decision === 'approved' && matchedMsg?.proposal) {
      addTimelineCue({
        timecode: matchedMsg.proposal.timecode,
        label: matchedMsg.proposal.title,
        cameraSpec: matchedMsg.proposal.cameraSpec,
        audioTrigger: matchedMsg.proposal.audioTrigger,
        positionPercent: 56 + (timelineCuesRef.current.length % 4) * 7,
        approved: true,
      });
      pushToast(
        t.toasts.copilotApprovedTitle,
        `${matchedMsg.proposal.title} • ${matchedMsg.proposal.timecode}`,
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
      void studioRepository.updateCollaborator(id, patch).catch(() => {});
    }
  };

  const appendAuditLog = (entry: Omit<AuditLogEntry, 'id'>) => {
    setAuditLogs((prev) => [{ ...entry, id: `aud-${Date.now()}` }, ...prev]);
    if (isAuthenticated) {
      void studioRepository.appendAuditLog(entry).catch(() => {});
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
      void studioRepository.addHardwareKey(device).catch(() => {});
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
        cancelRenderJob,
        enqueueRenderJob,
        mediaAssets,
        canonicalMediaAssets: mediaAssets.map((a) => toCanonicalMediaAsset(a, activeProject.id)),
        audioTracks,
        videoTracks,
        uploadMediaFile,
        replaceMediaFile,
        analyzeMediaAsset,
        batchTranscodeMediaAssets,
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
        projectSubtitlesMap,
        activeProjectSubtitles,
        subtitleSidebarOpen,
        setSubtitleSidebarOpen,
        setProjectSubtitles,
        saveProjectSubtitles,
        streamProjectSubtitles,
        transportPlaying,
        setTransportPlaying,
        toggleTransportPlay,
        transportLoop,
        setTransportLoop,
        toggleTransportLoop,
        transportPlayheadPct,
        setTransportPlayheadPct,
        transportSpeed,
        setTransportSpeed,
        activeTimecode,
        activeProjectDurationSec,
        activeProjectFps,
        stepTransportFrames,
        jumpTransportToStart,
        jumpTransportToEnd,
        createTimelineMarkerAtPlayhead,
        jumpToTimelineMarker,
        shortcuts,
        shortcutsEnabled,
        setShortcutsEnabled,
        shortcutsModalOpen,
        setShortcutsModalOpen,
        updateShortcutBinding,
        resetShortcuts,
        triggerShortcutAction,
        shortcutHudEvent,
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
