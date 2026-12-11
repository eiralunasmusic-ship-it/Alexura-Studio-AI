import { useEffect, useRef, useState } from 'react';
import { useKeyboardShortcut } from '../../hooks/useKeyboardShortcut';
import { formatMessage, type TranslationBundle } from '../../i18n/translations';
import type {
  MediaAsset,
  Notification,
  ScreenId,
  StudioProject,
  SupportedLanguage,
  TimelineCue,
  User,
} from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatNumber } from '../../utils/format';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationCenter } from './NotificationCenter';
import { CORE_NAV_ITEMS, ENGINE_NAV_ITEMS } from './Sidebar';

export interface TopbarProps {
  currentUser: User;
  activeProject: StudioProject;
  projects: StudioProject[];
  mediaAssets: MediaAsset[];
  timelineCues: TimelineCue[];
  activeRendersCount: number;
  neuralCredits: number;
  language: SupportedLanguage;
  notifications: Notification[];
  unreadNotificationsCount: number;
  t: TranslationBundle;
  onOpenMobileMenu: () => void;
  onSelectProject: (projectId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onOpenRenderQueue: () => void;
  onTopUpCredits: (amount: number) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onDismissNotification: (id: string) => void;
  onOpenPreferences: () => void;
  onOpenShortcuts?: () => void;
  subtitleDrawerOpen?: boolean;
  subtitleCueCount?: number;
  onToggleSubtitleDrawer?: () => void;
  onSignOut: () => void;
}

export function Topbar({
  currentUser,
  activeProject,
  projects,
  mediaAssets,
  timelineCues,
  activeRendersCount,
  neuralCredits,
  language,
  notifications,
  unreadNotificationsCount,
  t,
  onOpenMobileMenu,
  onSelectProject,
  onNavigate,
  onChangeLanguage,
  onOpenRenderQueue,
  onTopUpCredits,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDismissNotification,
  onOpenPreferences,
  onOpenShortcuts,
  subtitleDrawerOpen = false,
  subtitleCueCount = 0,
  onToggleSubtitleDrawer,
  onSignOut,
}: TopbarProps) {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [creditsMenuOpen, setCreditsMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const globalSearchRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  const activeProjects = projects.filter((p) => p.status !== 'Archived');

  const closeAllMenus = () => {
    setProjectMenuOpen(false);
    setCreditsMenuOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchFocused(false);
  };

  useEffect(() => {
    const handleOutsideMouseDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown);
  }, []);

  useKeyboardShortcut({
    key: 'k',
    metaOrCtrl: true,
    onTrigger: (e) => {
      e.preventDefault();
      globalSearchRef.current?.focus();
      setSearchFocused(true);
    },
  });

  useKeyboardShortcut({
    key: 'Escape',
    onTrigger: () => {
      closeAllMenus();
      globalSearchRef.current?.blur();
    },
  });

  const navigate = (screen: ScreenId) => {
    closeAllMenus();
    onNavigate(screen);
  };

  const q = globalQuery.trim().toLowerCase();
  const matchedProjects = q
    ? projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.guid.toLowerCase().includes(q) ||
          p.audioTrack.toLowerCase().includes(q)
      )
    : [];
  const matchedMedia = q
    ? mediaAssets.filter(
        (m) => m.name.toLowerCase().includes(q) || m.codec.toLowerCase().includes(q)
      )
    : [];
  const matchedEngines = q
    ? [...CORE_NAV_ITEMS, ...ENGINE_NAV_ITEMS, { id: 'settings' as ScreenId, icon: 'settings' }].filter(
        (item) => t.nav[item.id].toLowerCase().includes(q)
      )
    : [];
  const matchedCues = q
    ? timelineCues.filter(
        (c) => c.label.toLowerCase().includes(q) || c.timecode.toLowerCase().includes(q)
      )
    : [];
  const hasSearchHits =
    matchedProjects.length + matchedMedia.length + matchedEngines.length + matchedCues.length > 0;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-20 h-16 px-4 lg:px-6 bg-surface-container-low/95 backdrop-blur-md border-b border-outline-variant/20 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer shrink-0"
          aria-label={t.topbar.openMenuAria}
        >
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>

        {/* Active Project Switcher */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !projectMenuOpen;
              closeAllMenus();
              setProjectMenuOpen(next);
            }}
            aria-expanded={projectMenuOpen}
            aria-label={`${t.topbar.activeProjectAria}: ${activeProject.title}`}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 transition-colors cursor-pointer max-w-[180px] sm:max-w-[240px]"
          >
            <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" aria-hidden="true" />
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
                <span>{t.topbar.switchProjectHeader}</span>
                <span className="font-mono text-primary">
                  {formatNumber(activeProjects.length, language)}
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {activeProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProject(p.id);
                      setProjectMenuOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors',
                      p.id === activeProject.id
                        ? 'bg-primary/15 text-primary'
                        : 'hover:bg-surface-container text-on-surface'
                    )}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-[12.5px] font-medium truncate">{p.title}</div>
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
                  className="flex-1 py-1.5 px-2 rounded-lg bg-primary text-on-primary text-[12px] font-semibold cursor-pointer hover:bg-primary-container transition-colors truncate"
                >
                  {t.topbar.createProjectOption}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('library')}
                  className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface text-[12px] cursor-pointer shrink-0"
                >
                  {t.nav.library}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Global Search Bar */}
        <div className="relative hidden md:block flex-1 max-w-sm">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/25 focus-within:border-primary/60 transition-colors">
            <span className="material-symbols-outlined text-[17px] text-on-surface-variant" aria-hidden="true">
              search
            </span>
            <input
              ref={globalSearchRef}
              type="text"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={t.topbar.searchPlaceholder}
              aria-label={t.topbar.searchAria}
              className="w-full bg-transparent text-[12.5px] text-on-surface focus:outline-none min-w-0"
            />
            <kbd className="px-1.5 py-0.5 rounded bg-surface-container-high font-label-code-sm text-[9.5px] text-on-surface-variant shrink-0">
              ⌘K
            </kbd>
          </div>

          {searchFocused && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_20px_48px_rgba(0,0,0,0.8)] p-2 z-50 max-h-96 overflow-y-auto space-y-2">
              {!q ? (
                <div className="px-3 py-2 text-[12px] text-on-surface-variant">
                  {t.topbar.searchEmpty}
                </div>
              ) : !hasSearchHits ? (
                <div className="px-3 py-2 text-[12px] text-on-surface-variant">
                  {t.topbar.searchNoResults}
                </div>
              ) : (
                <>
                  {matchedProjects.length > 0 && (
                    <div>
                      <div className="px-2 py-1 font-label-caps text-[9.5px] text-primary">
                        {t.topbar.searchCategories.projects}
                      </div>
                      {matchedProjects.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onSelectProject(p.id);
                            setGlobalQuery('');
                            navigate('timeline');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-container flex items-center justify-between text-[12.5px] cursor-pointer"
                        >
                          <span className="truncate text-on-surface">{p.title}</span>
                          <span className="font-label-code-sm text-[10px] text-tertiary ml-2 shrink-0">
                            {p.guid}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedMedia.length > 0 && (
                    <div>
                      <div className="px-2 py-1 font-label-caps text-[9.5px] text-tertiary">
                        {t.topbar.searchCategories.media}
                      </div>
                      {matchedMedia.slice(0, 4).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setGlobalQuery('');
                            navigate('media');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-container flex items-center justify-between text-[12.5px] cursor-pointer"
                        >
                          <span className="truncate text-on-surface">{m.name}</span>
                          <span className="font-label-code-sm text-[10px] text-on-surface-variant ml-2 shrink-0">
                            {t.common.mediaCategories[m.category] || m.category}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedEngines.length > 0 && (
                    <div>
                      <div className="px-2 py-1 font-label-caps text-[9.5px] text-secondary">
                        {t.topbar.searchCategories.engines}
                      </div>
                      {matchedEngines.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setGlobalQuery('');
                            navigate(item.id);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-container flex items-center gap-2 text-[12.5px] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px] text-secondary shrink-0">
                            {item.icon}
                          </span>
                          <span className="text-on-surface truncate">{t.nav[item.id]}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedCues.length > 0 && (
                    <div>
                      <div className="px-2 py-1 font-label-caps text-[9.5px] text-on-surface-variant">
                        {t.topbar.searchCategories.cues}
                      </div>
                      {matchedCues.slice(0, 3).map((cue) => (
                        <button
                          key={cue.id}
                          type="button"
                          onClick={() => {
                            setGlobalQuery('');
                            navigate('copilot');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-container flex items-center justify-between text-[12.5px] cursor-pointer"
                        >
                          <span className="truncate text-on-surface">{cue.label}</span>
                          <span className="font-label-code-sm text-[10px] text-primary shrink-0 ml-2">
                            {cue.timecode}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Header Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <LanguageSwitcher
          language={language}
          onChange={onChangeLanguage}
          label={t.topbar.languageLabel}
        />

        {onToggleSubtitleDrawer && (
          <button
            type="button"
            onClick={onToggleSubtitleDrawer}
            aria-pressed={subtitleDrawerOpen}
            aria-label={t.topbar.subtitleDrawerAria}
            title={t.topbar.subtitleDrawerAria}
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 text-[12px] font-medium',
              subtitleDrawerOpen
                ? 'bg-primary/15 border-primary/40 text-primary'
                : 'bg-surface-container hover:bg-surface-container-high border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
            )}
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              subtitles
            </span>
            <span className="hidden sm:inline">{t.topbar.subtitleDrawerLabel}</span>
            {subtitleCueCount > 0 && (
              <span className="hidden md:inline font-mono text-[10.5px] tabular-nums opacity-80">
                {formatNumber(subtitleCueCount, language)}
              </span>
            )}
          </button>
        )}

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label={t.topbar.shortcutsAria}
            title={t.topbar.shortcutsTitle}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-on-surface-variant hover:text-primary transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              keyboard
            </span>
            <kbd className="hidden sm:inline font-label-code-sm text-[10px] px-1 rounded bg-surface-container-lowest border border-outline-variant/25 text-on-surface-variant">
              ?
            </kbd>
          </button>
        )}

        {/* Render Pipeline Indicator */}
        <button
          type="button"
          onClick={onOpenRenderQueue}
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant/20 hover:border-tertiary/40 text-on-surface-variant hover:text-on-surface font-label-code-sm text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" aria-hidden="true" />
          <span>
            Metal 3 • {formatNumber(activeRendersCount, language)} {t.common.active}
          </span>
        </button>

        {/* Neural Credits Meter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !creditsMenuOpen;
              closeAllMenus();
              setCreditsMenuOpen(next);
            }}
            aria-expanded={creditsMenuOpen}
            aria-label={t.topbar.credits}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-primary/25 font-label-code-sm text-[12px] text-primary whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              bolt
            </span>
            <span className="tabular-nums font-semibold">
              {formatNumber(neuralCredits, language)} {t.topbar.creditsPillSuffix}
            </span>
          </button>

          {creditsMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-3.5 z-50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-caps text-[10px] text-on-surface-variant truncate">
                  {t.topbar.credits}
                </span>
                <span className="font-label-code-sm text-tertiary text-[11px] shrink-0">
                  Metal 3
                </span>
              </div>
              <div className="text-2xl font-bold tabular-nums text-primary">
                {formatNumber(neuralCredits, language)}{' '}
                <span className="text-xs font-mono text-on-surface-variant">
                  {t.topbar.creditsPillSuffix}
                </span>
              </div>
              <p className="font-body-sm text-[11.5px] text-on-surface-variant">
                {formatMessage(t.topbar.creditsAvailable, {
                  count: formatNumber(neuralCredits, language),
                })}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onTopUpCredits(1000);
                    setCreditsMenuOpen(false);
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-label-code-sm text-[11px] font-semibold cursor-pointer"
                >
                  +{formatNumber(1000, language)} {t.topbar.creditsPillSuffix}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTopUpCredits(5000);
                    setCreditsMenuOpen(false);
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container font-label-code-sm text-[11px] font-semibold cursor-pointer"
                >
                  +{formatNumber(5000, language)} {t.topbar.creditsPillSuffix}
                </button>
              </div>
            </div>
          )}
        </div>

        <NotificationCenter
          open={notifOpen}
          notifications={notifications}
          unreadCount={unreadNotificationsCount}
          titleLabel={t.topbar.notifications}
          unreadLabel={t.topbar.unread}
          markAllReadLabel={t.topbar.markAllRead}
          emptyLabel={t.topbar.noNotifications}
          locale={language}
          dismissAriaTemplate={t.feedback.dismissToastAria}
          onToggle={() => {
            const next = !notifOpen;
            closeAllMenus();
            setNotifOpen(next);
          }}
          onMarkRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllNotificationsRead}
          onDismiss={onDismissNotification}
          onNavigate={navigate}
        />

        {/* User Profile */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !profileOpen;
              closeAllMenus();
              setProfileOpen(next);
            }}
            aria-expanded={profileOpen}
            aria-label={`${currentUser.name} • ${t.topbar.profileWorkspace}`}
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 cursor-pointer transition-colors shrink-0"
          >
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-primary to-secondary text-on-primary font-bold text-[11px] flex items-center justify-center">
              {currentUser.initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <div className="text-[12px] font-semibold text-on-surface whitespace-nowrap">
                {currentUser.name}
              </div>
              <div className="font-label-code-sm text-[9.5px] text-on-surface-variant">
                {currentUser.role}
              </div>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-1.5 z-50 space-y-0.5">
              <div className="px-3 py-2 border-b border-outline-variant/20 mb-1">
                <div className="text-[13px] font-semibold text-on-surface truncate">
                  {currentUser.name}
                </div>
                <div className="font-label-code-sm text-[10.5px] text-on-surface-variant truncate">
                  {currentUser.email}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('onboarding')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer text-left"
              >
                <span className="material-symbols-outlined text-[17px] text-primary shrink-0">
                  explore
                </span>
                <span className="truncate">{t.topbar.onboardingTour}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer text-left"
              >
                <span className="material-symbols-outlined text-[17px] text-secondary shrink-0">
                  security
                </span>
                <span className="truncate">{t.topbar.governance}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onOpenPreferences();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-on-surface hover:bg-surface-container cursor-pointer text-left"
              >
                <span className="material-symbols-outlined text-[17px] text-tertiary shrink-0">
                  tune
                </span>
                <span className="truncate">{t.topbar.prefs}</span>
              </button>
              <div className="border-t border-outline-variant/20 my-1" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] text-error hover:bg-error-container/25 cursor-pointer text-left"
              >
                <span className="material-symbols-outlined text-[17px] shrink-0">logout</span>
                <span className="truncate">{t.topbar.signOut}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
