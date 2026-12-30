import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import {
  getSiteConfigDraft,
  publishSiteConfig,
  saveSiteConfigDraft,
  type CmsActor,
} from '../../cms/repository';
import type { GlobalSiteSettings, NavigationConfig, SeoConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  Field,
  SectionHeader,
  TextArea,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  useAdminTheme,
  useToast,
} from './ui';

/* ============================================================================
 * Navigation & Footer Manager (site_config/navigation)
 * ============================================================================ */

export function NavigationManager({ actor }: { actor: CmsActor }) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const [draft, setDraft] = useState<NavigationConfig>(() => structuredClone(siteConfig.navigation));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('navigation')
      .then((res) => {
        if (active && res?.payload) setDraft(structuredClone(res.payload));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'navigation', draft);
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
      pushToast('Navigation & footer links published.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Navigation & Footer"
        description="Manage header navigation items and footer quick links."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
              <Save className="w-4 h-4" />
              Save Draft
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
              <Upload className="w-4 h-4" />
              Publish Live
            </AdminButton>
          </>
        }
      />

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <div className="flex items-center justify-between">
          <h3 className={`text-sm font-semibold ${t.text}`}>Header Navigation Items</h3>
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
                >
                  <Trash2 className="w-4 h-4 text-[#F87171]" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <div className="flex items-center justify-between">
          <h3 className={`text-sm font-semibold ${t.text}`}>Footer Quick Links</h3>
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
                >
                  <Trash2 className="w-4 h-4 text-[#F87171]" />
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
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('seo')
      .then((res) => {
        if (active && res?.payload) setDraft(structuredClone(res.payload));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'seo', draft);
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
      pushToast('SEO settings published live.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const routes = Object.keys(draft.routes);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="SEO Settings"
        description="Configure default OpenGraph image and route-level meta titles and descriptions."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
              <Save className="w-4 h-4" />
              Save Draft
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
              <Upload className="w-4 h-4" />
              Publish Live
            </AdminButton>
          </>
        }
      />

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <Field label="Default OpenGraph Image">
          <div className="flex gap-2">
            <TextInput
              value={draft.defaultOgImage}
              onChange={(e) => setDraft({ ...draft, defaultOgImage: e.target.value })}
            />
            <AdminButton variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
              Pick
            </AdminButton>
          </div>
        </Field>
      </section>

      <div className="space-y-4">
        {routes.map((routeKey) => {
          const entry = draft.routes[routeKey];
          return (
            <section key={routeKey} className={`p-5 space-y-3 ${t.surface}`}>
              <p className="text-xs font-mono text-[#F8C311]">{routeKey}</p>
              <Field label="Meta Title">
                <TextInput
                  value={entry.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      routes: {
                        ...draft.routes,
                        [routeKey]: { ...entry, title: e.target.value },
                      },
                    })
                  }
                />
              </Field>
              <Field label="Meta Description">
                <TextArea
                  rows={2}
                  value={entry.description}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      routes: {
                        ...draft.routes,
                        [routeKey]: { ...entry, description: e.target.value },
                      },
                    })
                  }
                />
              </Field>
            </section>
          );
        })}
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
 * Website Settings Manager (site_config/global)
 * ============================================================================ */

export function WebsiteSettingsManager({ actor }: { actor: CmsActor }) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const [draft, setDraft] = useState<GlobalSiteSettings>(() => structuredClone(siteConfig.global));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('global')
      .then((res) => {
        if (active && res?.payload) setDraft(structuredClone(res.payload));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const saveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'global', draft);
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

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Website Settings"
        description="Global brand identity, contact details, social links, footer summary, and announcement bar."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={saveDraft} disabled={saving}>
              <Save className="w-4 h-4" />
              Save Draft
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={publish} disabled={saving}>
              <Upload className="w-4 h-4" />
              Publish Live
            </AdminButton>
          </>
        }
      />

      <section className={`p-5 space-y-4 ${t.surface}`}>
        <h3 className={`text-sm font-semibold ${t.text}`}>Brand & Contact Details</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Brand Name">
            <TextInput
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
            />
          </Field>
          <Field label="Header CTA Label">
            <TextInput
              value={draft.headerCta}
              onChange={(e) => setDraft({ ...draft, headerCta: e.target.value })}
            />
          </Field>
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
        <h3 className={`text-sm font-semibold ${t.text}`}>Social Links</h3>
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
  );
}
