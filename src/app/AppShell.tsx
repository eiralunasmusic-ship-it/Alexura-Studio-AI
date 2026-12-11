import React, { useState } from 'react';
import { Sidebar } from '../components/navigation/Sidebar';
import { Topbar } from '../components/navigation/Topbar';
import { SubtitleSidebarPanel } from '../components/subtitles/SubtitleSidebarPanel';
import { useStudio } from '../context/StudioContext';
import type { ScreenId } from '../types/studio';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    screen,
    setScreen,
    currentUser,
    workspace,
    projects,
    mediaAssets,
    timelineCues,
    activeProjectSubtitles,
    subtitleSidebarOpen,
    setSubtitleSidebarOpen,
    activeProject,
    setActiveProjectId,
    neuralCredits,
    topUpCredits,
    signOut,
    setPreferencesOpen,
    setShortcutsModalOpen,
    renderJobs,
    setRenderModalOpen,
    language,
    setLanguage,
    t,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeRendersCount = renderJobs.filter((j) => j.status === 'Rendering').length;

  const handleNavigate = (id: ScreenId) => {
    setScreen(id);
    setMobileMenuOpen(false);
  };

  const toggleSubtitleDrawer = () => {
    setSubtitleSidebarOpen((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-30">
        <Sidebar
          activeScreen={screen}
          workspace={workspace}
          navLabels={t.nav}
          brandTitle={t.appBrand}
          brandSubtitle={t.appSubbrand}
          coreSectionLabel={t.coreWorkspace}
          enginesSectionLabel={t.studioEngines}
          nodesCountLabel={t.nodesCount}
          settingsLabel={t.topbar.settings}
          prefsLabel={t.topbar.prefs}
          locale={language}
          sidebarLabels={t.sidebar}
          closeMenuAriaLabel={t.common.close}
          subtitleDrawerOpen={subtitleSidebarOpen}
          subtitleCueCount={activeProjectSubtitles.length}
          onToggleSubtitleDrawer={toggleSubtitleDrawer}
          onNavigate={handleNavigate}
          onOpenPreferences={() => setPreferencesOpen(true)}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">
            <Sidebar
              activeScreen={screen}
              workspace={workspace}
              navLabels={t.nav}
              brandTitle={t.appBrand}
              brandSubtitle={t.appSubbrand}
              coreSectionLabel={t.coreWorkspace}
              enginesSectionLabel={t.studioEngines}
              nodesCountLabel={t.nodesCount}
              settingsLabel={t.topbar.settings}
              prefsLabel={t.topbar.prefs}
              locale={language}
              sidebarLabels={t.sidebar}
              closeMenuAriaLabel={t.common.close}
              subtitleDrawerOpen={subtitleSidebarOpen}
              subtitleCueCount={activeProjectSubtitles.length}
              onToggleSubtitleDrawer={toggleSubtitleDrawer}
              onNavigate={handleNavigate}
              onOpenPreferences={() => {
                setMobileMenuOpen(false);
                setPreferencesOpen(true);
              }}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar
          currentUser={currentUser}
          activeProject={activeProject}
          projects={projects}
          mediaAssets={mediaAssets}
          timelineCues={timelineCues}
          activeRendersCount={activeRendersCount}
          neuralCredits={neuralCredits}
          language={language}
          notifications={notifications}
          unreadNotificationsCount={unreadNotificationsCount}
          t={t}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectProject={setActiveProjectId}
          onNavigate={handleNavigate}
          onChangeLanguage={(lang) => void setLanguage(lang)}
          onOpenRenderQueue={() => setRenderModalOpen(true)}
          onTopUpCredits={(amount) => void topUpCredits(amount)}
          onMarkNotificationRead={(id) => void markNotificationRead(id)}
          onMarkAllNotificationsRead={() => void markAllNotificationsRead()}
          onDismissNotification={(id) => void dismissNotification(id)}
          onOpenPreferences={() => setPreferencesOpen(true)}
          onOpenShortcuts={() => setShortcutsModalOpen(true)}
          subtitleDrawerOpen={subtitleSidebarOpen}
          subtitleCueCount={activeProjectSubtitles.length}
          onToggleSubtitleDrawer={toggleSubtitleDrawer}
          onSignOut={signOut}
        />

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Desktop Right Collapsible Subtitle Translator Sidebar */}
      {subtitleSidebarOpen && (
        <aside className="hidden lg:block w-96 shrink-0 sticky top-0 h-screen z-30">
          <SubtitleSidebarPanel />
        </aside>
      )}

      {/* Mobile Right Slide-Over Subtitle Drawer */}
      {subtitleSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-sm"
            onClick={() => setSubtitleSidebarOpen(false)}
          />
          <aside className="relative w-96 max-w-[92vw] h-full z-10">
            <SubtitleSidebarPanel />
          </aside>
        </div>
      )}
    </div>
  );
}
