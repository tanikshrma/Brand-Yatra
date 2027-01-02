import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Globe,
  Image as ImageIcon,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  getSiteConfigDraft,
  publishSiteConfig,
  saveSiteConfigDraft,
  type CmsActor,
} from '../../cms/repository';
import type { GlobalSiteSettings, NavigationConfig, SeoConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { isFirebaseConfigured, missingFirebaseEnvVars } from '../../lib/firebase';
import { fetchMediaServiceStatus } from '../../lib/cloudinary';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  Field,
  ImageUploadField,
  PageHeader,
  SegmentedTabs,
  TextArea,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

/* ============================================================================
 * Navigation & Footer Manager (site_config/navigation)
 * ============================================================================ */

export function NavigationManager({
  actor,
  embedded = false,
}: {
  actor: CmsActor;
  embedded?: boolean;
}) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const [draft, setDraft] = useState<NavigationConfig>(() => structuredClone(siteConfig.navigation));
  const [baseline, setBaseline] = useState(() => JSON.stringify(siteConfig.navigation));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('navigation')
      .then((res) => {
        if (!active) return;
        const next = res?.payload ? structuredClone(res.payload) : structuredClone(siteConfig.navigation);
        setDraft(next);
        setBaseline(JSON.stringify(next));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [siteConfig.navigation]);

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline]);
  useUnsavedGuard(isDirty);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'navigation', draft);
      setBaseline(JSON.stringify(draft));
      pushToast('Navigation draft saved.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setSaving(true);
    try {
      await publishSiteConfig(actor, 'navigation', draft);
      await refreshPublicContent({ bypassCache: true });
      setBaseline(JSON.stringify(draft));
      pushToast('Navigation & footer links published.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <>
      <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
        <Save className="w-3.5 h-3.5" />
        Save Draft
      </AdminButton>
      <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
        <Upload className="w-3.5 h-3.5" />
        Publish Live
      </AdminButton>
    </>
  );

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title="Navigation & Footer"
          description="Manage header navigation items and footer quick links."
          actions={actions}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`text-[13px] ${t.textSubtle}`}>
            Configure primary header navigation links and footer quick links.
          </p>
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        </div>
      )}

      <UnsavedChangesBanner
        visible={isDirty}
        onDiscard={() => setDraft(JSON.parse(baseline) as NavigationConfig)}
        onSave={saveDraft}
        saving={saving}
        saveLabel="Save Draft"
      />

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <div className="flex items-center justify-between">
          <h3 className={`text-[14px] font-semibold ${t.text}`}>Header Navigation Items</h3>
          <AdminButton
            size="sm"
            variant="secondary"
            onClick={() =>
              setDraft({
                ...draft,
                headerItems: [...draft.headerItems, { label: 'New Link', href: '/' }],
              })
            }
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </AdminButton>
        </div>
        <div className="space-y-2.5">
          {draft.headerItems.map((item, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-5">
                <TextInput
                  value={item.label}
                  onChange={(e) => {
                    const next = [...draft.headerItems];
                    next[idx] = { ...item, label: e.target.value };
                    setDraft({ ...draft, headerItems: next });
                  }}
                  placeholder="Label"
                />
              </div>
              <div className="sm:col-span-6">
                <TextInput
                  value={item.href}
                  onChange={(e) => {
                    const next = [...draft.headerItems];
                    next[idx] = { ...item, href: e.target.value };
                    setDraft({ ...draft, headerItems: next });
                  }}
                  placeholder="/about"
                />
              </div>
              <div className="sm:col-span-1 text-right">
                <AdminButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      headerItems: draft.headerItems.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label="Remove header link"
                >
                  <Trash2 className="w-4 h-4 text-[#DC2626]" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <div className="flex items-center justify-between">
          <h3 className={`text-[14px] font-semibold ${t.text}`}>Footer Quick Links</h3>
          <AdminButton
            size="sm"
            variant="secondary"
            onClick={() =>
              setDraft({
                ...draft,
                footerQuickLinks: [...draft.footerQuickLinks, { label: 'Link', href: '/' }],
              })
            }
          >
            <Plus className="w-3.5 h-3.5" />
            Add Link
          </AdminButton>
        </div>
        <div className="space-y-2.5">
          {draft.footerQuickLinks.map((item, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-5">
                <TextInput
                  value={item.label}
                  onChange={(e) => {
                    const next = [...draft.footerQuickLinks];
                    next[idx] = { ...item, label: e.target.value };
                    setDraft({ ...draft, footerQuickLinks: next });
                  }}
                />
              </div>
              <div className="sm:col-span-6">
                <TextInput
                  value={item.href}
                  onChange={(e) => {
                    const next = [...draft.footerQuickLinks];
                    next[idx] = { ...item, href: e.target.value };
                    setDraft({ ...draft, footerQuickLinks: next });
                  }}
                />
              </div>
              <div className="sm:col-span-1 text-right">
                <AdminButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      footerQuickLinks: draft.footerQuickLinks.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label="Remove footer link"
                >
                  <Trash2 className="w-4 h-4 text-[#DC2626]" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * SEO Settings Manager (site_config/seo)
 * ============================================================================ */

export function SeoSettingsManager({ actor }: { actor: CmsActor }) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const [draft, setDraft] = useState<SeoConfig>(() => structuredClone(siteConfig.seo));
  const [baseline, setBaseline] = useState(() => JSON.stringify(siteConfig.seo));
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const routes = Object.keys(draft.routes);
  const [selectedRoute, setSelectedRoute] = useState<string>(routes[0] || '/');

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('seo')
      .then((res) => {
        if (!active) return;
        const next = res?.payload ? structuredClone(res.payload) : structuredClone(siteConfig.seo);
        setDraft(next);
        setBaseline(JSON.stringify(next));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [siteConfig.seo]);

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline]);
  useUnsavedGuard(isDirty);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'seo', draft);
      setBaseline(JSON.stringify(draft));
      pushToast('SEO settings draft saved.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setSaving(true);
    try {
      await publishSiteConfig(actor, 'seo', draft);
      await refreshPublicContent({ bypassCache: true });
      setBaseline(JSON.stringify(draft));
      pushToast('SEO settings published live.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeRouteKey = draft.routes[selectedRoute] ? selectedRoute : routes[0];
  const activeEntry = activeRouteKey ? draft.routes[activeRouteKey] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEO Manager"
        description="Configure your default OpenGraph image and route-level metadata with live search snippet previews."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
              <Upload className="w-3.5 h-3.5" />
              Publish Live
            </AdminButton>
          </>
        }
      />

      <UnsavedChangesBanner
        visible={isDirty}
        onDiscard={() => setDraft(JSON.parse(baseline) as SeoConfig)}
        onSave={saveDraft}
        saving={saving}
        saveLabel="Save Draft"
      />

      <section className={`p-5 ${t.surface}`}>
        <ImageUploadField
          label="Default OpenGraph Social Image"
          value={draft.defaultOgImage}
          onChange={(next) => setDraft({ ...draft, defaultOgImage: next })}
          onPick={() => setMediaOpen(true)}
          buttonLabel="Browse"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 items-start">
        <aside className={`p-2.5 space-y-0.5 ${t.surface}`}>
          <p className={`px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${t.textSubtle}`}>
            Website Routes ({routes.length})
          </p>
          {routes.map((routeKey) => {
            const active = routeKey === activeRouteKey;
            return (
              <button
                key={routeKey}
                type="button"
                onClick={() => setSelectedRoute(routeKey)}
                className={`w-full text-left px-2.5 py-2 rounded-[4px] text-[12.5px] font-mono truncate cursor-pointer transition-colors ${
                  active
                    ? t.isDark
                      ? 'bg-[#232323] text-[#F8C311] font-medium'
                      : 'bg-[#F2F2EE] text-[#171717] font-medium'
                    : `${t.textMuted} ${t.hoverBg}`
                }`}
              >
                {routeKey}
              </button>
            );
          })}
        </aside>

        {activeEntry && activeRouteKey && (
          <section className={`p-5 space-y-5 ${t.surface}`}>
            <div className={`pb-3 border-b ${t.border} flex items-center justify-between gap-2`}>
              <span className="inline-flex items-center gap-2 text-[13px] font-mono font-medium">
                <Globe className={`w-4 h-4 ${t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'}`} />
                {activeRouteKey}
              </span>
              <span className={`text-[12px] tabular-nums ${t.textSubtle}`}>
                Title {activeEntry.title.length}/60 · Desc {activeEntry.description.length}/160
              </span>
            </div>

            <Field label="Meta Title" hint="Recommended 50–60 chars">
              <TextInput
                value={activeEntry.title}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    routes: {
                      ...draft.routes,
                      [activeRouteKey]: { ...activeEntry, title: e.target.value },
                    },
                  })
                }
              />
            </Field>
            <Field label="Meta Description" hint="Recommended 120–160 chars">
              <TextArea
                rows={3}
                value={activeEntry.description}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    routes: {
                      ...draft.routes,
                      [activeRouteKey]: { ...activeEntry, description: e.target.value },
                    },
                  })
                }
              />
            </Field>

            {/* Live Search Result Snippet Preview */}
            <div className="space-y-2">
              <p className={`text-[12px] font-medium ${t.textSubtle}`}>
                Search Engine Result Preview
              </p>
              <div className={`p-4 rounded-[4px] border ${t.border} ${t.surfaceAlt} space-y-1 max-w-2xl`}>
                <p className={`text-[12px] font-mono ${t.isDark ? 'text-[#4ADE80]' : 'text-[#15803D]'}`}>
                  https://brandyatra.com{activeRouteKey === '/' ? '' : activeRouteKey}
                </p>
                <p className={`text-[17px] leading-snug font-medium ${t.isDark ? 'text-[#93C5FD]' : 'text-[#1D4ED8]'}`}>
                  {activeEntry.title || 'Brand Yatra'}
                </p>
                <p className={`text-[13px] leading-relaxed ${t.textMuted}`}>
                  {activeEntry.description || 'Configure a compelling meta description for this route.'}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      <MediaPickerModal
        open={mediaOpen}
        actor={actor}
        defaultFolder="brand-yatra/seo"
        onClose={() => setMediaOpen(false)}
        onSelect={(asset) => setDraft({ ...draft, defaultOgImage: asset.url })}
      />
    </div>
  );
}

/* ============================================================================
 * Website Settings Manager (site_config/global + tabs)
 * ============================================================================ */

type SettingsTab = 'general' | 'branding' | 'contact' | 'navigation' | 'integrations' | 'preferences';

interface ServiceCheckState {
  checked: boolean;
  cloudinaryOk: boolean | null;
  cloudinaryMissing: string[];
  emailOk: boolean | null;
}

export function WebsiteSettingsManager({
  actor,
  initialTab = 'general',
}: {
  actor: CmsActor;
  initialTab?: string;
}) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { theme, t, toggleTheme, setTheme } = useAdminTheme();
  const { pushToast } = useToast();

  const validTabs: SettingsTab[] = [
    'general',
    'branding',
    'contact',
    'navigation',
    'integrations',
    'preferences',
  ];
  const resolvedInitial: SettingsTab = validTabs.includes(initialTab as SettingsTab)
    ? (initialTab as SettingsTab)
    : 'general';

  const [tab, setTab] = useState<SettingsTab>(resolvedInitial);
  useEffect(() => {
    if (validTabs.includes(initialTab as SettingsTab)) {
      setTab(initialTab as SettingsTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab]);

  const [draft, setDraft] = useState<GlobalSiteSettings>(() => structuredClone(siteConfig.global));
  const [baseline, setBaseline] = useState(() => JSON.stringify(siteConfig.global));
  const [saving, setSaving] = useState(false);

  const [checks, setChecks] = useState<ServiceCheckState>({
    checked: false,
    cloudinaryOk: null,
    cloudinaryMissing: [],
    emailOk: null,
  });
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('global')
      .then((res) => {
        if (!active) return;
        const next = res?.payload ? structuredClone(res.payload) : structuredClone(siteConfig.global);
        setDraft(next);
        setBaseline(JSON.stringify(next));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [siteConfig.global]);

  const loadHealth = async () => {
    setCheckingHealth(true);
    try {
      const [mediaRes, contactRes] = await Promise.allSettled([
        fetchMediaServiceStatus(),
        fetch('/api/contact/status').then((r) => (r.ok ? r.json() : null)),
      ]);
      const media = mediaRes.status === 'fulfilled' ? mediaRes.value : null;
      const contact =
        contactRes.status === 'fulfilled'
          ? (contactRes.value as { configured?: boolean; emailConfigured?: boolean } | null)
          : null;
      setChecks({
        checked: true,
        cloudinaryOk: media ? media.configured : null,
        cloudinaryMissing: media?.missingVars || [],
        emailOk: contact ? Boolean(contact.configured ?? contact.emailConfigured) : null,
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (tab === 'integrations' && !checks.checked) {
      void loadHealth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline]);
  useUnsavedGuard(isDirty);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'global', draft);
      setBaseline(JSON.stringify(draft));
      pushToast('Website settings draft saved.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setSaving(true);
    try {
      await publishSiteConfig(actor, 'global', draft);
      await refreshPublicContent({ bypassCache: true });
      setBaseline(JSON.stringify(draft));
      pushToast('Website settings published live.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const announcement = draft.announcementBar || {
    enabled: false,
    text: '',
    ctaLabel: '',
    ctaHref: '',
  };

  const showSaveActions = tab === 'general' || tab === 'branding' || tab === 'contact';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage global brand details, navigation links, contact channels, connected integrations, and workspace preferences."
        actions={
          showSaveActions ? (
            <>
              <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </AdminButton>
              <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
                <Upload className="w-3.5 h-3.5" />
                Publish Live
              </AdminButton>
            </>
          ) : undefined
        }
      />

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'General' },
          { id: 'branding', label: 'Branding' },
          { id: 'contact', label: 'Contact & Social' },
          { id: 'navigation', label: 'Navigation' },
          { id: 'integrations', label: 'Integrations' },
          { id: 'preferences', label: 'Preferences' },
        ]}
      />

      {showSaveActions && (
        <UnsavedChangesBanner
          visible={isDirty}
          onDiscard={() => setDraft(JSON.parse(baseline) as GlobalSiteSettings)}
          onSave={saveDraft}
          saving={saving}
          saveLabel="Save Draft"
        />
      )}

      {tab === 'general' && (
        <div className="space-y-5">
          <section className={`p-5 space-y-4 ${t.surface}`}>
            <h3 className={`text-[14px] font-semibold ${t.text}`}>Site Identity</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Brand Name">
                <TextInput
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                />
              </Field>
              <Field label="Copyright Name">
                <TextInput
                  value={draft.copyrightName}
                  onChange={(e) => setDraft({ ...draft, copyrightName: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Tagline">
              <TextInput
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
              />
            </Field>
            <Field label="Footer Description">
              <TextArea
                rows={2}
                value={draft.footerDescription}
                onChange={(e) => setDraft({ ...draft, footerDescription: e.target.value })}
              />
            </Field>
          </section>

          <section className={`p-5 space-y-4 ${t.surface}`}>
            <ToggleSwitch
              label="Announcement Bar"
              description="Optional site-wide notice configuration saved inside site_config/global."
              checked={announcement.enabled}
              onChange={(enabled) =>
                setDraft({ ...draft, announcementBar: { ...announcement, enabled } })
              }
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Message">
                <TextInput
                  value={announcement.text}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      announcementBar: { ...announcement, text: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="CTA Label">
                <TextInput
                  value={announcement.ctaLabel || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      announcementBar: { ...announcement, ctaLabel: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="CTA Link">
                <TextInput
                  value={announcement.ctaHref || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      announcementBar: { ...announcement, ctaHref: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
          </section>
        </div>
      )}

      {tab === 'branding' && (
        <section className={`p-5 space-y-5 ${t.surface}`}>
          <h3 className={`text-[14px] font-semibold ${t.text}`}>Brand Voice & Header CTA</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Header Primary CTA Label">
              <TextInput
                value={draft.headerCta}
                onChange={(e) => setDraft({ ...draft, headerCta: e.target.value })}
              />
            </Field>
            <Field label="Display Brand Wordmark">
              <TextInput
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[
              { name: 'Primary Accent', hex: '#F8C311' },
              { name: 'Obsidian Anchor', hex: '#141414' },
              { name: 'Editorial Canvas', hex: '#F7F7F5' },
            ].map((swatch) => (
              <div
                key={swatch.hex}
                className={`p-3 rounded-[4px] border ${t.border} ${t.surfaceAlt} flex items-center gap-3`}
              >
                <span
                  className="w-8 h-8 rounded-[4px] border border-black/10 shrink-0"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div>
                  <p className={`text-[12.5px] font-medium ${t.text}`}>{swatch.name}</p>
                  <p className={`text-[11.5px] font-mono ${t.textSubtle}`}>{swatch.hex}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'contact' && (
        <div className="space-y-5">
          <section className={`p-5 space-y-4 ${t.surface}`}>
            <h3 className={`text-[14px] font-semibold ${t.text}`}>Contact Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Contact Email">
                <TextInput
                  value={draft.contact.email}
                  onChange={(e) =>
                    setDraft({ ...draft, contact: { ...draft.contact, email: e.target.value } })
                  }
                />
              </Field>
              <Field label="Contact Phone">
                <TextInput
                  value={draft.contact.phone}
                  onChange={(e) =>
                    setDraft({ ...draft, contact: { ...draft.contact, phone: e.target.value } })
                  }
                />
              </Field>
              <Field label="Location">
                <TextInput
                  value={draft.contact.location}
                  onChange={(e) =>
                    setDraft({ ...draft, contact: { ...draft.contact, location: e.target.value } })
                  }
                />
              </Field>
            </div>
          </section>

          <section className={`p-5 space-y-4 ${t.surface}`}>
            <h3 className={`text-[14px] font-semibold ${t.text}`}>Social Links</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(draft.socials).map(([key, value]) => (
                <Field key={key} label={key.charAt(0).toUpperCase() + key.slice(1)}>
                  <TextInput
                    value={value}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        socials: { ...draft.socials, [key]: e.target.value },
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'navigation' && <NavigationManager actor={actor} embedded />}

      {tab === 'integrations' && (
        <section className={`p-5 space-y-4 ${t.surface}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className={`text-[14px] font-semibold ${t.text}`}>Connected Services</h3>
              <p className={`text-[12.5px] ${t.textSubtle}`}>
                Live configuration checks read directly from server environment status endpoints.
              </p>
            </div>
            <AdminButton size="sm" variant="secondary" onClick={loadHealth} disabled={checkingHealth}>
              <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              Re-check
            </AdminButton>
          </div>

          <div className={`divide-y ${t.divider} border ${t.border} rounded-[4px] overflow-hidden`}>
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <Database className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${t.textMuted}`} />
                <div className="min-w-0">
                  <p className={`text-[13.5px] font-medium ${t.text}`}>Firebase &amp; Firestore</p>
                  <p className={`text-[12px] sm:truncate ${t.textSubtle}`}>
                    {isFirebaseConfigured
                      ? 'Authentication, RBAC claims, and real-time CMS collections active.'
                      : `Missing: ${missingFirebaseEnvVars.join(', ')}`}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${
                  isFirebaseConfigured
                    ? t.isDark
                      ? 'text-[#4ADE80]'
                      : 'text-[#15803D]'
                    : 'text-[#DC2626]'
                }`}
              >
                {isFirebaseConfigured ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {isFirebaseConfigured ? 'Connected' : 'Missing Config'}
              </span>
            </div>

            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <ImageIcon className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${t.textMuted}`} />
                <div className="min-w-0">
                  <p className={`text-[13.5px] font-medium ${t.text}`}>Cloudinary Media Storage</p>
                  <p className={`text-[12px] sm:truncate ${t.textSubtle}`}>
                    {checks.cloudinaryOk === false
                      ? `Missing server vars: ${checks.cloudinaryMissing.join(', ')}`
                      : 'Signed uploads, folders, and visibility management.'}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${
                  checks.cloudinaryOk === true
                    ? t.isDark
                      ? 'text-[#4ADE80]'
                      : 'text-[#15803D]'
                    : checks.cloudinaryOk === false
                      ? 'text-[#DC2626]'
                      : t.textSubtle
                }`}
              >
                {checks.cloudinaryOk === true ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Configured
                  </>
                ) : checks.cloudinaryOk === false ? (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    Incomplete
                  </>
                ) : (
                  'Checking…'
                )}
              </span>
            </div>

            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <Mail className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${t.textMuted}`} />
                <div className="min-w-0">
                  <p className={`text-[13.5px] font-medium ${t.text}`}>Email Delivery (SMTP)</p>
                  <p className={`text-[12px] sm:truncate ${t.textSubtle}`}>
                    Handles lead notifications and administrator invitation emails server-side.
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${
                  checks.emailOk === true
                    ? t.isDark
                      ? 'text-[#4ADE80]'
                      : 'text-[#15803D]'
                    : checks.emailOk === false
                      ? 'text-[#DC2626]'
                      : t.textSubtle
                }`}
              >
                {checks.emailOk === true ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Configured
                  </>
                ) : checks.emailOk === false ? (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    Not Configured
                  </>
                ) : (
                  'Checking…'
                )}
              </span>
            </div>
          </div>
        </section>
      )}

      {tab === 'preferences' && (
        <section className={`p-5 space-y-5 ${t.surface}`}>
          <div>
            <h3 className={`text-[14px] font-semibold ${t.text}`}>Admin Workspace Appearance</h3>
            <p className={`text-[12.5px] mt-0.5 ${t.textSubtle}`}>
              Applies strictly to your Admin Command Center. The public website design is never affected.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <button
              type="button"
              onClick={() => (setTheme ? setTheme('light') : theme === 'dark' && toggleTheme())}
              className={`p-4 rounded-[4px] border text-left transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'border-[#F8C311] bg-[#FFFBEB] text-[#171717]'
                  : `${t.border} ${t.surfaceAlt} ${t.text}`
              }`}
            >
              <Sun className="w-4 h-4 mb-2" />
              <p className="text-[13.5px] font-semibold">Editorial Light</p>
              <p className="text-[12px] text-[#747474] mt-0.5">
                Warm stone workspace (#F7F7F5) with dark obsidian sidebar.
              </p>
            </button>
            <button
              type="button"
              onClick={() => (setTheme ? setTheme('dark') : theme === 'light' && toggleTheme())}
              className={`p-4 rounded-[4px] border text-left transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'border-[#F8C311] bg-[#1D190C] text-[#F5F5F5]'
                  : `${t.border} ${t.surfaceAlt} ${t.text}`
              }`}
            >
              <Moon className="w-4 h-4 mb-2" />
              <p className="text-[13.5px] font-semibold">Studio Dark</p>
              <p className={`text-[12px] mt-0.5 ${t.textSubtle}`}>
                Low-glare charcoal workspace (#0C0C0C) for late sessions.
              </p>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
