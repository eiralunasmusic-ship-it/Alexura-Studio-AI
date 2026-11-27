import { useState } from 'react';
import { useStudio } from '../context/StudioContext';

export function PreferencesModal() {
  const { preferencesOpen, setPreferencesOpen, pushToast } = useStudio();
  const [gpuAcceleration, setGpuAcceleration] = useState(true);
  const [proxyResolution, setProxyResolution] = useState('Half (1920 × 803)');
  const [audioBuffer, setAudioBuffer] = useState('256 Samples (Low Latency)');
  const [timecodeFormat, setTimecodeFormat] = useState('SMPTE Non-Drop (23.976)');

  if (!preferencesOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
      <div className="w-full max-w-lg rounded-xl bg-surface-container-low border border-outline-variant/35 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/20 bg-surface-container">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[22px]">
              tune
            </span>
            <div>
              <h2 className="font-headline-sm text-on-surface">
                Workstation Preferences
              </h2>
              <p className="font-label-code-sm text-[11px] text-on-surface-variant">
                Apple M3 Max • Metal 3 Neural Engine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreferencesOpen(false)}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-surface-container border border-outline-variant/20">
            <div>
              <div className="font-body-medium text-on-surface">
                Metal 3 Hardware Raytracing & Neural Cache
              </div>
              <div className="font-body-sm text-on-surface-variant">
                Keep 64 GB unified memory pinned for timeline scrubbing
              </div>
            </div>
            <button
              type="button"
              onClick={() => setGpuAcceleration((v) => !v)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                gpuAcceleration ? 'bg-tertiary' : 'bg-surface-container-highest'
              }`}
              aria-pressed={gpuAcceleration}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-surface-container-lowest transition-transform ${
                  gpuAcceleration ? 'left-5.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Timeline Playback Proxy Resolution
            </label>
            <select
              value={proxyResolution}
              onChange={(e) => setProxyResolution(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
            >
              <option>Full Master (3840 × 1606)</option>
              <option>Half (1920 × 803)</option>
              <option>Quarter Draft (960 × 401)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                CoreAudio I/O Buffer
              </label>
              <select
                value={audioBuffer}
                onChange={(e) => setAudioBuffer(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
              >
                <option>128 Samples (Ultra Low)</option>
                <option>256 Samples (Low Latency)</option>
                <option>512 Samples (Render Safe)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                SMPTE Display Standard
              </label>
              <select
                value={timecodeFormat}
                onChange={(e) => setTimecodeFormat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
              >
                <option>SMPTE Non-Drop (23.976)</option>
                <option>SMPTE Drop-Frame (29.97)</option>
                <option>Film 24.000 True</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPreferencesOpen(false)}
            className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[13px] font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              setPreferencesOpen(false);
              pushToast(
                'Workstation Preferences Saved',
                `${proxyResolution} • ${timecodeFormat}`,
                'success'
              );
            }}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-[13px] font-semibold cursor-pointer"
          >
            Apply Engine Config
          </button>
        </div>
      </div>
    </div>
  );
}
