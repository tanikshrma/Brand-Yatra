import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { saveSiteConfigDoc } from '../../cms/service';
import type { NavigationConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  Field,
  SectionCard,
} from './adminStyles';

export function NavigationModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { siteConfig, firebaseUser, refreshPublicContent } = useCms();
  const [draft, setDraft] = useState<NavigationConfig>(siteConfig.navigation);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(siteConfig.navigation);
  }, [siteConfig.navigation]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDoc('navigation', draft, firebaseUser?.email || 'admin');
      await refreshPublicContent();
      onNotify('Navigation menus updated on live website.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save navigation.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const moveHeaderItem = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= draft.headerItems.length) return;
    const next = [...draft.headerItems];
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    setDraft((p) => ({ ...p, headerItems: next }));
  };

  const moveFooterItem = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= draft.footerQuickLinks.length) return;
    const next = [...draft.footerQuickLinks];
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    setDraft((p) => ({ ...p, footerQuickLinks: next }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Navigation Management
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Reorder, rename, add, or remove header menu links and footer quick links.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Navigation'}
        </button>
      </div>

      <SectionCard
        title="Header Navigation Links"
        subtitle="Top bar links (Services dropdown uses published Services automatically)."
        action={
          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                headerItems: [
                  ...p.headerItems,
                  { label: 'New Link', href: '/', hasDropdown: false },
                ],
              }))
            }
            className={ADMIN_BTN_SECONDARY}
          >
            <Plus className="w-3.5 h-3.5" /> Add Header Item
          </button>
        }
      >
        <div className="space-y-3">
          {draft.headerItems.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-4">
                <Field label="Label">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        headerItems: p.headerItems.map((it, i) =>
                          i === idx ? { ...it, label: val } : it
                        ),
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
              </div>
              <div className="md:col-span-4">
                <Field label="Destination Path">
                  <input
                    type="text"
                    value={item.href}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        headerItems: p.headerItems.map((it, i) =>
                          i === idx ? { ...it, href: val } : it
                        ),
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
              </div>
              <div className="md:col-span-2 pb-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(item.hasDropdown)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((p) => ({
                        ...p,
                        headerItems: p.headerItems.map((it, i) =>
                          i === idx ? { ...it, hasDropdown: checked } : it
                        ),
                      }));
                    }}
                    className="w-4 h-4 accent-[#111111]"
                  />
                  Services Menu
                </label>
              </div>
              <div className="md:col-span-2 flex items-center justify-end gap-1 pb-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveHeaderItem(idx, -1)}
                  className="p-1.5 rounded border border-[#DCDAD2] bg-white text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.headerItems.length - 1}
                  onClick={() => moveHeaderItem(idx, 1)}
                  className="p-1.5 rounded border border-[#DCDAD2] bg-white text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      headerItems: p.headerItems.filter((_, i) => i !== idx),
                    }))
                  }
                  className={ADMIN_BTN_DANGER}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Footer Quick Links"
        action={
          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                footerQuickLinks: [
                  ...p.footerQuickLinks,
                  { label: 'New Link', href: '/' },
                ],
              }))
            }
            className={ADMIN_BTN_SECONDARY}
          >
            <Plus className="w-3.5 h-3.5" /> Add Footer Link
          </button>
        }
      >
        <div className="space-y-3">
          {draft.footerQuickLinks.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-10 gap-3 items-end"
            >
              <div className="md:col-span-4">
                <Field label="Label">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        footerQuickLinks: p.footerQuickLinks.map((it, i) =>
                          i === idx ? { ...it, label: val } : it
                        ),
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
              </div>
              <div className="md:col-span-4">
                <Field label="Destination Path">
                  <input
                    type="text"
                    value={item.href}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        footerQuickLinks: p.footerQuickLinks.map((it, i) =>
                          i === idx ? { ...it, href: val } : it
                        ),
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
              </div>
              <div className="md:col-span-2 flex items-center justify-end gap-1 pb-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveFooterItem(idx, -1)}
                  className="p-1.5 rounded border border-[#DCDAD2] bg-white text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.footerQuickLinks.length - 1}
                  onClick={() => moveFooterItem(idx, 1)}
                  className="p-1.5 rounded border border-[#DCDAD2] bg-white text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      footerQuickLinks: p.footerQuickLinks.filter((_, i) => i !== idx),
                    }))
                  }
                  className={ADMIN_BTN_DANGER}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
