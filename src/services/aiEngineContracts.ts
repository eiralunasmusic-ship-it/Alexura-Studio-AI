import type { ScreenId } from '../types/studio';

export type EngineImplementationStatus = 'live' | 'contract-ready';

export interface EngineServiceContract {
  id: ScreenId;
  name: string;
  capabilitySummary: string;
  status: EngineImplementationStatus;
  providerLabel: string;
}

/**
 * Typed service interfaces for the MUVID-inspired production engines.
 * Phase 01 establishes clean boundaries so generative video/audio compute backends
 * can be plugged in without refactoring UI components.
 */
export interface IMusicAnalyzerService {
  analyzeAudioTrack(assetId: string): Promise<{
    bpm: number;
    keySignature: string;
    integratedLufs: number;
    beatTimestampsMs: number[];
  }>;
}

export interface ILyricsStudioService {
  alignLyricsToAudio(assetId: string, language: string): Promise<{
    syllableCount: number;
    srtContent: string;
  }>;
  transcribeMultilingualLyrics(
    assetId: string,
    songLanguage: string,
    lyricsLanguage: string
  ): Promise<{
    detectedLanguage: string;
    confidence: number;
    segments: Array<{ startMs: number; endMs: number; text: string }>;
  }>;
  translateLyricsAndSubtitles(
    srtContent: string,
    sourceLanguage: string,
    targetLanguage: string
  ): Promise<{
    translatedSrt: string;
    targetLanguage: string;
  }>;
}

export interface IAIDirectorService {
  proposeSceneCues(projectId: string, timecode: string, prompt: string): Promise<{
    reply: string;
    proposedTimecode: string;
    cameraSpec: string;
  }>;
}

export interface ICharacterStudioService {
  lockCharacterEmbedding(projectId: string, referenceAssetId: string): Promise<{
    embeddingId: string;
    consistencyScore: number;
  }>;
}

export interface IEnvironmentStudioService {
  bakeVolumetricPass(projectId: string, presetName: string): Promise<{
    passId: string;
    hdriProfile: string;
  }>;
}

export interface IMotionStudioService {
  solveCameraRigCurve(projectId: string, rigProfile: string, bpm: number): Promise<{
    curveId: string;
    keyframesCount: number;
  }>;
}

export interface IVisualizerStudioService {
  compileReactiveShader(projectId: string, topology: string): Promise<{
    shaderId: string;
    targetFps: number;
  }>;
}

export interface IMontageStudioService {
  assembleBeatMontage(projectId: string, assetIds: string[], bpm: number): Promise<{
    sequenceId: string;
    cutCount: number;
  }>;
}

export const AI_ENGINE_REGISTRY: EngineServiceContract[] = [
  {
    id: 'copilot',
    name: 'AI Copilot (Gemini 4)',
    capabilitySummary: 'Live multimodal directorial chat & timeline cue proposals',
    status: 'live',
    providerLabel: '/api/copilot/chat (Gemini 4)',
  },
  {
    id: 'music-analyzer',
    name: 'Music Analyzer',
    capabilitySummary: 'Stem separation, BPM grid, and transient detection contract',
    status: 'contract-ready',
    providerLabel: 'IMusicAnalyzerService',
  },
  {
    id: 'lyrics-studio',
    name: 'Lyrics Studio',
    capabilitySummary: 'Phoneme alignment, pitch contour, and SRT/LRC export contract',
    status: 'contract-ready',
    providerLabel: 'ILyricsStudioService',
  },
  {
    id: 'ai-director',
    name: 'AI Director',
    capabilitySummary: 'Scene breakdown, shot list, and lens continuity contract',
    status: 'contract-ready',
    providerLabel: 'IAIDirectorService',
  },
  {
    id: 'character-studio',
    name: 'Character Studio',
    capabilitySummary: 'Subject identity lock and wardrobe embedding contract',
    status: 'contract-ready',
    providerLabel: 'ICharacterStudioService',
  },
  {
    id: 'environment-studio',
    name: 'Environment Studio',
    capabilitySummary: '3D set atmosphere and volumetric fog pass contract',
    status: 'contract-ready',
    providerLabel: 'IEnvironmentStudioService',
  },
  {
    id: 'motion-studio',
    name: 'Motion Studio',
    capabilitySummary: '6-DOF camera path solver and optical flow contract',
    status: 'contract-ready',
    providerLabel: 'IMotionStudioService',
  },
  {
    id: 'visualizer-studio',
    name: 'Visualizer Studio',
    capabilitySummary: 'Audio-reactive GPU shader synthesis contract',
    status: 'contract-ready',
    providerLabel: 'IVisualizerStudioService',
  },
  {
    id: 'montage-studio',
    name: 'Montage Studio',
    capabilitySummary: 'Beat-synced multi-plate editorial assembly contract',
    status: 'contract-ready',
    providerLabel: 'IMontageStudioService',
  },
];
