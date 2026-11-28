import { useStudio } from '../context/StudioContext';
import type { ScreenId } from '../types/studio';

export function WorkstationTabBar() {
  const { screen, setScreen, setRenderModalOpen, t } = useStudio();

  const workstationTabs: { id: ScreenId; label: string; icon: string }[] = [
    { id: 'timeline', label: t.workstation.hubs.timeline, icon: 'view_timeline' },
    { id: 'music-analyzer', label: t.workstation.hubs.stems, icon: 'auto_awesome' },
    { id: 'lyrics-studio', label: t.workstation.hubs.lyrics, icon: 'mic' },
    { id: 'fx-beats', label: t.workstation.hubs.fxBeats, icon: 'equalizer' },
    { id: 'export-studio', label: t.workstation.hubs.export, icon: 'movie_filter' },
  ];

  return (
    <div className="bg-surface-container-lowest/90 backdrop-blur-xl border border-white/5 rounded-2xl p-1.5 flex items-center justify-between gap-1 shadow-[0_6px_24px_rgba(0,0,0,0.4)]">
      <div className="grid grid-cols-5 gap-1 flex-1 min-w-0">
        {workstationTabs.map((tab) => {
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScreen(tab.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 h-12 sm:h-10 rounded-xl px-2 min-w-0 transition-all cursor-pointer ${
                active
                  ? 'bg-surface-container-high text-primary shadow-sm border border-primary/25'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60 border border-transparent'
              }`}
            >
              <span className="material-symbols-outlined text-[19px] shrink-0">{tab.icon}</span>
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
        title={t.workstation.monitorTooltip}
      >
        <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
        <span>{t.workstation.monitorBtn}</span>
      </button>
    </div>
  );
}
