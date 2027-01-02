import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CornerDownLeft,
  ExternalLink,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import { useAdminTheme } from './ui';

export interface CommandItem {
  id: string;
  label: string;
  section: 'Navigation' | 'Quick Actions' | 'System';
  subtitle?: string;
  icon: typeof Search;
  keywords?: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  onNavigateTab,
  onViewSite,
  onToggleTheme,
  onLogout,
  isDark,
}: {
  open: boolean;
  onClose: () => void;
  navItems: Array<{
    id: string;
    label: string;
    group: string;
    icon: typeof Search;
  }>;
  onNavigateTab: (tabId: string, opts?: { createNew?: boolean; subTab?: string }) => void;
  onViewSite: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
  isDark: boolean;
}) {
  const { t } = useAdminTheme();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const navigation: CommandItem[] = navItems.map((entry) => ({
      id: `nav:${entry.id}`,
      label: entry.label,
      section: 'Navigation',
      subtitle: entry.group,
      icon: entry.icon,
      keywords: `${entry.label} ${entry.group} ${entry.id}`,
      onSelect: () => onNavigateTab(entry.id),
    }));

    const quick: CommandItem[] = [
      {
        id: 'quick:project',
        label: 'New Project',
        section: 'Quick Actions',
        subtitle: 'Create a portfolio case study',
        icon: Plus,
        keywords: 'add create project work portfolio',
        onSelect: () => onNavigateTab('projects', { createNew: true }),
      },
      {
        id: 'quick:article',
        label: 'New Article',
        section: 'Quick Actions',
        subtitle: 'Draft a blog or insight post',
        icon: Plus,
        keywords: 'add create article blog insight post',
        onSelect: () => onNavigateTab('articles', { createNew: true }),
      },
      {
        id: 'quick:service',
        label: 'New Service',
        section: 'Quick Actions',
        subtitle: 'Add a service offering',
        icon: Plus,
        keywords: 'add create service offering',
        onSelect: () => onNavigateTab('services', { createNew: true }),
      },
      {
        id: 'quick:page',
        label: 'New Website Page',
        section: 'Quick Actions',
        subtitle: 'Create a page record',
        icon: Plus,
        keywords: 'add create page route',
        onSelect: () => onNavigateTab('pages', { createNew: true }),
      },
      {
        id: 'quick:client',
        label: 'New Client',
        section: 'Quick Actions',
        subtitle: 'Add a partner logo',
        icon: Plus,
        keywords: 'add create client logo',
        onSelect: () => onNavigateTab('clients', { createNew: true }),
      },
    ];

    const system: CommandItem[] = [
      {
        id: 'sys:theme',
        label: isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        section: 'System',
        subtitle: 'Update workspace appearance',
        icon: isDark ? Sun : Moon,
        keywords: 'theme dark light appearance mode',
        onSelect: onToggleTheme,
      },
      {
        id: 'sys:site',
        label: 'View Public Website',
        section: 'System',
        subtitle: 'Open live Brand Yatra homepage',
        icon: ExternalLink,
        keywords: 'public site website preview live',
        onSelect: onViewSite,
      },
      {
        id: 'sys:logout',
        label: 'Sign Out',
        section: 'System',
        subtitle: 'End current administrator session',
        icon: LogOut,
        keywords: 'logout sign out exit',
        onSelect: onLogout,
      },
    ];

    return [...navigation, ...quick, ...system];
  }, [isDark, navItems, onLogout, onNavigateTab, onToggleTheme, onViewSite]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        (item.keywords || '').toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
        return;
      }
      if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, filtered, onClose, open]);

  if (!open || typeof document === 'undefined') return null;

  const sections: Array<CommandItem['section']> = ['Navigation', 'Quick Actions', 'System'];

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div
        data-admin-theme={t.isDark ? 'dark' : 'light'}
        className={`relative z-10 w-full max-w-xl rounded-[4px] border overflow-hidden shadow-[0_28px_72px_rgba(0,0,0,0.32)] ${
          t.isDark
            ? 'bg-[#141414] border-[#2C2C2C] text-[#F5F5F5]'
            : 'bg-[#FFFFFF] border-[#E5E5E2] text-[#171717]'
        }`}
      >
        <div className={`flex items-center gap-3 px-4 h-12 border-b ${t.border}`}>
          <Search className={`w-4 h-4 shrink-0 ${t.textSubtle}`} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a module, create content, or run an action…"
            className="flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[#8A8A84]"
          />
          <kbd
            className={`hidden sm:inline-block px-1.5 py-0.5 rounded-[4px] border text-[10px] font-mono ${t.border} ${t.textSubtle}`}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2" data-lenis-prevent>
          {filtered.length === 0 ? (
            <p className={`py-10 text-center text-[13px] ${t.textSubtle}`}>
              No matching commands found.
            </p>
          ) : (
            sections.map((section) => {
              const group = filtered.filter((item) => item.section === section);
              if (group.length === 0) return null;
              return (
                <div key={section} className="mb-2 last:mb-0">
                  <p
                    className={`px-2.5 pt-2 pb-1 text-[10.5px] font-semibold tracking-[0.06em] uppercase ${t.textSubtle}`}
                  >
                    {section}
                  </p>
                  {group.map((item) => {
                    const globalIdx = filtered.indexOf(item);
                    const active = globalIdx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => {
                          item.onSelect();
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[4px] text-left transition-colors cursor-pointer ${
                          active
                            ? t.isDark
                              ? 'bg-[#232323] text-[#FFFFFF]'
                              : 'bg-[#F3F3EF] text-[#171717]'
                            : t.isDark
                              ? 'text-[#D4D4D4]'
                              : 'text-[#3A3A36]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#F8C311]' : t.textSubtle
                            }`}
                          />
                          <span className="text-[13px] font-medium truncate">{item.label}</span>
                          {item.subtitle && (
                            <span className={`text-[12px] truncate hidden sm:inline ${t.textSubtle}`}>
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                        {active && (
                          <CornerDownLeft className={`w-3.5 h-3.5 shrink-0 ${t.textSubtle}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div
          className={`px-4 py-2 border-t ${t.border} ${t.tableHeaderBg} flex items-center justify-between text-[11px] ${t.textSubtle}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <ArrowRight className="w-3 h-3" />
            Use arrow keys to navigate, Enter to select
          </span>
          <span className="tabular-nums">{filtered.length} commands</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
