import { useStudio } from '../context/StudioContext';
import type { ScreenId } from '../types/studio';

const WORKSTATION_TABS: { id: ScreenId; label: string; icon: string }[] = [
  { id: 'timeline', label: 'Timeline', icon: 'view_timeline' },
  { id: 'music-analyzer', label: 'AI Stems', icon: 'auto_awesome' },
  { id: 'lyrics-studio', label: 'Lyrics', icon: 'mic' },
  { id: 'fx-beats', label: 'FX & Beats', icon: 'equalizer' },
  { id: 'export-studio', label: 'Render', icon: 'movie_filter' },
];

export function WorkstationTabBar() {
  const { screen, setScreen, setRenderModalOpen } = useStudio();

  return (
    <div className="bg-surface-container-lowest/90 backdrop-blur-xl border border-white/5 rounded-2xl p-1.5 flex items-center justify-between gap-1 shadow-[0_6px_24px_rgba(0,0,0,0.4)]">
      <div className="grid grid-cols-5 gap-1 flex-1">
        {WORKSTATION_TABS.map((tab) => {
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScreen(tab.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 h-12 sm:h-10 rounded-xl px-2 transition-all cursor-pointer ${
                active
                  ? 'bg-surface-container-high text-primary shadow-sm border border-primary/25'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60 border border-transparent'
              }`}
            >
              <span className="material-symbols-outlined text-[19px]">{tab.icon}</span>
              <span className="font-label-caps text-[9.5px] sm:text-[10.5px] tracking-wider truncate">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setRenderModalOpen(true)}
        className="hidden md:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-label-code-sm text-[11px] font-semibold cursor-pointer shrink-0 transition-all"
        title="Open Live Render Queue & 4K Atmos Preview"
      >
        <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
        <span>Render Monitor</span>
      </button>
    </div>
  );
}
