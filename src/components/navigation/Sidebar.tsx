import { en } from '../../i18n/en';
import { formatMessage, type TranslationBundle } from '../../i18n/translations';
import type { ScreenId, SupportedLanguage, Workspace } from '../../types/studio';
import { cn } from '../../utils/cn';
import {
  formatDecimal,
  formatStorageFreeTb,
  formatStorageUsagePercent,
} from '../../utils/format';

export interface SidebarNavItem {
  id: ScreenId;
  icon: string;
  badge?: string;
}

export const CORE_NAV_ITEMS: SidebarNavItem[] = [
  { id: 'dashboard', icon: 'dashboard' },
  { id: 'library', icon: 'folder_open' },
  { id: 'new-project', icon: 'add_box' },
  { id: 'media', icon: 'perm_media' },
  { id: 'copilot', icon: 'auto_awesome', badge: 'LIVE' },
];

export const ENGINE_NAV_ITEMS: SidebarNavItem[] = [
  { id: 'music-analyzer', icon: 'graphic_eq' },
  { id: 'lyrics-studio', icon: 'lyrics' },
  { id: 'fx-beats', icon: 'equalizer' },
  { id: 'ai-director', icon: 'psychology' },
  { id: 'character-studio', icon: 'face_retouching_natural' },
  { id: 'environment-studio', icon: 'landscape' },
  { id: 'motion-studio', icon: 'animation' },
  { id: 'visualizer-studio', icon: 'waves' },
  { id: 'montage-studio', icon: 'auto_fix_high' },
  { id: 'timeline', icon: 'view_timeline' },
  { id: 'export-studio', icon: 'movie_edit' },
];

export interface SidebarProps {
  activeScreen: ScreenId;
  workspace: Workspace;
  navLabels: Record<ScreenId, string>;
  brandTitle: string;
  brandSubtitle: string;
  coreSectionLabel: string;
  enginesSectionLabel: string;
  nodesCountLabel: string;
  settingsLabel: string;
  prefsLabel: string;
  locale?: SupportedLanguage;
  sidebarLabels?: TranslationBundle['sidebar'];
  liveBadgeLabel?: string;
  closeMenuAriaLabel?: string;
  subtitleDrawerOpen?: boolean;
  subtitleCueCount?: number;
  onToggleSubtitleDrawer?: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenPreferences: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  activeScreen,
  workspace,
  navLabels,
  brandTitle,
  brandSubtitle,
  coreSectionLabel,
  enginesSectionLabel,
  nodesCountLabel,
  settingsLabel,
  prefsLabel,
  locale = 'en',
  sidebarLabels = en.sidebar,
  liveBadgeLabel,
  closeMenuAriaLabel = en.common.close,
  subtitleDrawerOpen = false,
  subtitleCueCount = 0,
  onToggleSubtitleDrawer,
  onNavigate,
  onOpenPreferences,
  onCloseMobile,
}: SidebarProps) {
  const storagePct = formatStorageUsagePercent(
    workspace.storageLimitGb,
    workspace.storageUsedGb
  );
  const storageFreeTb = formatStorageFreeTb(
    workspace.storageLimitGb,
    workspace.storageUsedGb,
    locale
  );

  return (
    <div className="flex flex-col h-full bg-surface-container-low border-r border-outline-variant/25 select-none">
      {/* Brand Wordmark */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-outline-variant/20 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(171,199,255,0.2)] group-hover:bg-primary/25 transition-colors shrink-0">
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
              movie_filter
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-extrabold tracking-[0.14em] text-on-surface leading-none truncate">
              {brandTitle}
            </div>
            <div className="font-label-code-sm text-[9px] tracking-[0.14em] text-primary uppercase mt-1 truncate">
              {brandSubtitle}
            </div>
          </div>
        </button>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
            aria-label={closeMenuAriaLabel}
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        )}
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <div className="px-2.5 mb-2 font-label-caps text-[10px] text-on-surface-variant/75 truncate">
            {coreSectionLabel}
          </div>
          <nav className="space-y-0.5" aria-label={coreSectionLabel}>
            {CORE_NAV_ITEMS.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  title={navLabels[item.id]}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                    active
                      ? 'bg-primary/15 text-primary border border-primary/30 shadow-[inset_0_0_12px_rgba(171,199,255,0.08)]'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-on-surface border border-transparent'
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="truncate">{navLabels[item.id]}</span>
                  </span>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-code-sm text-[9px] font-bold shrink-0">
                      {liveBadgeLabel || item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <div className="px-2.5 mb-2 font-label-caps text-[10px] text-on-surface-variant/75 flex items-center justify-between gap-2">
            <span className="truncate">{enginesSectionLabel}</span>
            <span className="font-label-code-sm text-[9px] text-secondary shrink-0">
              {nodesCountLabel}
            </span>
          </div>
          <nav className="space-y-0.5" aria-label={enginesSectionLabel}>
            {ENGINE_NAV_ITEMS.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  title={navLabels[item.id]}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50',
                    active
                      ? 'bg-secondary/15 text-secondary border border-secondary/35'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-on-surface border border-transparent'
                  )}
                >
                  <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{navLabels[item.id]}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Storage & Settings Footer */}
      <div className="p-3 border-t border-outline-variant/20 bg-surface-container-lowest/70 space-y-2.5 shrink-0">
        <div className="p-2.5 rounded-lg bg-surface-container border border-outline-variant/20 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-label-code-sm text-[10px]">
            <span className="text-on-surface-variant truncate">{sidebarLabels.vaultStorage}</span>
            <span className="text-tertiary font-semibold tabular-nums shrink-0">
              {formatMessage(sidebarLabels.availableCount, { free: storageFreeTb })}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-tertiary transition-all"
              style={{ width: `${Math.max(8, storagePct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1 font-label-code-sm text-[10px] text-on-surface-variant pt-0.5 tabular-nums">
            <span className="truncate">
              {formatMessage(sidebarLabels.storageSummary, {
                used: formatDecimal(workspace.storageUsedGb, locale, 1),
                limit: formatDecimal(workspace.storageLimitGb, locale, 0),
              })}
            </span>
            <span className="text-primary shrink-0">
              {workspace.nodeRegion.split('•')[0].trim()}
            </span>
          </div>
        </div>

        {onToggleSubtitleDrawer && (
          <button
            type="button"
            onClick={() => {
              onToggleSubtitleDrawer();
              onCloseMobile?.();
            }}
            aria-pressed={subtitleDrawerOpen}
            className={cn(
              'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] font-medium cursor-pointer transition-colors border',
              subtitleDrawerOpen
                ? 'bg-primary/15 text-primary border-primary/35'
                : 'bg-surface-container text-on-surface-variant border-outline-variant/20 hover:bg-surface-container-high hover:text-on-surface'
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                subtitles
              </span>
              <span className="truncate">{sidebarLabels.subtitleTranslatorBtn}</span>
            </span>
            {subtitleCueCount > 0 && (
              <span className="font-mono text-[10.5px] tabular-nums shrink-0 text-on-surface-variant">
                {subtitleCueCount}
              </span>
            )}
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            title={settingsLabel}
            className={cn(
              'flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[12px] font-medium cursor-pointer transition-colors min-w-0',
              activeScreen === 'settings'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            )}
          >
            <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
              settings
            </span>
            <span className="truncate">{settingsLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenPreferences}
            title={prefsLabel}
            className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[12px] font-medium bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface cursor-pointer transition-colors min-w-0"
          >
            <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
              tune
            </span>
            <span className="truncate">{prefsLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
