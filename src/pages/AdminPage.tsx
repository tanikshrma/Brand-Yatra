import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquareQuote,
  Moon,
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
import { PagesManager } from '../components/admin/PagesManager';
import { HomepageManager } from '../components/admin/HomepageManager';
import { ProjectsManager } from '../components/admin/ProjectsManager';
import { ServicesManager } from '../components/admin/ServicesManager';
import { ArticlesManager } from '../components/admin/ArticlesManager';
import { ClientsManager } from '../components/admin/ClientsManager';
import { TestimonialsManager } from '../components/admin/TestimonialsManager';
import { LeadsManager } from '../components/admin/LeadsManager';
import { MediaManager } from '../components/admin/MediaManager';
import {
  NavigationManager,
  SeoSettingsManager,
  WebsiteSettingsManager,
} from '../components/admin/SiteSettingsManagers';
import { AdminUsersManager } from '../components/admin/AdminUsersManager';
import { ActivityLogsManager } from '../components/admin/ActivityLogsManager';
import {
  AdminThemeContext,
  ToastProvider,
  formatAdminDateTime,
  getAdminTheme,
  type AdminTheme,
} from '../components/admin/ui';
import { BrandLogo } from '../components/ui/BrandLogo';

type AdminTabId =
  | 'dashboard'
  | 'pages'
  | 'homepage'
  | 'projects'
  | 'services'
  | 'articles'
  | 'clients'
  | 'testimonials'
  | 'leads'
  | 'media'
  | 'navigation'
  | 'seo'
  | 'settings'
  | 'users'
  | 'activity';

interface NavEntry {
  id: AdminTabId;
  label: string;
  group: 'Content' | 'Growth' | 'Configuration' | 'Administration';
  icon: typeof LayoutDashboard;
  superAdminOnly?: boolean;
}

const NAV_ITEMS: NavEntry[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Content', icon: LayoutDashboard },
  { id: 'pages', label: 'Website Pages', group: 'Content', icon: FileText },
  { id: 'homepage', label: 'Homepage Sections', group: 'Content', icon: LayoutTemplate },
  { id: 'projects', label: 'Projects', group: 'Content', icon: FolderKanban },
  { id: 'services', label: 'Services', group: 'Content', icon: Wrench },
  { id: 'articles', label: 'Blog / Insights', group: 'Content', icon: FileText },
  { id: 'clients', label: 'Clients', group: 'Growth', icon: Users },
  { id: 'testimonials', label: 'Testimonials', group: 'Growth', icon: MessageSquareQuote },
  { id: 'leads', label: 'Leads / Enquiries', group: 'Growth', icon: Inbox },
  { id: 'media', label: 'Media Library', group: 'Growth', icon: ImageIcon },
  { id: 'navigation', label: 'Navigation & Footer', group: 'Configuration', icon: Compass },
  { id: 'seo', label: 'SEO Settings', group: 'Configuration', icon: SearchCheck },
  { id: 'settings', label: 'Website Settings', group: 'Configuration', icon: Settings },
  { id: 'users', label: 'Admin Users & Roles', group: 'Administration', icon: Shield, superAdminOnly: true },
  { id: 'activity', label: 'Activity Logs', group: 'Administration', icon: Activity, superAdminOnly: true },
];

const NAV_GROUPS: Array<NavEntry['group']> = [
  'Content',
  'Growth',
  'Configuration',
  'Administration',
];

function resolveInitialTab(): AdminTabId {
  if (typeof window === 'undefined') return 'dashboard';
  const suffix = window.location.pathname
    .replace(/^\/admin\/?/, '')
    .split('/')[0]
    .trim()
    .toLowerCase();
  const valid = NAV_ITEMS.find((item) => item.id === suffix);
  return valid ? valid.id : 'dashboard';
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

  const [theme, setTheme] = useState<AdminTheme>(() => {
    if (typeof window === 'undefined') return 'dark';
    return window.localStorage.getItem('by_admin_theme') === 'light' ? 'light' : 'dark';
  });
  const [activeTab, setActiveTab] = useState<AdminTabId>(resolveInitialTab);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [newLeads, setNewLeads] = useState<LeadRecord[]>([]);

  const themeTokens = useMemo(() => getAdminTheme(theme), [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: AdminTheme = prev === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('by_admin_theme', next);
      }
      return next;
    });
  };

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

  /* Load real recent "new" leads strictly for the notification popover */
  useEffect(() => {
    if (!isAdmin) {
      setNewLeads([]);
      return;
    }
    let active = true;
    listLeads()
      .then((items) => {
        if (!active) return;
        setNewLeads(items.filter((item) => item.status === 'new').slice(0, 5));
      })
      .catch(() => {
        if (active) setNewLeads([]);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, activeTab]);

  /* Sync sub-tab with browser URL cleanly */
  const handleSelectTab = (tabId: string) => {
    const entry = NAV_ITEMS.find((item) => item.id === tabId);
    if (!entry) return;
    if (entry.superAdminOnly && !isSuperAdmin) return;
    setActiveTab(entry.id);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    const nextUrl = entry.id === 'dashboard' ? '/admin' : `/admin/${entry.id}`;
    if (typeof window !== 'undefined' && window.location.pathname !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  };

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
    () => ({ theme, t: themeTokens, toggleTheme }),
    [theme, themeTokens]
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

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className={`flex items-center justify-between px-4 h-16 border-b ${themeTokens.border} shrink-0`}>
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="mx-auto font-heading text-xl text-[#F8C311] tracking-wider"
            aria-label="Brand Yatra CMS"
          >
            BY
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="focus:outline-none"
          >
            <BrandLogo size="sm" variant={themeTokens.isDark ? 'white' : 'black'} />
          </button>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className={`p-1.5 ${themeTokens.textMuted} hover:text-[#F8C311]`}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5" data-lenis-prevent>
        {NAV_GROUPS.map((group) => {
          const items = visibleNavItems.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-1">
              {(!collapsed || isMobile) && (
                <p className={`px-3 pb-1 text-[11px] font-medium tracking-wide ${themeTokens.textSubtle}`}>
                  {group}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? themeTokens.activeNav
                        : `${themeTokens.textMuted} ${themeTokens.hoverBg}`
                    } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className={`p-3 border-t ${themeTokens.border} space-y-1 shrink-0`}>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium ${themeTokens.textMuted} ${themeTokens.hoverBg} ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>View Public Site</span>}
        </button>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium ${themeTokens.textMuted} ${themeTokens.hoverBg} ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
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
            onNavigateTab={handleSelectTab}
          />
        );
      case 'pages':
        return <PagesManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'homepage':
        return <HomepageManager actor={actor} />;
      case 'projects':
        return <ProjectsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'services':
        return <ServicesManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'articles':
        return <ArticlesManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'clients':
        return <ClientsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'testimonials':
        return <TestimonialsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'leads':
        return <LeadsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'media':
        return <MediaManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'navigation':
        return <NavigationManager actor={actor} />;
      case 'seo':
        return <SeoSettingsManager actor={actor} />;
      case 'settings':
        return <WebsiteSettingsManager actor={actor} />;
      case 'users':
        return <AdminUsersManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      case 'activity':
        return <ActivityLogsManager actor={actor} isSuperAdmin={isSuperAdmin} />;
      default:
        return (
          <AdminOverview
            actor={actor}
            isSuperAdmin={isSuperAdmin}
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
          className={`min-h-screen flex cursor-auto ${themeTokens.pageBg}`}
        >
          {/* Desktop Fixed/Collapsible Sidebar */}
          <aside
            className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 transition-all duration-200 ${themeTokens.sidebarBg} ${
              collapsed ? 'w-[72px]' : 'w-[256px]'
            }`}
          >
            {renderSidebarContent(false)}
          </aside>

          {/* Mobile Drawer Sidebar */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="absolute inset-0 bg-black/70"
                onClick={() => setMobileMenuOpen(false)}
              />
              <aside className={`relative z-10 w-[264px] max-w-[82vw] h-full ${themeTokens.sidebarBg}`}>
                {renderSidebarContent(true)}
              </aside>
            </div>
          )}

          {/* Main Content Shell */}
          <div
            className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
              collapsed ? 'lg:pl-[72px]' : 'lg:pl-[256px]'
            }`}
          >
            <header
              className={`sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 backdrop-blur-md ${themeTokens.headerBg}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className={`lg:hidden p-2 -ml-2 ${themeTokens.textMuted} hover:text-[#F8C311]`}
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                  <span className={`${themeTokens.textSubtle} hidden sm:inline`}>Studio CMS</span>
                  <span className={`${themeTokens.textSubtle} hidden sm:inline`}>/</span>
                  <span className={`font-medium truncate ${themeTokens.text}`}>
                    {currentEntry.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Real New Enquiries Notifications Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    className={`relative p-2 transition-colors ${themeTokens.textMuted} hover:text-[#F8C311]`}
                    aria-label="Recent enquiries notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {newLeads.length > 0 && (
                      <span className="absolute top-1 right-1 text-[9px] font-bold leading-none bg-[#F8C311] text-[#0D0D0D] px-1 py-0.5 tabular-nums">
                        {newLeads.length}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] shadow-2xl z-50 ${themeTokens.modalBg}`}
                    >
                      <div className={`px-4 py-3 border-b ${themeTokens.border} flex items-center justify-between`}>
                        <span className="text-xs font-semibold">New Enquiries ({newLeads.length})</span>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('leads')}
                          className="text-xs text-[#F8C311] hover:underline"
                        >
                          Open Leads
                        </button>
                      </div>
                      {newLeads.length === 0 ? (
                        <p className={`px-4 py-5 text-xs text-center ${themeTokens.textSubtle}`}>
                          No unread enquiries right now.
                        </p>
                      ) : (
                        <ul className={`divide-y ${themeTokens.divider}`}>
                          {newLeads.map((lead) => (
                            <li key={lead.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectTab('leads')}
                                className={`w-full text-left px-4 py-3 ${themeTokens.hoverBg}`}
                              >
                                <p className={`text-xs font-medium ${themeTokens.text}`}>{lead.fullName}</p>
                                <p className={`text-[11px] truncate ${themeTokens.textSubtle}`}>
                                  {lead.service} · {formatAdminDateTime(lead.createdAtMs)}
                                </p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                {/* Theme Toggle (Admin-scoped; never affects public website) */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className={`p-2 transition-colors ${themeTokens.textMuted} hover:text-[#F8C311]`}
                  aria-label="Toggle admin theme"
                  title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                {/* Admin Identity */}
                <div className={`hidden sm:flex items-center gap-2 pl-2 ml-1 border-l ${themeTokens.border}`}>
                  <div className="text-right leading-tight">
                    <p className={`text-xs font-medium ${themeTokens.text}`}>
                      {adminProfile.displayName}
                    </p>
                    <p className={`text-[11px] font-mono ${themeTokens.textSubtle}`}>
                      {verifiedRole}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className={`p-2 transition-colors ${themeTokens.textMuted} hover:text-[#F87171]`}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </header>

            <main className="flex-1 px-4 sm:px-6 lg:px-8 py-7 max-w-[1440px] w-full mx-auto">
              {renderModule()}
            </main>

            <footer
              className={`px-4 sm:px-6 lg:px-8 py-4 border-t ${themeTokens.border} flex flex-wrap items-center justify-between gap-2 text-xs ${themeTokens.textSubtle}`}
            >
              <span>Brand Yatra Studio CMS</span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                Role-verified session ({verifiedRole})
              </span>
            </footer>
          </div>
        </div>
      </AdminThemeContext.Provider>
    </ToastProvider>
  );
}
