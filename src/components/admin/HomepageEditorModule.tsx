import { useEffect, useState } from 'react';
import { Eye, EyeOff, Plus, Save, Trash2 } from 'lucide-react';
import { saveSiteConfigDoc } from '../../cms/service';
import type { HomepageConfig, HomepageSectionVisibility } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_TEXTAREA,
  Field,
  ImageUrlField,
  SectionCard,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

const VISIBILITY_LABELS: Array<{ key: keyof HomepageSectionVisibility; label: string }> = [
  { key: 'hero', label: 'Hero Banner' },
  { key: 'about', label: 'About Overview' },
  { key: 'clients', label: 'Selected Clients' },
  { key: 'services', label: 'Services Showcase' },
  { key: 'featuredWork', label: 'Featured Work' },
  { key: 'process', label: 'Our Process' },
  { key: 'whyBrandYatra', label: 'Why Brand Yatra' },
  { key: 'insights', label: 'Latest Insights' },
  { key: 'cta', label: 'Project CTA Banner' },
];

export function HomepageEditorModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { siteConfig, firebaseUser, refreshPublicContent } = useCms();
  const [draft, setDraft] = useState<HomepageConfig>(siteConfig.homepage);
  const [saving, setSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<null | ((url: string, alt?: string) => void)>(
    null
  );

  useEffect(() => {
    setDraft(siteConfig.homepage);
  }, [siteConfig.homepage]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDoc('homepage', draft, firebaseUser?.email || 'admin');
      await refreshPublicContent();
      onNotify('Homepage content and visibility published to live website.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save homepage configuration.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleSection = (key: keyof HomepageSectionVisibility) => {
    setDraft((prev) => ({
      ...prev,
      sectionVisibility: {
        ...prev.sectionVisibility,
        [key]: !prev.sectionVisibility[key],
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Homepage Editor
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Manage section visibility, copy, images, hero stats, process stages, and calls to action.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Publishing...' : 'Publish Homepage'}
        </button>
      </div>

      {/* Section Visibility */}
      <SectionCard
        title="Homepage Section Visibility"
        subtitle="Show or hide individual homepage sections without modifying code or deployments."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {VISIBILITY_LABELS.map(({ key, label }) => {
            const visible = draft.sectionVisibility[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleSection(key)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                  visible
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                    : 'bg-[#F5F4F0] border-[#DCDAD2] text-[#6B6A64]'
                }`}
              >
                <span>{label}</span>
                <span className="inline-flex items-center gap-1">
                  {visible ? (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Hidden
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </SectionCard>

      {/* Hero Section */}
      <SectionCard title="1. Hero Section" subtitle="Headline lines, CTA buttons, background images, and animated stats.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Kicker Eyebrow">
            <input
              type="text"
              value={draft.hero.kicker}
              onChange={(e) =>
                setDraft((p) => ({ ...p, hero: { ...p.hero, kicker: e.target.value } }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Marquee Label">
            <input
              type="text"
              value={draft.hero.marqueeLabel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, marqueeLabel: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Headline Line 1 (Highlight)">
            <input
              type="text"
              value={draft.hero.headlineLine1Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, headlineLine1Highlight: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Headline Line 1 (Rest)">
            <input
              type="text"
              value={draft.hero.headlineLine1Rest}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, headlineLine1Rest: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Headline Line 2 (Prefix)">
            <input
              type="text"
              value={draft.hero.headlineLine2Prefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, headlineLine2Prefix: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Headline Line 2 (Highlight)">
            <input
              type="text"
              value={draft.hero.headlineLine2Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, headlineLine2Highlight: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Headline Line 3">
            <input
              type="text"
              value={draft.hero.headlineLine3}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, headlineLine3: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Secondary CTA Target Path">
            <input
              type="text"
              value={draft.hero.secondaryCtaHref}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, secondaryCtaHref: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Primary CTA Label">
            <input
              type="text"
              value={draft.hero.primaryCtaLabel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, primaryCtaLabel: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Secondary CTA Label">
            <input
              type="text"
              value={draft.hero.secondaryCtaLabel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  hero: { ...p.hero, secondaryCtaLabel: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <Field label="Hero Description">
          <textarea
            rows={2}
            value={draft.hero.description}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                hero: { ...p.hero, description: e.target.value },
              }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUrlField
            label="Desktop Hero Background Image"
            value={draft.hero.imageDesktop}
            onChange={(url) =>
              setDraft((p) => ({ ...p, hero: { ...p.hero, imageDesktop: url } }))
            }
            onOpenPicker={() =>
              setPickerTarget(() => (url: string) =>
                setDraft((p) => ({ ...p, hero: { ...p.hero, imageDesktop: url } }))
              )
            }
          />
          <ImageUrlField
            label="Mobile Hero Background Image"
            value={draft.hero.imageMobile}
            onChange={(url) =>
              setDraft((p) => ({ ...p, hero: { ...p.hero, imageMobile: url } }))
            }
            onOpenPicker={() =>
              setPickerTarget(() => (url: string) =>
                setDraft((p) => ({ ...p, hero: { ...p.hero, imageMobile: url } }))
              )
            }
          />
        </div>

        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
              Hero Metrics Strip
            </span>
            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  hero: {
                    ...p.hero,
                    stats: [
                      ...p.hero.stats,
                      {
                        id: `stat-${Date.now()}`,
                        numericValue: 100,
                        suffix: '+',
                        label: 'New Metric',
                      },
                    ],
                  },
                }))
              }
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add Stat
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {draft.hero.stats.map((stat, idx) => (
              <div
                key={stat.id || idx}
                className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] grid grid-cols-3 gap-2 items-end"
              >
                <Field label="Value">
                  <input
                    type="number"
                    step="any"
                    value={stat.numericValue}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraft((p) => ({
                        ...p,
                        hero: {
                          ...p.hero,
                          stats: p.hero.stats.map((s, i) =>
                            i === idx ? { ...s, numericValue: val } : s
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <Field label="Suffix">
                  <input
                    type="text"
                    value={stat.suffix}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        hero: {
                          ...p.hero,
                          stats: p.hero.stats.map((s, i) =>
                            i === idx ? { ...s, suffix: val } : s
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        hero: {
                          ...p.hero,
                          stats: p.hero.stats.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className={ADMIN_BTN_DANGER}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="col-span-3">
                  <Field label="Label">
                    <input
                      type="text"
                      value={stat.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((p) => ({
                          ...p,
                          hero: {
                            ...p.hero,
                            stats: p.hero.stats.map((s, i) =>
                              i === idx ? { ...s, label: val } : s
                            ),
                          },
                        }));
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                </div>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      {/* About Section */}
      <SectionCard title="2. About Section (Homepage)" subtitle="Introduction copy, studio visual, and 3 core pillars.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.about.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({ ...p, about: { ...p.about, eyebrow: e.target.value } }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="CTA Button Label">
            <input
              type="text"
              value={draft.about.ctaLabel}
              onChange={(e) =>
                setDraft((p) => ({ ...p, about: { ...p.about, ctaLabel: e.target.value } }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.about.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  about: { ...p.about, headingLine1: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2">
            <input
              type="text"
              value={draft.about.headingLine2}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  about: { ...p.about, headingLine2: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <Field label="Description">
          <textarea
            rows={3}
            value={draft.about.description}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                about: { ...p.about, description: e.target.value },
              }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUrlField
            label="Section Image"
            value={draft.about.image}
            onChange={(url) =>
              setDraft((p) => ({ ...p, about: { ...p.about, image: url } }))
            }
            onOpenPicker={() =>
              setPickerTarget(() => (url: string, alt?: string) =>
                setDraft((p) => ({
                  ...p,
                  about: {
                    ...p.about,
                    image: url,
                    imageAlt: alt || p.about.imageAlt,
                  },
                }))
              )
            }
          />
          <Field label="Image Alt Text">
            <input
              type="text"
              value={draft.about.imageAlt}
              onChange={(e) =>
                setDraft((p) => ({ ...p, about: { ...p.about, imageAlt: e.target.value } }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <div className="space-y-2 pt-2">
          <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
            About Pillars
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {draft.about.pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
              >
                <Field label={`Pillar ${idx + 1} Title`}>
                  <input
                    type="text"
                    value={pillar.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          pillars: p.about.pillars.map((pl, i) =>
                            i === idx ? { ...pl, title: val } : pl
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <Field label="Summary">
                  <textarea
                    rows={2}
                    value={pillar.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          pillars: p.about.pillars.map((pl, i) =>
                            i === idx ? { ...pl, text: val } : pl
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      {/* Selected Clients, Services, Featured Work Headings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard title="3. Clients Section">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.clients.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  clients: { ...p.clients, eyebrow: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Prefix">
            <input
              type="text"
              value={draft.clients.headingPrefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  clients: { ...p.clients, headingPrefix: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Muted Word">
            <input
              type="text"
              value={draft.clients.headingMuted}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  clients: { ...p.clients, headingMuted: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Intro Copy">
            <textarea
              rows={2}
              value={draft.clients.intro}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  clients: { ...p.clients, intro: e.target.value },
                }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>

        <SectionCard title="4. Services Heading">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.servicesSection.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  servicesSection: {
                    ...p.servicesSection,
                    eyebrow: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.servicesSection.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  servicesSection: {
                    ...p.servicesSection,
                    headingLine1: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Prefix">
            <input
              type="text"
              value={draft.servicesSection.headingLine2Prefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  servicesSection: {
                    ...p.servicesSection,
                    headingLine2Prefix: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Highlight">
            <input
              type="text"
              value={draft.servicesSection.headingLine2Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  servicesSection: {
                    ...p.servicesSection,
                    headingLine2Highlight: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Intro Copy">
            <textarea
              rows={2}
              value={draft.servicesSection.intro}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  servicesSection: {
                    ...p.servicesSection,
                    intro: e.target.value,
                  },
                }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>

        <SectionCard title="5. Featured Work Heading">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.workSection.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  workSection: { ...p.workSection, eyebrow: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.workSection.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  workSection: { ...p.workSection, headingLine1: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Prefix">
            <input
              type="text"
              value={draft.workSection.headingLine2Prefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  workSection: {
                    ...p.workSection,
                    headingLine2Prefix: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Highlight">
            <input
              type="text"
              value={draft.workSection.headingLine2Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  workSection: {
                    ...p.workSection,
                    headingLine2Highlight: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="View All CTA Label">
            <input
              type="text"
              value={draft.workSection.ctaLabel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  workSection: { ...p.workSection, ctaLabel: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </SectionCard>
      </div>

      {/* Process Section */}
      <SectionCard title="6. Process Section (Homepage)" subtitle="Four-step methodology strip on homepage.">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.processSection.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  processSection: { ...p.processSection, eyebrow: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.processSection.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  processSection: {
                    ...p.processSection,
                    headingLine1: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2">
            <input
              type="text"
              value={draft.processSection.headingLine2}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  processSection: {
                    ...p.processSection,
                    headingLine2: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>
        <Field label="Intro Copy">
          <textarea
            rows={2}
            value={draft.processSection.intro}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                processSection: { ...p.processSection, intro: e.target.value },
              }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {draft.processSection.stages.map((stage, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2.5"
            >
              <div className="grid grid-cols-3 gap-2">
                <Field label="Number">
                  <input
                    type="text"
                    value={stage.number}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        processSection: {
                          ...p.processSection,
                          stages: p.processSection.stages.map((st, i) =>
                            i === idx ? { ...st, number: val } : st
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <Field label="Phase Tag">
                  <input
                    type="text"
                    value={stage.phase}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        processSection: {
                          ...p.processSection,
                          stages: p.processSection.stages.map((st, i) =>
                            i === idx ? { ...st, phase: val } : st
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <Field label="Icon">
                  <select
                    value={stage.icon}
                    onChange={(e) => {
                      const val = e.target.value as 'search' | 'compass' | 'pen' | 'trending';
                      setDraft((p) => ({
                        ...p,
                        processSection: {
                          ...p.processSection,
                          stages: p.processSection.stages.map((st, i) =>
                            i === idx ? { ...st, icon: val } : st
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_SELECT}
                  >
                    <option value="search">Search</option>
                    <option value="compass">Compass</option>
                    <option value="pen">Pen Tool</option>
                    <option value="trending">Trending</option>
                  </select>
                </Field>
              </div>
              <Field label="Title">
                <input
                  type="text"
                  value={stage.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      processSection: {
                        ...p.processSection,
                        stages: p.processSection.stages.map((st, i) =>
                          i === idx ? { ...st, title: val } : st
                        ),
                      },
                    }));
                  }}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Description">
                <textarea
                  rows={2}
                  value={stage.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      processSection: {
                        ...p.processSection,
                        stages: p.processSection.stages.map((st, i) =>
                          i === idx ? { ...st, description: val } : st
                        ),
                      },
                    }));
                  }}
                  className={ADMIN_TEXTAREA}
                />
              </Field>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Why Brand Yatra */}
      <SectionCard title="7. Why Brand Yatra Section">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.whySection.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  whySection: { ...p.whySection, eyebrow: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.whySection.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  whySection: { ...p.whySection, headingLine1: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2 Prefix">
            <input
              type="text"
              value={draft.whySection.headingLine2Prefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  whySection: {
                    ...p.whySection,
                    headingLine2Prefix: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2 Highlight">
            <input
              type="text"
              value={draft.whySection.headingLine2Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  whySection: {
                    ...p.whySection,
                    headingLine2Highlight: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <Field label="Intro Copy">
          <textarea
            rows={2}
            value={draft.whySection.intro}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                whySection: { ...p.whySection, intro: e.target.value },
              }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUrlField
            label="Feature Image"
            value={draft.whySection.image}
            onChange={(url) =>
              setDraft((p) => ({
                ...p,
                whySection: { ...p.whySection, image: url },
              }))
            }
            onOpenPicker={() =>
              setPickerTarget(() => (url: string, alt?: string) =>
                setDraft((p) => ({
                  ...p,
                  whySection: {
                    ...p.whySection,
                    image: url,
                    imageAlt: alt || p.whySection.imageAlt,
                  },
                }))
              )
            }
          />
          <Field label="Feature Image Alt">
            <input
              type="text"
              value={draft.whySection.imageAlt}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  whySection: { ...p.whySection, imageAlt: e.target.value },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {draft.whySection.benefits.map((b, idx) => (
            <div
              key={b.id || idx}
              className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
            >
              <div className="grid grid-cols-3 gap-2">
                <Field label="Number">
                  <input
                    type="text"
                    value={b.number}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        whySection: {
                          ...p.whySection,
                          benefits: p.whySection.benefits.map((item, i) =>
                            i === idx ? { ...item, number: val } : item
                          ),
                        },
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <div className="col-span-2">
                  <Field label="Benefit Title">
                    <input
                      type="text"
                      value={b.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((p) => ({
                          ...p,
                          whySection: {
                            ...p.whySection,
                            benefits: p.whySection.benefits.map((item, i) =>
                              i === idx ? { ...item, title: val } : item
                            ),
                          },
                        }));
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                </div>
              </div>
              <Field label="Description">
                <textarea
                  rows={2}
                  value={b.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      whySection: {
                        ...p.whySection,
                        benefits: p.whySection.benefits.map((item, i) =>
                          i === idx ? { ...item, description: val } : item
                        ),
                      },
                    }));
                  }}
                  className={ADMIN_TEXTAREA}
                />
              </Field>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Insights & Project CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="8. Insights Section Heading">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.insightsSection.eyebrow}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  insightsSection: {
                    ...p.insightsSection,
                    eyebrow: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.insightsSection.headingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  insightsSection: {
                    ...p.insightsSection,
                    headingLine1: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2">
            <input
              type="text"
              value={draft.insightsSection.headingLine2}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  insightsSection: {
                    ...p.insightsSection,
                    headingLine2: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="CTA Button Label">
            <input
              type="text"
              value={draft.insightsSection.ctaLabel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  insightsSection: {
                    ...p.insightsSection,
                    ctaLabel: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </SectionCard>

        <SectionCard title="9. Closing Project CTA Section">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Heading Line 1">
              <input
                type="text"
                value={draft.ctaSection.headingLine1}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaSection: { ...p.ctaSection, headingLine1: e.target.value },
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Heading Line 2">
              <input
                type="text"
                value={draft.ctaSection.headingLine2}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaSection: { ...p.ctaSection, headingLine2: e.target.value },
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="CTA Description">
            <textarea
              rows={2}
              value={draft.ctaSection.description}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  ctaSection: { ...p.ctaSection, description: e.target.value },
                }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Primary Button">
              <input
                type="text"
                value={draft.ctaSection.primaryCtaLabel}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaSection: {
                      ...p.ctaSection,
                      primaryCtaLabel: e.target.value,
                    },
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Secondary Button">
              <input
                type="text"
                value={draft.ctaSection.secondaryCtaLabel}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaSection: {
                      ...p.ctaSection,
                      secondaryCtaLabel: e.target.value,
                    },
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
        </SectionCard>
      </div>

      <MediaPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultFolder="home"
        onSelect={(url, alt) => {
          pickerTarget?.(url, alt);
        }}
      />
    </div>
  );
}
