import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Moon,
  Search,
  SearchCheck,
  Settings,
  Shield,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { listLeads, type CmsActor } from '../cms/repository';
import type { LeadRecord } from '../cms/types';
import { useCms } from '../context/CmsContext';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AdminOverview } from '../components/admin/AdminOverview';
import { CommandPalette } from '../components/admin/CommandPalette';
import { PagesManager } from '../components/admin/PagesManager';
import { ProjectsManager } from '../components/admin/ProjectsManager';
import { ServicesManager } from '../components/admin/ServicesManager';
import { ArticlesManager } from '../components/admin/ArticlesManager';
import { ClientsManager } from '../components/admin/ClientsManager';
import { TestimonialsManager } from '../components/admin/TestimonialsManager';
import { LeadsManager } from '../components/admin/LeadsManager';
import { MediaManager } from '../components/admin/MediaManager';
import {
  SeoSettingsManager,
  WebsiteSettingsManager,
} from '../components/admin/SiteSettingsManagers';
import { AdminUsersManager } from '../components/admin/AdminUsersManager';
import { ActivityLogsManager } from '../components/admin/ActivityLogsManager';
import {
  AdminThemeContext,
  ToastProvider,
  formatRelativeTime,
  getAdminTheme,
  type AdminTheme,
} from '../components/admin/ui';
import { BrandLogo } from '../components/ui/BrandLogo';

type AdminTabId =
  | 'dashboard'
  | 'pages'
  | 'services'
  | 'projects'
  | 'articles'
  | 'clients'
  | 'testimonials'
  | 'media'
  | 'leads'
  | 'seo'
  | 'users'
  | 'activity'
  | 'settings';

interface NavEntry {
  id: AdminTabId;
  label: string;
  group: 'WORKSPACE' | 'CONTENT' | 'BUSINESS' | 'SYSTEM';
  icon: typeof LayoutDashboard;
  superAdminOnly?: boolean;
}

const NAV_ITEMS: NavEntry[] = [
  { id: 'dashboard', label: 'Overview', group: 'WORKSPACE', icon: LayoutDashboard },
  { id: 'pages', label: 'Website Pages', group: 'CONTENT', icon: FileText },
  { id: 'services', label: 'Services', group: 'CONTENT', icon: Wrench },
  { id: 'projects', label: 'Projects', group: 'CONTENT', icon: FolderKanban },
  { id: 'articles', label: 'Articles', group: 'CONTENT', icon: FileText },
  { id: 'clients', label: 'Clients', group: 'CONTENT', icon: Users },
  { id: 'testimonials', label: 'Testimonials', group: 'CONTENT', icon: MessageSquareQuote },
  { id: 'media', label: 'Media Library', group: 'CONTENT', icon: ImageIcon },
  { id: 'leads', label: 'Leads & Inquiries', group: 'BUSINESS', icon: Inbox },
  { id: 'seo', label: 'SEO Manager', group: 'BUSINESS', icon: SearchCheck },
  { id: 'users', label: 'Admin Users', group: 'SYSTEM', icon: Shield, superAdminOnly: true },
  { id: 'activity', label: 'Activity Logs', group: 'SYSTEM', icon: Activity, superAdminOnly: true },
  { id: 'settings', label: 'Settings', group: 'SYSTEM', icon: Settings },
];

const NAV_GROUPS: Array<NavEntry['group']> = ['WORKSPACE', 'CONTENT', 'BUSINESS', 'SYSTEM'];

function resolveInitialRoute(): { tab: AdminTabId; subTab?: string } {
  if (typeof window === 'undefined') return { tab: 'dashboard' };
  const suffix = window.location.pathname
    .replace(/^\/admin\/?/, '')
    .split('/')[0]
    .trim()
    .toLowerCase();
  if (suffix === 'homepage') return { tab: 'pages', subTab: 'homepage' };
  if (suffix === 'navigation') return { tab: 'settings', subTab: 'navigation' };
  const valid = NAV_ITEMS.find((item) => item.id === suffix);
  return { tab: valid ? valid.id : 'dashboard' };
}

export function AdminPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const {
    adminProfile,
    verifiedRole,
    isAdmin,
    isSuperAdmin,
    authReady,
    logout,
  } = useCms();

  const initialRoute = useMemo(() => resolveInitialRoute(), []);

  const [theme, setTheme] = useState<AdminTheme>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('by_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });
  const [activeTab, setActiveTab] = useState<AdminTabId>(initialRoute.tab);
  const [pagesSubTab, setPagesSubTab] = useState<string>(initialRoute.tab === 'pages' && initialRoute.subTab ? initialRoute.subTab : 'pages');
  const [settingsSubTab, setSettingsSubTab] = useState<string>(initialRoute.tab === 'settings' && initialRoute.subTab ? initialRoute.subTab : 'general');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newLeads, setNewLeads] = useState<LeadRecord[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const themeTokens = useMemo(() => getAdminTheme(theme), [theme]);

  const setAdminTheme = useCallback((next: AdminTheme) => {
    setTheme(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('by_admin_theme', next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: AdminTheme = prev === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('by_admin_theme', next);
      }
      return next;
    });
  }, []);

  /* Keep robots strictly noindex across /admin */
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = 'Brand Yatra — Studio CMS';
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow');
  }, []);

  /* Sync root scrollbar theme with Admin Dashboard dark/light mode */
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.adminTheme = theme;
    return () => {
      delete root.dataset.adminTheme;
    };
  }, [theme]);

  /* Global Cmd/Ctrl+K shortcut for Command Palette */
  useEffect(() => {
    if (!isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdmin]);

  /* Close top-bar popovers on outside click */
  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (notifOpen && !notifRef.current?.contains(target)) setNotifOpen(false);
      if (profileOpen && !profileRef.current?.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [notifOpen, profileOpen]);

  /* Load real recent "new" leads strictly for notifications popover */
  useEffect(() => {
    if (!isAdmin) {
      setNewLeads([]);
      return;
    }
    let active = true;
    listLeads()
      .then((items) => {
        if (!active) return;
        setNewLeads(items.filter((item) => item.status === 'new').slice(0, 6));
      })
      .catch(() => {
        if (active) setNewLeads([]);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, activeTab]);

  /* Sync sub-tab with browser URL cleanly */
  const handleSelectTab = useCallback(
    (tabId: string, opts?: { subTab?: string }) => {
      if (tabId === 'homepage') {
        setActiveTab('pages');
        setPagesSubTab('homepage');
        setMobileMenuOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        if (typeof window !== 'undefined' && window.location.pathname !== '/admin/homepage') {
          window.history.replaceState({}, '', '/admin/homepage');
        }
        return;
      }
      if (tabId === 'navigation') {
        setActiveTab('settings');
        setSettingsSubTab('navigation');
        setMobileMenuOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        if (typeof window !== 'undefined' && window.location.pathname !== '/admin/navigation') {
          window.history.replaceState({}, '', '/admin/navigation');
        }
        return;
      }
      const entry = NAV_ITEMS.find((item) => item.id === tabId);
      if (!entry) return;
      if (entry.superAdminOnly && !isSuperAdmin) return;
      setActiveTab(entry.id);
      if (entry.id === 'pages' && opts?.subTab) setPagesSubTab(opts.subTab);
      if (entry.id === 'settings' && opts?.subTab) setSettingsSubTab(opts.subTab);
      setMobileMenuOpen(false);
      setNotifOpen(false);
      setProfileOpen(false);
      const nextUrl = entry.id === 'dashboard' ? '/admin' : `/admin/${entry.id}`;
      if (typeof window !== 'undefined' && window.location.pathname !== nextUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
    },
    [isSuperAdmin]
  );

  /* Prevent unauthorized direct URL access to super_admin modules */
  useEffect(() => {
    const current = NAV_ITEMS.find((item) => item.id === activeTab);
    if (authReady && isAdmin && current?.superAdminOnly && !isSuperAdmin) {
      setActiveTab('dashboard');
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/admin');
      }
    }
  }, [activeTab, authReady, isAdmin, isSuperAdmin]);

  const actor = useMemo<CmsActor | null>(() => {
    if (!adminProfile || !verifiedRole) return null;
    return {
      uid: adminProfile.uid,
      email: adminProfile.email,
      role: verifiedRole,
    };
  }, [adminProfile, verifiedRole]);

  const themeContextValue = useMemo(
    () => ({ theme, t: themeTokens, toggleTheme, setTheme: setAdminTheme }),
    [setAdminTheme, theme, themeTokens, toggleTheme]
  );

  if (!authReady || !isAdmin || !adminProfile || !verifiedRole || !actor) {
    return (
      <ToastProvider>
        <AdminThemeContext.Provider value={themeContextValue}>
          <AdminAuthGate onNavigateHome={() => onNavigate('/')} />
        </AdminThemeContext.Provider>
      </ToastProvider>
    );
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.superAdminOnly || isSuperAdmin);
  const currentEntry = visibleNavItems.find((item) => item.id === activeTab) || visibleNavItems[0];
  const initials = (adminProfile.displayName || adminProfile.email || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full text-[#F5F5F5]" data-admin-sidebar="true">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#242424] shrink-0">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className={`mx-auto w-8 h-8 rounded-[4px] flex items-center justify-center p-1.5 cursor-pointer transition-colors ${
              theme === 'light'
                ? 'bg-white hover:bg-[#F7F7F5]'
                : 'bg-[#1E1E1E] hover:bg-[#262626]'
            }`}
            aria-label="Brand Yatra CMS"
          >
            <img
              src={
                theme === 'light'
                  ? '/brand/logo-mark-colored.png'
                  : '/assets/brandyatra/Logo%20Mark%20white.png'
              }
              alt="Brand Yatra"
              className="w-full h-full object-contain block"
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="flex items-center gap-2.5 focus:outline-none cursor-pointer"
          >
            <BrandLogo size="sm" variant="white" />
          </button>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-[4px] text-[#9A9A9A] hover:text-white hover:bg-[#222222]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5" data-lenis-prevent>
        {NAV_GROUPS.map((group) => {
          const items = visibleNavItems.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-0.5">
              {(!collapsed || isMobile) && (
                <p className="px-2.5 pb-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-[#6E6E6E]">
                  {group}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badgeCount = item.id === 'leads' ? newLeads.length : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[4px] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#232323] text-[#FFFFFF]'
                        : 'text-[#A0A0A0] hover:text-[#FFFFFF] hover:bg-[#1E1E1E]'
                    } ${collapsed && !isMobile ? 'justify-center px-0' : ''}`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#F8C311]' : 'text-[#7A7A7A]'
                      }`}
                    />
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {badgeCount > 0 && (
                          <span className="text-[11px] font-semibold tabular-nums text-[#F8C311]">
                            {badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom Utility Rail */}
      <div className="p-2.5 border-t border-[#242424] space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          title={collapsed && !isMobile ? 'View Website' : undefined}
          className={`w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[4px] text-[12.5px] font-medium text-[#9A9A9A] hover:text-[#FFFFFF] hover:bg-[#1E1E1E] transition-colors cursor-pointer ${
            collapsed && !isMobile ? 'justify-center px-0' : ''
          }`}
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>View Website</span>}
        </button>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[4px] text-[12.5px] font-medium text-[#9A9A9A] hover:text-[#FFFFFF] hover:bg-[#1E1E1E] transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronLeft className="w-4 h-4 shrink-0" />
            )}
            {!collapsed && <span>Collapse Sidebar</span>}
          </button>
        )}
      </div>
    </div>
  );

  const renderModule = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <AdminOverview
            actor={actor}
            isSuperAdmin={isSuperAdmin}
            displayName={adminProfile.displayName}
            onNavigateTab={handleSelectTab}
          />
        );
      case 'pages':
        return (
          <PagesManager
            actor={actor}
            isSuperAdmin={isSuperAdmin}
            initialView={pagesSubTab === 'homepage' ? 'homepage' : 'pages'}
          />
        );
      case 'services':
        return <ServicesManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'projects':
        return <ProjectsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'articles':
        return <ArticlesManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'clients':
        return <ClientsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'testimonials':
        return <TestimonialsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'media':
        return <MediaManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'leads':
        return <LeadsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'seo':
        return <SeoSettingsManager actor={actor} />;
      case 'users':
        return <AdminUsersManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'activity':
        return <ActivityLogsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'settings':
        return (
          <WebsiteSettingsManager
            actor={actor}
            initialTab={settingsSubTab}
          />
        );
      default:
        return (
          <AdminOverview
            actor={actor}
            isSuperAdmin={isSuperAdmin}
            displayName={adminProfile.displayName}
            onNavigateTab={handleSelectTab}
          />
        );
    }
  };

  return (
    <ToastProvider>
      <AdminThemeContext.Provider value={themeContextValue}>
        <div
          data-admin-theme={theme}
          className={`by-admin-shell min-h-screen flex cursor-auto ${themeTokens.pageBg}`}
        >
          {/* Desktop Fixed Collapsible Obsidian Sidebar */}
          <aside
            className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 transition-all duration-200 ${themeTokens.sidebarBg} ${
              collapsed ? 'w-[68px]' : 'w-[248px]'
            }`}
          >
            {renderSidebarContent(false)}
          </aside>

          {/* Mobile Drawer Sidebar */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-[1px]"
                onClick={() => setMobileMenuOpen(false)}
              />
              <aside className="relative z-10 w-[264px] max-w-[82vw] h-full bg-[#141414] border-r border-[#242424]">
                {renderSidebarContent(true)}
              </aside>
            </div>
          )}

          {/* Main Workspace Shell */}
          <div
            className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
              collapsed ? 'lg:pl-[68px]' : 'lg:pl-[248px]'
            }`}
          >
            {/* Compact Top Navigation */}
            <header
              className={`sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 backdrop-blur-md ${themeTokens.headerBg}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className={`lg:hidden p-1.5 -ml-1.5 rounded-[4px] ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 text-[13px] min-w-0"
                >
                  <span className={`hidden sm:inline ${themeTokens.textSubtle}`}>
                    {currentEntry.group.charAt(0) + currentEntry.group.slice(1).toLowerCase()}
                  </span>
                  <span className={`hidden sm:inline ${themeTokens.textSubtle}`}>/</span>
                  <span className={`font-semibold truncate ${themeTokens.text}`}>
                    {currentEntry.label}
                  </span>
                </nav>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Command Palette / Global Search Trigger */}
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className={`flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-[4px] border text-[12.5px] transition-colors cursor-pointer ${themeTokens.border} ${
                    themeTokens.isDark
                      ? 'bg-[#141414] text-[#8E8E8E] hover:border-[#3A3A3A] hover:text-white'
                      : 'bg-[#F7F7F5] text-[#747474] hover:border-[#D4D4CE] hover:text-[#171717]'
                  }`}
                  aria-label="Search or open command palette"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline whitespace-nowrap">Search…</span>
                </button>

                {/* Notifications Popover */}
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((prev) => !prev);
                      setProfileOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {newLeads.length > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#F8C311]" />
                    )}
                  </button>
                  {notifOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] shadow-[0_18px_48px_rgba(0,0,0,0.16)] z-50 overflow-hidden ${themeTokens.modalBg}`}
                    >
                      <div
                        className={`px-4 py-3 border-b ${themeTokens.border} flex items-center justify-between`}
                      >
                        <span className="text-[12.5px] font-semibold">
                          New Inquiries ({newLeads.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('leads')}
                          className={`text-[12px] font-medium hover:underline cursor-pointer ${
                            themeTokens.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'
                          }`}
                        >
                          View all
                        </button>
                      </div>
                      {newLeads.length === 0 ? (
                        <p className={`px-4 py-6 text-[12.5px] text-center ${themeTokens.textSubtle}`}>
                          No unread inquiries right now.
                        </p>
                      ) : (
                        <ul className={`divide-y ${themeTokens.divider} max-h-72 overflow-y-auto`}>
                          {newLeads.map((lead) => (
                            <li key={lead.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectTab('leads')}
                                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${themeTokens.hoverBg}`}
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <p className={`text-[12.5px] font-medium truncate ${themeTokens.text}`}>
                                    {lead.fullName}
                                  </p>
                                  <span className={`text-[11px] shrink-0 tabular-nums ${themeTokens.textSubtle}`}>
                                    {formatRelativeTime(lead.createdAtMs)}
                                  </span>
                                </div>
                                <p className={`text-[11.5px] truncate mt-0.5 ${themeTokens.textSubtle}`}>
                                  {lead.service}
                                  {lead.company ? ` · ${lead.company}` : ''}
                                </p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                {/* Theme Switcher */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className={`w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                  aria-label="Toggle workspace theme"
                  title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                {/* View Website Action */}
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${themeTokens.border} ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View Website</span>
                </button>

                {/* Profile Menu */}
                <div ref={profileRef} className={`relative pl-2 border-l ${themeTokens.border}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((prev) => !prev);
                      setNotifOpen(false);
                    }}
                    className={`flex items-center gap-2 h-8 pl-1 pr-2 rounded-[4px] transition-colors cursor-pointer ${themeTokens.hoverBg}`}
                    aria-label="Administrator profile menu"
                  >
                    <span className="w-6 h-6 rounded-[4px] bg-[#141414] text-[#F8C311] text-[10.5px] font-semibold flex items-center justify-center shrink-0">
                      {initials}
                    </span>
                    <span className={`hidden xl:inline text-[12.5px] font-medium max-w-[120px] truncate ${themeTokens.text}`}>
                      {adminProfile.displayName}
                    </span>
                  </button>
                  {profileOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-60 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.16)] z-50 ${themeTokens.modalBg}`}
                    >
                      <div className={`px-2.5 py-2 border-b ${themeTokens.border} mb-1`}>
                        <p className={`text-[12.5px] font-semibold truncate ${themeTokens.text}`}>
                          {adminProfile.displayName}
                        </p>
                        <p className={`text-[11.5px] truncate ${themeTokens.textSubtle}`}>
                          {adminProfile.email}
                        </p>
                        <p className={`text-[11px] font-mono mt-1 ${themeTokens.textMuted}`}>
                          {verifiedRole === 'super_admin' ? 'Super Admin' : 'Editor'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('settings', { subTab: 'preferences' })}
                        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-[12.5px] transition-colors cursor-pointer ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                      >
                        <Settings className="w-3.5 h-3.5" />
                        Preferences
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('/')}
                        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-[12.5px] transition-colors cursor-pointer ${themeTokens.textMuted} ${themeTokens.hoverBg}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Public Site
                      </button>
                      <div className={`my-1 border-t ${themeTokens.border}`} />
                      <button
                        type="button"
                        onClick={logout}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-[12.5px] text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
              {renderModule()}
            </main>

            <footer
              className={`px-4 sm:px-6 lg:px-8 py-3.5 border-t ${themeTokens.border} flex flex-wrap items-center justify-between gap-2 text-[11.5px] ${themeTokens.textSubtle}`}
            >
              <span>Brand Yatra Studio CMS</span>
              <span>
                {verifiedRole === 'super_admin' ? 'Super Admin' : 'Editor'} session
              </span>
            </footer>
          </div>

          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            navItems={visibleNavItems}
            onNavigateTab={(tabId, opts) => handleSelectTab(tabId, opts)}
            onViewSite={() => onNavigate('/')}
            onToggleTheme={toggleTheme}
            onLogout={logout}
            isDark={theme === 'dark'}
          />
        </div>
      </AdminThemeContext.Provider>
    </ToastProvider>
  );
}
