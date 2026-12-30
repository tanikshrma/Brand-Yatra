import { useState, type ComponentType } from 'react';
import {
  Briefcase,
  Building2,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { AppRoute } from '../data/services';
import { useCms } from '../context/CmsContext';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import {
  OverviewModule,
  type AdminModuleId,
} from '../components/admin/OverviewModule';
import { HomepageEditorModule } from '../components/admin/HomepageEditorModule';
import { AboutEditorModule } from '../components/admin/AboutEditorModule';
import { ServicesModule } from '../components/admin/ServicesModule';
import { ProjectsModule } from '../components/admin/ProjectsModule';
import { ClientsModule } from '../components/admin/ClientsModule';
import { ArticlesModule } from '../components/admin/ArticlesModule';
import { LeadsModule } from '../components/admin/LeadsModule';
import { MediaLibraryModule } from '../components/admin/MediaLibraryModule';
import { NavigationModule } from '../components/admin/NavigationModule';
import { SeoModule } from '../components/admin/SeoModule';
import { SettingsModule } from '../components/admin/SettingsModule';
import { AdminUsersModule } from '../components/admin/AdminUsersModule';

interface NavEntry {
  id: AdminModuleId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  group: 'Content' | 'Collections' | 'Operations' | 'System';
}

const ADMIN_NAV_ITEMS: NavEntry[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Content' },
  { id: 'homepage', label: 'Homepage', icon: Layers, group: 'Content' },
  { id: 'about', label: 'About Us', icon: FileText, group: 'Content' },
  { id: 'services', label: 'Services', icon: Briefcase, group: 'Collections' },
  { id: 'projects', label: 'Projects', icon: Compass, group: 'Collections' },
  { id: 'clients', label: 'Clients', icon: Building2, group: 'Collections' },
  { id: 'articles', label: 'Insights / Blogs', icon: Newspaper, group: 'Collections' },
  { id: 'leads', label: 'Leads / Inquiries', icon: Inbox, group: 'Operations' },
  { id: 'media', label: 'Media Library', icon: ImageIcon, group: 'Operations' },
  { id: 'navigation', label: 'Navigation', icon: Menu, group: 'System' },
  { id: 'seo', label: 'SEO Management', icon: Globe, group: 'System' },
  { id: 'settings', label: 'Website Settings', icon: Settings, group: 'System' },
  { id: 'admins', label: 'Admin Users', icon: Users, group: 'System' },
];

export function AdminPage({
  onNavigatePublic,
}: {
  onNavigatePublic: (path: AppRoute) => void;
}) {
  const { isAdmin, adminProfile, firebaseUser, logout, siteConfig } = useCms();
  const [activeModule, setActiveModule] = useState<AdminModuleId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const notify = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  if (!isAdmin) {
    return <AdminAuthGate onBackToSite={() => onNavigatePublic('/')} />;
  }

  const handleSelectModule = (id: AdminModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const groups: Array<NavEntry['group']> = [
    'Content',
    'Collections',
    'Operations',
    'System',
  ];

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#141414] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8C311] block">
            Brand Yatra
          </span>
          <h1 className="text-sm font-semibold tracking-tight text-white mt-0.5">
            CMS Admin Studio
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        data-lenis-prevent
      >
        {groups.map((group) => (
          <div key={group} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45 mb-1.5">
              {group}
            </p>
            {ADMIN_NAV_ITEMS.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectModule(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F8C311] text-[#111111] font-semibold'
                      : 'text-white/75 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3 bg-[#101010]">
        <div className="text-xs">
          <p className="font-medium text-white truncate">
            {adminProfile?.displayName || firebaseUser?.email}
          </p>
          <p className="text-[11px] text-[#F8C311] uppercase tracking-[0.1em] mt-0.5">
            {adminProfile?.role === 'super_admin' ? 'Super Admin' : 'Editor'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigatePublic('/')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-white/15 text-[11px] font-medium text-white/85 hover:bg-white/10 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            View Site
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded border border-white/15 text-[11px] font-medium text-white/85 hover:bg-white/10 cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111111] flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[150] lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-68 max-w-[82vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E6E5E0] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
              aria-label="Open CMS sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6B6A64]">
              {siteConfig.global.brandName} ·{' '}
              <span className="text-[#111111]">
                {ADMIN_NAV_ITEMS.find((n) => n.id === activeModule)?.label}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePublic('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:text-[#B58900] cursor-pointer"
          >
            Live Website
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </header>

        {toast && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div
              className={`px-4 py-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-4 ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto">
          {activeModule === 'overview' && (
            <OverviewModule
              onSelectModule={handleSelectModule}
              onNotify={notify}
            />
          )}
          {activeModule === 'homepage' && (
            <HomepageEditorModule onNotify={notify} />
          )}
          {activeModule === 'about' && <AboutEditorModule onNotify={notify} />}
          {activeModule === 'services' && (
            <ServicesModule
              onNotify={notify}
              onPreviewRoute={(path) => onNavigatePublic(path)}
            />
          )}
          {activeModule === 'projects' && (
            <ProjectsModule
              onNotify={notify}
              onPreviewRoute={(path) => onNavigatePublic(path)}
            />
          )}
          {activeModule === 'clients' && <ClientsModule onNotify={notify} />}
          {activeModule === 'articles' && (
            <ArticlesModule
              onNotify={notify}
              onPreviewRoute={(path) => onNavigatePublic(path)}
            />
          )}
          {activeModule === 'leads' && <LeadsModule onNotify={notify} />}
          {activeModule === 'media' && <MediaLibraryModule onNotify={notify} />}
          {activeModule === 'navigation' && (
            <NavigationModule onNotify={notify} />
          )}
          {activeModule === 'seo' && <SeoModule onNotify={notify} />}
          {activeModule === 'settings' && <SettingsModule onNotify={notify} />}
          {activeModule === 'admins' && <AdminUsersModule onNotify={notify} />}
        </main>
      </div>
    </div>
  );
}
