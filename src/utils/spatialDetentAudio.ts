export type WaveformZoomLevel = '1x' | '2x' | '4x' | '8x';
export type SpatialMonitoringMode = 'stereo' | 'hrtf' | 'atmos';
export type HeadphoneProfileKey = 'studio' | 'airpods' | 'openback' | 'iem';
export type TonePresetKey = 'deep' | 'studio' | 'crisp';
export type RampSensitivityKey = 'off' | 'moderate' | 'high' | 'hyper';
export type AtmosBinauralMode = 'Near-Field' | 'Mid-Room' | 'Far-Hall';

export type AtmosChannelId =
  | 'L'
  | 'C'
  | 'R'
  | 'LFE'
  | 'Lss'
  | 'Rss'
  | 'Lsr'
  | 'Rsr'
  | 'Ltf'
  | 'Rtf'
  | 'Ltr'
  | 'Rtr';

export interface AtmosChannelDef {
  id: AtmosChannelId;
  display: string;
  role: string;
  isHeight?: boolean;
  isLfe?: boolean;
  defaultLevel: number;
  coords: { x: number; y: number; z: number };
}

export const ATMOS_CHANNELS: AtmosChannelDef[] = [
  { id: 'L', display: 'L', role: 'Left Ear', defaultLevel: 70, coords: { x: -1.1, y: 0.0, z: -1.5 } },
  { id: 'C', display: 'C', role: 'Center', defaultLevel: 85, coords: { x: 0.0, y: 0.0, z: -1.6 } },
  { id: 'R', display: 'R', role: 'Right Ear', defaultLevel: 65, coords: { x: 1.1, y: 0.0, z: -1.5 } },
  { id: 'LFE', display: '.1', role: 'Sub LFE', isLfe: true, defaultLevel: 50, coords: { x: 0.5, y: -0.4, z: -1.5 } },
  { id: 'Lss', display: 'Lss', role: 'Side L', defaultLevel: 40, coords: { x: -1.5, y: 0.1, z: 0.0 } },
  { id: 'Rss', display: 'Rss', role: 'Side R', defaultLevel: 42, coords: { x: 1.5, y: 0.1, z: 0.0 } },
  { id: 'Lsr', display: 'Lsr', role: 'Rear L', defaultLevel: 35, coords: { x: -1.1, y: 0.1, z: 1.4 } },
  { id: 'Rsr', display: 'Rsr', role: 'Rear R', defaultLevel: 35, coords: { x: 1.1, y: 0.1, z: 1.4 } },
  { id: 'Ltf', display: 'Ltf', role: 'Top Front', isHeight: true, defaultLevel: 60, coords: { x: -0.9, y: 1.4, z: -0.9 } },
  { id: 'Rtf', display: 'Rtf', role: 'Top Front', isHeight: true, defaultLevel: 55, coords: { x: 0.9, y: 1.4, z: -0.9 } },
  { id: 'Ltr', display: 'Ltr', role: 'Top Rear', isHeight: true, defaultLevel: 30, coords: { x: -0.9, y: 1.4, z: 0.9 } },
  { id: 'Rtr', display: 'Rtr', role: 'Top Rear', isHeight: true, defaultLevel: 30, coords: { x: 0.9, y: 1.4, z: 0.9 } },
];

export const HEADPHONE_PROFILES: Record<
  HeadphoneProfileKey,
  { label: string; sub: string; highShelfGain: number; notchFreq: number; crossfeedDelay: number }
> = {
  studio: {
    label: 'Studio Monitor',
    sub: 'Flat EQ',
    highShelfGain: 0,
    notchFreq: 7200,
    crossfeedDelay: 0.00028,
  },
  airpods: {
    label: 'AirPods Pro / Spatial',
    sub: 'Spatial HRTF',
    highShelfGain: 2.5,
    notchFreq: 6400,
    crossfeedDelay: 0.00032,
  },
  openback: {
    label: 'Open-Back Ref',
    sub: 'Diffuse Soundfield',
    highShelfGain: 1.0,
    notchFreq: 6800,
    crossfeedDelay: 0.00024,
  },
  iem: {
    label: 'IEM Precision',
    sub: 'Pinna-In Canal',
    highShelfGain: 3.5,
    notchFreq: 5800,
    crossfeedDelay: 0.00036,
  },
};

export const TONE_PRESETS: Record<
  TonePresetKey,
  { label: string; subLabel: string; zoomIn: number; zoomOut: number; text: string }
> = {
  deep: {
    label: 'Deep (1.6 kHz)',
    subLabel: '800Hz / 1.6k',
    zoomIn: 1600,
    zoomOut: 800,
    text: '1.6 kHz',
  },
  studio: {
    label: 'Studio (2.4 kHz)',
    subLabel: '1.2k / 2.4k',
    zoomIn: 2400,
    zoomOut: 1200,
    text: '2.4 kHz',
  },
  crisp: {
    label: 'High/Crisp (3.2 kHz)',
    subLabel: '1.6k / 3.2k',
    zoomIn: 3200,
    zoomOut: 1600,
    text: '3.2 kHz',
  },
};

export const RAMP_SENSITIVITIES: Record<
  RampSensitivityKey,
  { label: string; multiplier: number; description: string }
> = {
  off: { label: 'OFF', multiplier: 0, description: 'Pitch Ramping Disabled (Fixed Frequency)' },
  moderate: { label: 'MODERATE', multiplier: 0.8, description: 'Moderate Curve (×0.8 Multiplier)' },
  high: { label: 'HIGH', multiplier: 1.8, description: 'High Curve (×1.8 Multiplier)' },
  hyper: { label: 'HYPER', multiplier: 3.2, description: 'Hyper-Accelerated Glide (×3.2 Multiplier)' },
};

export interface SpatialCoordinates {
  x: number;
  y: number;
  z: number;
  azimuthDeg: number;
  distanceMeters: number;
  rawPan: number;
}

export function calculate3DSpatialCoordinates(
  normalizedPos: number,
  zoomLevel: WaveformZoomLevel,
  stereoWidthFactor: number,
  heightBleedPercent = 45
): SpatialCoordinates {
  const rawAzimuthDeg = (normalizedPos - 0.5) * 180 * stereoWidthFactor;
  const clampedAzimuthDeg = Math.max(-95, Math.min(95, rawAzimuthDeg));
  const azimuthRad = (clampedAzimuthDeg * Math.PI) / 180;

  const zoomDistances: Record<WaveformZoomLevel, number> = {
    '1x': 2.4,
    '2x': 1.9,
    '4x': 1.4,
    '8x': 0.9,
  };
  const distanceMeters = zoomDistances[zoomLevel] || 1.4;
  const elevationDeg = 8 + (heightBleedPercent / 100) * 18;
  const elevationRad = (elevationDeg * Math.PI) / 180;

  const x = distanceMeters * Math.sin(azimuthRad) * Math.cos(elevationRad);
  const y = distanceMeters * Math.sin(elevationRad);
  const z = -distanceMeters * Math.cos(azimuthRad) * Math.cos(elevationRad);

  return {
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    z: Number(z.toFixed(3)),
    azimuthDeg: Math.round(clampedAzimuthDeg),
    distanceMeters: Number(distanceMeters.toFixed(2)),
    rawPan: (normalizedPos - 0.5) * 2.0 * stereoWidthFactor,
  };
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export interface DetentClickOptions {
  enabled: boolean;
  direction: number;
  zoomLevel: WaveformZoomLevel;
  velocity?: number;
  volumePercent: number;
  tone: TonePresetKey;
  rampSensitivity: RampSensitivityKey;
  spatialMode: SpatialMonitoringMode;
  headphoneProfile: HeadphoneProfileKey;
  pinnaCrossfeed: number;
  stereoWidth: number;
  normalizedPos: number;
  heightBleedPercent?: number;
  overrideCoords?: { x: number; y: number; z: number };
  isLfePulse?: boolean;
}

export interface DetentClickResult {
  startFreq: number;
  pitchRampHz: number;
  coords: SpatialCoordinates;
}

export function playDetentMechanicalClick(opts: DetentClickOptions): DetentClickResult {
  const coords = calculate3DSpatialCoordinates(
    opts.normalizedPos,
    opts.zoomLevel,
    opts.stereoWidth,
    opts.heightBleedPercent ?? 45
  );

  if (!opts.enabled) {
    return { startFreq: 2400, pitchRampHz: 0, coords };
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return { startFreq: 2400, pitchRampHz: 0, coords };
    const now = ctx.currentTime;

    const toneConfig = TONE_PRESETS[opts.tone] || TONE_PRESETS.studio;
    let baseFreq = opts.direction < 0 ? toneConfig.zoomOut : toneConfig.zoomIn;
    if (opts.isLfePulse) {
      baseFreq = 110;
    } else {
      const levelMult: Record<WaveformZoomLevel, number> = {
        '1x': 0.88,
        '2x': 0.95,
        '4x': 1.0,
        '8x': 1.12,
      };
      baseFreq = Math.round(baseFreq * (levelMult[opts.zoomLevel] || 1.0));
    }

    const rampFactor = RAMP_SENSITIVITIES[opts.rampSensitivity]?.multiplier ?? 0;
    const clampedVel = Math.max(0, Math.min(5.0, opts.velocity ?? 1.0));
    const pitchRampHz = opts.isLfePulse ? 0 : Math.round(clampedVel * rampFactor * 420);
    const startFreq = opts.isLfePulse
      ? 110
      : Math.min(4500, Math.max(400, baseFreq + pitchRampHz));

    const peakGain = (opts.volumePercent / 100) * 0.466;
    const effectiveGain = Math.max(0.04, peakGain);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = opts.isLfePulse ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    const falloffTime = opts.isLfePulse ? 0.08 : Math.max(0.012, 0.018 - clampedVel * 0.0015);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, startFreq * (opts.isLfePulse ? 0.45 : 0.07)),
      now + falloffTime
    );

    oscGain.gain.setValueAtTime(effectiveGain, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + falloffTime + 0.004);

    const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * 0.007));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(
      opts.isLfePulse
        ? 140
        : opts.direction >= 0
          ? Math.min(5400, startFreq * 1.4)
          : Math.max(1600, startFreq * 1.15),
      now
    );
    bandpass.Q.value = opts.isLfePulse ? 1.8 : 4.2;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(effectiveGain * (opts.isLfePulse ? 0.25 : 0.72), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

    const mixBus = ctx.createGain();
    osc.connect(oscGain);
    oscGain.connect(mixBus);
    noiseSource.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(mixBus);

    const profile = HEADPHONE_PROFILES[opts.headphoneProfile] || HEADPHONE_PROFILES.airpods;
    const pinnaFilter = ctx.createBiquadFilter();
    pinnaFilter.type = 'peaking';
    pinnaFilter.frequency.setValueAtTime(profile.notchFreq, now);
    pinnaFilter.Q.value = 2.4;
    pinnaFilter.gain.setValueAtTime(-4.5 * (opts.pinnaCrossfeed / 100), now);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.setValueAtTime(8000, now);
    highShelf.gain.setValueAtTime(profile.highShelfGain, now);

    mixBus.connect(pinnaFilter);
    pinnaFilter.connect(highShelf);

    const targetCoords = opts.overrideCoords ?? coords;

    if ((opts.spatialMode === 'hrtf' || opts.spatialMode === 'atmos') && ctx.createPanner) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1;
      panner.maxDistance = 10000;
      panner.rolloffFactor = 1;
      panner.coneInnerAngle = 360;

      if (panner.positionX) {
        panner.positionX.setValueAtTime(targetCoords.x, now);
        panner.positionY.setValueAtTime(targetCoords.y, now);
        panner.positionZ.setValueAtTime(targetCoords.z, now);
      } else {
        panner.setPosition(targetCoords.x, targetCoords.y, targetCoords.z);
      }

      if (ctx.listener.positionX) {
        ctx.listener.positionX.setValueAtTime(0, now);
        ctx.listener.positionY.setValueAtTime(0, now);
        ctx.listener.positionZ.setValueAtTime(0, now);
        ctx.listener.forwardX.setValueAtTime(0, now);
        ctx.listener.forwardY.setValueAtTime(0, now);
        ctx.listener.forwardZ.setValueAtTime(-1, now);
        ctx.listener.upX.setValueAtTime(0, now);
        ctx.listener.upY.setValueAtTime(1, now);
        ctx.listener.upZ.setValueAtTime(0, now);
      }

      highShelf.connect(panner);
      panner.connect(ctx.destination);
    } else if (ctx.createStereoPanner) {
      const stereoPanner = ctx.createStereoPanner();
      stereoPanner.pan.setValueAtTime(Math.max(-1, Math.min(1, coords.rawPan)), now);
      highShelf.connect(stereoPanner);
      stereoPanner.connect(ctx.destination);
    } else {
      highShelf.connect(ctx.destination);
    }

    osc.start(now);
    osc.stop(now + falloffTime + 0.01);
    noiseSource.start(now);
    noiseSource.stop(now + 0.018);

    return { startFreq, pitchRampHz, coords };
  } catch {
    return { startFreq: 2400, pitchRampHz: 0, coords };
  }
}

export function triggerHapticVibrate(zoomLevel: WaveformZoomLevel, enabled: boolean) {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    const patterns: Record<WaveformZoomLevel, number[]> = {
      '1x': [14],
      '2x': [18],
      '4x': [22, 25, 18],
      '8x': [28, 30, 24],
    };
    navigator.vibrate(patterns[zoomLevel] || [20]);
  } catch {
    // Ignore vibration denial on unsupported devices
  }
}
