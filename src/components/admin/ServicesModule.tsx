import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteService,
  listAllServices,
  reorderServices,
  saveService,
} from '../../cms/service';
import type { CmsServiceRecord, PublishStatus } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_TEXTAREA,
  Field,
  ImageUrlField,
  SectionCard,
  StatusBadge,
  joinLines,
  slugifyValue,
  splitLines,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

function createEmptyService(nextSort: number): CmsServiceRecord {
  const num = String(nextSort + 1).padStart(2, '0');
  return {
    slug: '',
    number: num,
    sortOrder: nextSort,
    status: 'draft',
    title: '',
    navigationLabel: '',
    eyebrow: 'Service Capability',
    heroHeadlineLines: ['New', 'Service'],
    highlightedHeadlineText: 'Service',
    shortDescription: '',
    heroImage: '/images/services/brand-strategy-craft.jpg',
    heroImageAlt: 'Brand Yatra service visual',
    overviewEyebrow: 'Overview',
    overviewHeading: ['Strategic execution built', 'for growing brands.'],
    overviewDescription: [''],
    overviewImage: '/images/services/graphic-design-editorial.jpg',
    overviewImageAlt: 'Service overview visual',
    capabilitiesHeading: ['Core', 'Capabilities'],
    capabilitiesIntro: '',
    capabilities: [{ number: '01', title: '', description: '' }],
    approachHeading: ['Our', 'Approach'],
    approachIntro: '',
    approach: [{ number: '01', title: '', description: '' }],
    benefitsHeading: ['Key', 'Benefits'],
    benefitsIntro: '',
    benefits: [{ number: '01', title: '', description: '' }],
    faqs: [{ question: '', answer: '' }],
    ctaHeading: ['Ready to start', 'your project?'],
    ctaDescription:
      'Tell us about your business goals and timeline—we will recommend a clear, practical scope.',
    ctaText: 'Start a Project',
    seoTitle: '',
    seoDescription: '',
  };
}

export function ServicesModule({
  onNotify,
  onPreviewRoute,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onPreviewRoute: (path: string) => void;
}) {
  const { refreshPublicContent } = useCms();
  const [items, setItems] = useState<CmsServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CmsServiceRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    null | ((url: string, alt?: string) => void)
  >(null);

  const loadItems = async () => {
    setLoading(true);
    try {
      const list = await listAllServices();
      setItems(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to fetch services from Firestore.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const handleSave = async () => {
    if (!editing) return;
    const cleanSlug = slugifyValue(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim()) {
      onNotify('Service title and valid URL slug are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveService({ ...editing, slug: cleanSlug });
      await Promise.all([loadItems(), refreshPublicContent()]);
      setEditing(null);
      setIsNew(false);
      onNotify(`Saved service "${editing.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save service.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (service: CmsServiceRecord) => {
    try {
      await deleteService(service.slug);
      await Promise.all([loadItems(), refreshPublicContent()]);
      if (editing?.slug === service.slug) setEditing(null);
      onNotify(`Deleted service "${service.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to delete service.',
        'error'
      );
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    const updated = reordered.map((item, idx) => ({
      ...item,
      sortOrder: idx,
      number: String(idx + 1).padStart(2, '0'),
    }));
    setItems(updated);
    try {
      await reorderServices(updated);
      await refreshPublicContent();
      onNotify('Service order updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed.', 'error');
      void loadItems();
    }
  };

  const handleQuickStatus = async (service: CmsServiceRecord, status: PublishStatus) => {
    try {
      await saveService({ ...service, status });
      await Promise.all([loadItems(), refreshPublicContent()]);
      onNotify(`"${service.title}" marked as ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#111111]">
              {isNew ? 'New Service' : `Edit Service: ${editing.title}`}
            </h2>
            <p className="text-xs text-[#6B6A64] mt-0.5">
              Route: /services/{editing.slug || 'slug-preview'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editing.slug && !isNew && (
              <button
                type="button"
                onClick={() => onPreviewRoute(`/services/${editing.slug}?preview=true`)}
                className={ADMIN_BTN_SECONDARY}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Preview
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsNew(false);
              }}
              className={ADMIN_BTN_SECONDARY}
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className={ADMIN_BTN_PRIMARY}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Service'}
            </button>
          </div>
        </div>

        <SectionCard title="Core Identity & Status">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Field label="Service Title" required>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setEditing((p) =>
                      p
                        ? {
                            ...p,
                            title: nextTitle,
                            slug: isNew ? slugifyValue(nextTitle) : p.slug,
                            navigationLabel: p.navigationLabel || nextTitle,
                          }
                        : p
                    );
                  }}
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>
            <Field label="URL Slug" required hint={isNew ? 'Auto-generated' : 'Immutable doc ID'}>
              <input
                type="text"
                disabled={!isNew}
                value={editing.slug}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, slug: slugifyValue(e.target.value) } : p))
                }
                className={`${ADMIN_INPUT} disabled:bg-[#F3F2EE]`}
              />
            </Field>
            <Field label="Status">
              <select
                value={editing.status}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, status: e.target.value as PublishStatus } : p
                  )
                }
                className={ADMIN_SELECT}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Navigation Label">
              <input
                type="text"
                value={editing.navigationLabel}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, navigationLabel: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Index Number">
              <input
                type="text"
                value={editing.number}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, number: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Eyebrow">
              <input
                type="text"
                value={editing.eyebrow}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, eyebrow: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Hero Line 1">
              <input
                type="text"
                value={editing.heroHeadlineLines[0]}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          heroHeadlineLines: [e.target.value, p.heroHeadlineLines[1]],
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Hero Line 2">
              <input
                type="text"
                value={editing.heroHeadlineLines[1]}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          heroHeadlineLines: [p.heroHeadlineLines[0], e.target.value],
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Highlighted Word(s)">
              <input
                type="text"
                value={editing.highlightedHeadlineText}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, highlightedHeadlineText: e.target.value } : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <Field label="Short Description (Service Cards & Hero)" required>
            <textarea
              rows={2}
              value={editing.shortDescription}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, shortDescription: e.target.value } : p))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUrlField
              label="Hero Image"
              value={editing.heroImage}
              onChange={(url) =>
                setEditing((p) => (p ? { ...p, heroImage: url } : p))
              }
              onOpenPicker={() =>
                setPickerTarget(() => (url: string, alt?: string) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          heroImage: url,
                          heroImageAlt: alt || p.heroImageAlt,
                        }
                      : p
                  )
                )
              }
            />
            <Field label="Hero Image Alt Text">
              <input
                type="text"
                value={editing.heroImageAlt}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, heroImageAlt: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Overview Section">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Overview Eyebrow">
              <input
                type="text"
                value={editing.overviewEyebrow}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, overviewEyebrow: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Overview Heading Line 1">
              <input
                type="text"
                value={editing.overviewHeading[0]}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          overviewHeading: [e.target.value, p.overviewHeading[1]],
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Overview Heading Line 2">
              <input
                type="text"
                value={editing.overviewHeading[1]}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          overviewHeading: [p.overviewHeading[0], e.target.value],
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="Overview Paragraphs" hint="One paragraph per line">
            <textarea
              rows={4}
              value={joinLines(editing.overviewDescription)}
              onChange={(e) =>
                setEditing((p) =>
                  p ? { ...p, overviewDescription: splitLines(e.target.value) } : p
                )
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUrlField
              label="Overview Image"
              value={editing.overviewImage}
              onChange={(url) =>
                setEditing((p) => (p ? { ...p, overviewImage: url } : p))
              }
              onOpenPicker={() =>
                setPickerTarget(() => (url: string, alt?: string) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          overviewImage: url,
                          overviewImageAlt: alt || p.overviewImageAlt,
                        }
                      : p
                  )
                )
              }
            />
            <Field label="Overview Image Alt">
              <input
                type="text"
                value={editing.overviewImageAlt}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, overviewImageAlt: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
        </SectionCard>

        {/* Capabilities, Approach, Benefits */}
        {(
          [
            {
              key: 'capabilities' as const,
              headingKey: 'capabilitiesHeading' as const,
              introKey: 'capabilitiesIntro' as const,
              title: 'Capabilities',
            },
            {
              key: 'approach' as const,
              headingKey: 'approachHeading' as const,
              introKey: 'approachIntro' as const,
              title: 'Our Approach',
            },
            {
              key: 'benefits' as const,
              headingKey: 'benefitsHeading' as const,
              introKey: 'benefitsIntro' as const,
              title: 'Client Benefits',
            },
          ] as const
        ).map((group) => {
          const list = editing[group.key];
          const heading = editing[group.headingKey];
          const intro = editing[group.introKey];
          return (
            <SectionCard
              key={group.key}
              title={group.title}
              action={
                <button
                  type="button"
                  onClick={() =>
                    setEditing((p) =>
                      p
                        ? {
                            ...p,
                            [group.key]: [
                              ...p[group.key],
                              {
                                number: String(p[group.key].length + 1).padStart(2, '0'),
                                title: '',
                                description: '',
                              },
                            ],
                          }
                        : p
                    )
                  }
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Plus className="w-3.5 h-3.5" /> Add Item
                </button>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Heading Line 1">
                  <input
                    type="text"
                    value={heading[0]}
                    onChange={(e) =>
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              [group.headingKey]: [e.target.value, heading[1]],
                            }
                          : p
                      )
                    }
                    className={ADMIN_INPUT}
                  />
                </Field>
                <Field label="Heading Line 2">
                  <input
                    type="text"
                    value={heading[1]}
                    onChange={(e) =>
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              [group.headingKey]: [heading[0], e.target.value],
                            }
                          : p
                      )
                    }
                    className={ADMIN_INPUT}
                  />
                </Field>
              </div>
              <Field label="Intro">
                <input
                  type="text"
                  value={intro}
                  onChange={(e) =>
                    setEditing((p) =>
                      p ? { ...p, [group.introKey]: e.target.value } : p
                    )
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <div className="space-y-3 pt-1">
                {list.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-6 gap-2.5 items-start"
                  >
                    <Field label="No.">
                      <input
                        type="text"
                        value={row.number}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  [group.key]: p[group.key].map((r, i) =>
                                    i === idx ? { ...r, number: val } : r
                                  ),
                                }
                              : p
                          );
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Title">
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditing((p) =>
                              p
                                ? {
                                    ...p,
                                    [group.key]: p[group.key].map((r, i) =>
                                      i === idx ? { ...r, title: val } : r
                                    ),
                                  }
                                : p
                            );
                          }}
                          className={ADMIN_INPUT}
                        />
                      </Field>
                    </div>
                    <div className="md:col-span-2">
                      <Field label="Description">
                        <textarea
                          rows={2}
                          value={row.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditing((p) =>
                              p
                                ? {
                                    ...p,
                                    [group.key]: p[group.key].map((r, i) =>
                                      i === idx ? { ...r, description: val } : r
                                    ),
                                  }
                                : p
                            );
                          }}
                          className={ADMIN_TEXTAREA}
                        />
                      </Field>
                    </div>
                    <div className="flex justify-end pt-6">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  [group.key]: p[group.key].filter((_, i) => i !== idx),
                                }
                              : p
                          )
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
          );
        })}

        <SectionCard
          title="FAQs"
          action={
            <button
              type="button"
              onClick={() =>
                setEditing((p) =>
                  p ? { ...p, faqs: [...p.faqs, { question: '', answer: '' }] } : p
                )
              }
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add FAQ
            </button>
          }
        >
          <div className="space-y-3">
            {editing.faqs.map((faq, idx) => (
              <div
                key={idx}
                className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <Field label={`Question ${idx + 1}`}>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  faqs: p.faqs.map((f, i) =>
                                    i === idx ? { ...f, question: val } : f
                                  ),
                                }
                              : p
                          );
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing((p) =>
                        p
                          ? { ...p, faqs: p.faqs.filter((_, i) => i !== idx) }
                          : p
                      )
                    }
                    className={`${ADMIN_BTN_DANGER} mt-6`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <Field label="Answer">
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              faqs: p.faqs.map((f, i) =>
                                i === idx ? { ...f, answer: val } : f
                              ),
                            }
                          : p
                      );
                    }}
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Service CTA & SEO">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="CTA Line 1">
              <input
                type="text"
                value={editing.ctaHeading[0]}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, ctaHeading: [e.target.value, p.ctaHeading[1]] } : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="CTA Line 2">
              <input
                type="text"
                value={editing.ctaHeading[1]}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, ctaHeading: [p.ctaHeading[0], e.target.value] } : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="CTA Button Label">
              <input
                type="text"
                value={editing.ctaText}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, ctaText: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="CTA Description">
            <textarea
              rows={2}
              value={editing.ctaDescription}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, ctaDescription: e.target.value } : p))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#ECEBE6]">
            <Field label="SEO Title">
              <input
                type="text"
                value={editing.seoTitle}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, seoTitle: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="SEO Meta Description">
              <textarea
                rows={2}
                value={editing.seoDescription}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, seoDescription: e.target.value } : p))
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </div>
        </SectionCard>

        <MediaPickerModal
          isOpen={Boolean(pickerTarget)}
          onClose={() => setPickerTarget(null)}
          defaultFolder="services"
          onSelect={(url, alt) => pickerTarget?.(url, alt)}
        />
      </div>
    );
  }

  const filtered = items.filter((s) =>
    !search.trim()
      ? true
      : s.title.toLowerCase().includes(search.toLowerCase()) ||
        s.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Services ({items.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Create, reorder, draft, preview, or publish Brand Yatra service pages.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setEditing(createEmptyService(items.length));
          }}
          className={ADMIN_BTN_PRIMARY}
        >
          <Plus className="w-4 h-4" />
          New Service
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter services..."
          className={`${ADMIN_INPUT} pl-9`}
        />
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Service</th>
                <th className="py-3 px-4 font-semibold">Slug</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEBE6]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#6B6A64]">
                    Loading services...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#6B6A64]">
                    No services found. Run dataset migration from Overview or create one.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={item.slug} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span className="text-xs font-mono text-[#6B6A64] w-6">
                          {item.number}
                        </span>
                        <button
                          type="button"
                          disabled={idx === 0 || Boolean(search)}
                          onClick={() => void handleMove(idx, -1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filtered.length - 1 || Boolean(search)}
                          onClick={() => void handleMove(idx, 1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#111111]">{item.title}</p>
                      <p className="text-xs text-[#6B6A64] line-clamp-1">
                        {item.shortDescription}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#5B5A55]">
                      /services/{item.slug}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickStatus(
                            item,
                            item.status === 'published' ? 'draft' : 'published'
                          )
                        }
                        className="cursor-pointer"
                        title="Toggle draft/published"
                      >
                        <StatusBadge status={item.status} />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewRoute(`/services/${item.slug}?preview=true`)
                          }
                          className={ADMIN_BTN_SECONDARY}
                          title="Preview page"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setEditing(item);
                          }}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          className={ADMIN_BTN_DANGER}
                          title="Delete service"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
