import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import { saveSiteConfigDoc } from '../../cms/service';
import type { RouteSeoEntry, SeoConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_TEXTAREA,
  Field,
  ImageUrlField,
  SectionCard,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

export function SeoModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const {
    siteConfig,
    services,
    projects,
    articles,
    firebaseUser,
    refreshPublicContent,
  } = useCms();
  const [draft, setDraft] = useState<SeoConfig>(siteConfig.seo);
  const [newRoute, setNewRoute] = useState('');
  const [saving, setSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    null | ((url: string) => void)
  >(null);

  useEffect(() => {
    setDraft(siteConfig.seo);
  }, [siteConfig.seo]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDoc('seo', draft, firebaseUser?.email || 'admin');
      await refreshPublicContent();
      onNotify('SEO metadata published across routes.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save SEO configuration.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const updateRouteEntry = (route: string, patch: Partial<RouteSeoEntry>) => {
    setDraft((p) => ({
      ...p,
      routes: {
        ...p.routes,
        [route]: {
          ...p.routes[route],
          ...patch,
        },
      },
    }));
  };

  const handleAddRoute = () => {
    const clean = newRoute.trim().startsWith('/') ? newRoute.trim() : `/${newRoute.trim()}`;
    if (!clean || clean === '/' || draft.routes[clean]) {
      onNotify('Enter a unique route path (e.g. /careers).', 'error');
      return;
    }
    setDraft((p) => ({
      ...p,
      routes: {
        ...p.routes,
        [clean]: { title: '', description: '' },
      },
    }));
    setNewRoute('');
  };

  const routeKeys = Object.keys(draft.routes);

  const missingSeoItems = [
    ...services
      .filter((s) => !s.seoTitle || !s.seoDescription)
      .map((s) => `Service: ${s.title}`),
    ...projects
      .filter((p) => !p.seoTitle || !p.seoDescription)
      .map((p) => `Project: ${p.title}`),
    ...articles
      .filter((a) => !a.seoTitle || !a.seoDescription)
      .map((a) => `Article: ${a.title}`),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            SEO Management
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Control canonical page titles, meta descriptions, and OpenGraph social images.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save SEO Metadata'}
        </button>
      </div>

      <SectionCard
        title="Global Fallback OpenGraph Image & Audit"
        subtitle="Used when a specific page or post does not define an override social share image."
      >
        <ImageUrlField
          label="Default OG Image"
          value={draft.defaultOgImage}
          onChange={(url) => setDraft((p) => ({ ...p, defaultOgImage: url }))}
          onOpenPicker={() =>
            setPickerTarget(() => (url: string) =>
              setDraft((p) => ({ ...p, defaultOgImage: url }))
            )
          }
        />

        <div className="p-3.5 rounded-md bg-[#FAF9F6] border border-[#E6E5E0] text-xs">
          {missingSeoItems.length === 0 ? (
            <div className="flex items-center gap-2 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              All published services ({services.length}), projects ({projects.length}), and articles ({articles.length}) have complete SEO title and meta description tags.
            </div>
          ) : (
            <div className="space-y-1 text-amber-800">
              <p className="font-semibold">
                Items missing SEO title or description ({missingSeoItems.length}):
              </p>
              <p>{missingSeoItems.join(' · ')}</p>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Core Route SEO Rules"
        subtitle="Manage SEO tags for static routes. Service, project, and article SEO tags are edited inside their own CMS modules."
        action={
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newRoute}
              onChange={(e) => setNewRoute(e.target.value)}
              placeholder="/new-route"
              className={`${ADMIN_INPUT} w-36 py-1.5`}
            />
            <button
              type="button"
              onClick={handleAddRoute}
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add Route
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {routeKeys.map((route) => {
            const entry = draft.routes[route];
            return (
              <div
                key={route}
                className="p-4 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#111111]">
                    {route}
                  </span>
                  {route !== '/' && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => {
                          const next = { ...p.routes };
                          delete next[route];
                          return { ...p, routes: next };
                        })
                      }
                      className={ADMIN_BTN_DANGER}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field
                    label="Meta Title"
                    hint={`${(entry.title || '').length}/70 chars`}
                  >
                    <input
                      type="text"
                      value={entry.title}
                      onChange={(e) =>
                        updateRouteEntry(route, { title: e.target.value })
                      }
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <ImageUrlField
                    label="OG Image Override (Optional)"
                    value={entry.ogImage || ''}
                    onChange={(url) =>
                      updateRouteEntry(route, { ogImage: url || undefined })
                    }
                    onOpenPicker={() =>
                      setPickerTarget(() => (url: string) =>
                        updateRouteEntry(route, { ogImage: url })
                      )
                    }
                  />
                </div>

                <Field
                  label="Meta Description"
                  hint={`${(entry.description || '').length}/160 chars`}
                >
                  <textarea
                    rows={2}
                    value={entry.description}
                    onChange={(e) =>
                      updateRouteEntry(route, { description: e.target.value })
                    }
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <MediaPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultFolder="home"
        onSelect={(url) => pickerTarget?.(url)}
      />
    </div>
  );
}
