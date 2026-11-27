import React, { useState } from 'react';
import { useStudio } from '../context/StudioContext';
import type { ScreenId } from '../types/studio';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: string;
  badge?: string;
}

const CORE_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'library', label: 'Project Library', icon: 'folder_open' },
  { id: 'new-project', label: 'New Project', icon: 'add_box' },
  { id: 'media', label: 'Media Import', icon: 'perm_media' },
  { id: 'copilot', label: 'AI Copilot', icon: 'auto_awesome', badge: 'LIVE' },
];

const ENGINE_NAV: NavItem[] = [
  { id: 'music-analyzer', label: 'Music Analyzer', icon: 'graphic_eq' },
  { id: 'lyrics-studio', label: 'Lyrics Studio', icon: 'lyrics' },
  { id: 'fx-beats', label: 'FX & Beats', icon: 'equalizer' },
  { id: 'ai-director', label: 'AI Director', icon: 'psychology' },
  { id: 'character-studio', label: 'Character Studio', icon: 'face_retouching_natural' },
  { id: 'environment-studio', label: 'Environment Studio', icon: 'landscape' },
  { id: 'motion-studio', label: 'Motion Studio', icon: 'animation' },
  { id: 'visualizer-studio', label: 'Visualizer Studio', icon: 'waves' },
  { id: 'montage-studio', label: 'Montage Studio', icon: 'auto_fix_high' },
  { id: 'timeline', label: 'Timeline Editor', icon: 'view_timeline' },
  { id: 'export-studio', label: 'Export Studio', icon: 'movie_edit' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    screen,
    setScreen,
    projects,
    activeProject,
    setActiveProjectId,
    neuralCredits,
    topUpCredits,
    signOut,
    setPreferencesOpen,
    renderJobs,
    setRenderModalOpen,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [creditsMenuOpen, setCreditsMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const activeProjects = projects.filter((p) => p.status !== 'Archived');
  const activeRendersCount = renderJobs.filter((j) => j.status === 'Rendering').length;

  const navigate = (id: ScreenId) => {
    setScreen(id);
    setMobileMenuOpen(false);
    setProjectMenuOpen(false);
    setCreditsMenuOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-surface-container-low border-r border-outline-variant/25 select-none">
      {/* Brand Wordmark */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-outline-variant/20 shrink-0">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(171,199,255,0.2)] group-hover:bg-primary/25 transition-colors">
            <span className="material-symbols-outlined text-[19px]">movie_filter</span>
          </div>
          <div>
            <div className="text-[14px] font-extrabold tracking-[0.14em] text-on-surface leading-none">
              ALEXURA
            </div>
            <div className="font-label-code-sm text-[9px] tracking-[0.18em] text-primary uppercase mt-1">
              MOTION STUDIO AI
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded text-on-surface-variant hover:text-on-surface"
          aria-label="Close navigation menu"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <div className="px-2.5 mb-2 font-label-caps text-[10px] text-on-surface-variant/75">
            Core Workspace
          </div>
          <nav className="space-y-0.5">
            {CORE_NAV.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-primary/15 text-primary border border-primary/30 shadow-[inset_0_0_12px_rgba(171,199,255,0.08)]'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-on-surface border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span className="material-symbols-outlined text-[18px] shrink-0">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-code-sm text-[9px] font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <div className="px-2.5 mb-2 font-label-caps text-[10px] text-on-surface-variant/75 flex items-center justify-between">
            <span>Studio Engines</span>
            <span className="font-label-code-sm text-[9px] text-secondary">11 NODES</span>
          </div>
          <nav className="space-y-0.5">
            {ENGINE_NAV.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-secondary/15 text-secondary border border-secondary/35'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-on-surface border border-transparent'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px] shrink-0">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Storage & Settings Footer */}
      <div className="p-3 border-t border-outline-variant/20 bg-surface-container-lowest/70 space-y-2.5 shrink-0">
        <div className="p-2.5 rounded-lg bg-surface-container border border-outline-variant/20 space-y-1.5">
          <div className="flex items-center justify-between font-label-code-sm text-[10px]">
            <span className="text-on-surface-variant">NVMe Scratch</span>
            <span className="text-tertiary font-semibold">1.8 TB free</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
            <div className="h-full w-[62%] rounded-full bg-gradient-to-r from-primary to-tertiary" />
          </div>
          <div className="flex items-center justify-between font-label-code-sm text-[10px] text-on-surface-variant pt-0.5">
            <span>M3 Max • Metal 3</span>
            <span className="text-primary">VRAM 64 GB</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
              screen === 'settings'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">settings</span>
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[12px] font-medium bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
            <span>Prefs</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Master Header */}
        <header className="sticky top-0 z-20 h-16 px-4 lg:px-6 bg-surface-container-low/95 backdrop-blur-md border-b border-outline-variant/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>

            {/* Active Project Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProjectMenuOpen((o) => !o);
                  setCreditsMenuOpen(false);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 transition-colors cursor-pointer max-w-[240px] sm:max-w-[300px]"
              >
                <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" />
                <span className="font-body-medium text-[13px] text-on-surface truncate">
                  {activeProject.title}
                </span>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0">
                  expand_more
                </span>
              </button>

              {projectMenuOpen && (
                <div className="absolute left-0 mt-2 w-80 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.7)] p-2 z-50">
                  <div className="px-2.5 py-1.5 font-label-caps text-[10px] text-on-surface-variant flex items-center justify-between">
                    <span>Active Master Workspaces</span>
                    <span className="font-mono text-primary">{activeProjects.length}</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {activeProjects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveProjectId(p.id);
                          setProjectMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                          p.id === activeProject.id
                            ? 'bg-primary/15 text-primary'
                            : 'hover:bg-surface-container text-on-surface'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-[12.5px] font-medium truncate">
                            {p.title}
                          </div>
                          <div className="font-label-code-sm text-[10px] text-on-surface-variant">
                            {p.aspectRatio} • {p.fps} • {p.bpm} BPM
                          </div>
                        </div>
                        <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest font-label-code-sm text-[10px] text-secondary shrink-0">
                          {p.formatTag}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-outline-variant/25 mt-2 pt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate('new-project')}
                      className="flex-1 py-1.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold cursor-pointer hover:bg-primary-container transition-colors"
                    >
                      + New Project
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('library')}
                      className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface text-[12px] cursor-pointer"
                    >
                      Library
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sequence Breadcrumb Pill */}
            <div className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant/20 font-label-code-sm text-[11px] text-on-surface-variant whitespace-nowrap">
              <span className="text-primary">{activeProject.guid}</span>
              <span>•</span>
              <span>{activeProject.fps}</span>
              <span>•</span>
              <span className="text-tertiary">{activeProject.colorSpace}</span>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Render Pipeline Indicator */}
            <button
              type="button"
              onClick={() => setRenderModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant/20 hover:border-tertiary/40 text-on-surface-variant hover:text-on-surface font-label-code-sm text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span>Metal 3 • {activeRendersCount} Active</span>
            </button>

            {/* Neural Credits Meter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCreditsMenuOpen((o) => !o);
                  setProjectMenuOpen(false);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-primary/25 font-label-code-sm text-[12px] text-primary whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">bolt</span>
                <span className="tabular-nums font-semibold">
                  {neuralCredits.toLocaleString()} CR
                </span>
              </button>

              {creditsMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-3.5 z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-label-caps text-[10px] text-on-surface-variant">
                      Neural Compute Balance
                    </span>
                    <span className="font-label-code-sm text-tertiary text-[11px]">
                      Metal 3 Accelerated
                    </span>
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-primary">
                    {neuralCredits.toLocaleString()}{' '}
                    <span className="text-xs font-mono text-on-surface-variant">
                      CREDITS
                    </span>
                  </div>
                  <p className="font-body-sm text-[11.5px] text-on-surface-variant">
                    Credits meter Veo-4 cinema passes, 4K neural upscaling, and stem separation jobs.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        topUpCredits(1000);
                        setCreditsMenuOpen(false);
                      }}
                      className="py-1.5 px-2.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-label-code-sm text-[11px] font-semibold cursor-pointer"
                    >
                      +1,000 CR
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        topUpCredits(5000);
                        setCreditsMenuOpen(false);
                      }}
                      className="py-1.5 px-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container font-label-code-sm text-[11px] font-semibold cursor-pointer"
                    >
                      +5,000 CR
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setCreditsMenuOpen(false);
                  setProjectMenuOpen(false);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
                aria-label="Studio notifications"
              >
                <span className="material-symbols-outlined text-[19px]">
                  notifications
                </span>
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-outline-variant/20">
                    <span className="font-label-caps text-[10px] text-on-surface-variant">
                      Studio Pipeline Alerts
                    </span>
                    <span className="font-label-code-sm text-[10px] text-primary">
                      3 Unread
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => navigate('copilot')}
                      className="w-full text-left p-2 rounded-lg bg-surface-container hover:bg-surface-container-highest transition-colors cursor-pointer"
                    >
                      <div className="text-on-surface font-medium">
                        AI Copilot Cue Ready (01:02:14:09)
                      </div>
                      <div className="text-on-surface-variant text-[11px]">
                        Beat-locked dolly push awaiting director sign-off.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('media')}
                      className="w-full text-left p-2 rounded-lg bg-surface-container hover:bg-surface-container-highest transition-colors cursor-pointer"
                    >
                      <div className="text-error font-medium">
                        VFR Frame Mismatch Detected
                      </div>
                      <div className="text-on-surface-variant text-[11px]">
                        Anamorphic_Rain_DepthPass.exr requires 23.976p conform.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('library')}
                      className="w-full text-left p-2 rounded-lg bg-surface-container hover:bg-surface-container-highest transition-colors cursor-pointer"
                    >
                      <div className="text-secondary font-medium">
                        Auto-Archive Warning (2d Left)
                      </div>
                      <div className="text-on-surface-variant text-[11px]">
                        Subterfuge Synthwave Teaser approaching 30d cold tier.
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                  setCreditsMenuOpen(false);
                  setProjectMenuOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 cursor-pointer transition-colors shrink-0"
              >
                <div className="w-7 h-7 rounded-md bg-gradient-to-br from-primary to-secondary text-on-primary font-bold text-[11px] flex items-center justify-center">
                  ER
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-[12px] font-semibold text-on-surface whitespace-nowrap">
                    Elena Rostova
                  </div>
                  <div className="font-label-code-sm text-[9.5px] text-on-surface-variant">
                    Master Director
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-1.5 z-50 space-y-0.5">
                  <div className="px-3 py-2 border-b border-outline-variant/20 mb-1">
                    <div className="text-[13px] font-semibold text-on-surface">
                      Elena Rostova
                    </div>
                    <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                      elena@alexura.cinema
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('onboarding')}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px] text-primary">
                      explore
                    </span>
                    <span>Studio Onboarding Tour</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('settings')}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px] text-secondary">
                      security
                    </span>
                    <span>Project & Governance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setPreferencesOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px] text-tertiary">
                      tune
                    </span>
                    <span>Workstation Preferences</span>
                  </button>
                  <div className="border-t border-outline-variant/20 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      signOut();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-error hover:bg-error-container/25 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]">logout</span>
                    <span>Sign Out to Auth Gate</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
