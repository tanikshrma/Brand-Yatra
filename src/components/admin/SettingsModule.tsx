import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { saveSiteConfigDoc } from '../../cms/service';
import type {
  GlobalSiteSettings,
  LegalBundleConfig,
  ProcessPageConfig,
} from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_INPUT,
  ADMIN_TEXTAREA,
  Field,
  SectionCard,
  joinLines,
  splitLines,
} from './adminStyles';

type SettingsTab = 'global' | 'process' | 'legal';

export function SettingsModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { siteConfig, firebaseUser, refreshPublicContent } = useCms();
  const [tab, setTab] = useState<SettingsTab>('global');
  const [globalDraft, setGlobalDraft] = useState<GlobalSiteSettings>(
    siteConfig.global
  );
  const [processDraft, setProcessDraft] = useState<ProcessPageConfig>(
    siteConfig.process
  );
  const [legalDraft, setLegalDraft] = useState<LegalBundleConfig>(
    siteConfig.legal
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setGlobalDraft(siteConfig.global);
    setProcessDraft(siteConfig.process);
    setLegalDraft(siteConfig.legal);
  }, [siteConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updater = firebaseUser?.email || 'admin';
      if (tab === 'global') {
        await saveSiteConfigDoc('global', globalDraft, updater);
      } else if (tab === 'process') {
        await saveSiteConfigDoc('process', processDraft, updater);
      } else {
        await saveSiteConfigDoc('legal', legalDraft, updater);
      }
      await refreshPublicContent();
      onNotify(
        tab === 'global'
          ? 'Global website settings saved.'
          : tab === 'process'
            ? 'Process page updated.'
            : 'Legal documents published.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save settings.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Website Settings & Core Pages
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Manage brand details, contact channels, socials, Our Process page, and Legal policies.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Active Tab'}
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="inline-flex rounded-lg border border-[#E6E5E0] bg-white p-1 gap-1">
        {(
          [
            ['global', 'Brand & Contact'],
            ['process', 'Process Page'],
            ['legal', 'Legal Pages'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#111111] text-white'
                : 'text-[#5B5A55] hover:text-[#111111]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'global' && (
        <div className="space-y-6">
          <SectionCard title="Brand Identity & Header/Footer Copy">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Brand Name">
                <input
                  type="text"
                  value={globalDraft.brandName}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({ ...p, brandName: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Tagline">
                <input
                  type="text"
                  value={globalDraft.tagline}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({ ...p, tagline: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Header CTA Label">
                <input
                  type="text"
                  value={globalDraft.headerCta}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({ ...p, headerCta: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Copyright Name">
                <input
                  type="text"
                  value={globalDraft.copyrightName}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({
                      ...p,
                      copyrightName: e.target.value,
                    }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>
            <Field label="Footer Description">
              <textarea
                rows={2}
                value={globalDraft.footerDescription}
                onChange={(e) =>
                  setGlobalDraft((p) => ({
                    ...p,
                    footerDescription: e.target.value,
                  }))
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </SectionCard>

          <SectionCard title="Verified Contact Details">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Contact Email">
                <input
                  type="email"
                  value={globalDraft.contact.email}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, email: e.target.value },
                    }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Phone Number (Optional)">
                <input
                  type="text"
                  value={globalDraft.contact.phone}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, phone: e.target.value },
                    }))
                  }
                  placeholder="Leave blank if hidden"
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Office Location (Optional)">
                <input
                  type="text"
                  value={globalDraft.contact.location}
                  onChange={(e) =>
                    setGlobalDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, location: e.target.value },
                    }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>
          </SectionCard>

          <SectionCard
            title="Social Profile URLs"
            subtitle="Only non-empty URLs render publicly on the footer and Contact page."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {['instagram', 'linkedin', 'youtube', 'behance'].map((platform) => (
                <Field key={platform} label={platform}>
                  <input
                    type="url"
                    value={globalDraft.socials[platform] || ''}
                    onChange={(e) =>
                      setGlobalDraft((p) => ({
                        ...p,
                        socials: { ...p.socials, [platform]: e.target.value },
                      }))
                    }
                    placeholder={`https://${platform}.com/...`}
                    className={ADMIN_INPUT}
                  />
                </Field>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'process' && (
        <div className="space-y-6">
          <SectionCard title="Process Page Hero & CTA">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Hero Eyebrow">
                <input
                  type="text"
                  value={processDraft.heroEyebrow}
                  onChange={(e) =>
                    setProcessDraft((p) => ({ ...p, heroEyebrow: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="CTA Eyebrow">
                <input
                  type="text"
                  value={processDraft.ctaEyebrow}
                  onChange={(e) =>
                    setProcessDraft((p) => ({ ...p, ctaEyebrow: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Phases Eyebrow">
                <input
                  type="text"
                  value={processDraft.phasesEyebrow}
                  onChange={(e) =>
                    setProcessDraft((p) => ({ ...p, phasesEyebrow: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </Field>
              {[0, 1, 2].map((idx) => (
                <Field key={idx} label={`Hero Line ${idx + 1}`}>
                  <input
                    type="text"
                    value={processDraft.heroLines[idx]}
                    onChange={(e) => {
                      const next = [...processDraft.heroLines] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setProcessDraft((p) => ({ ...p, heroLines: next }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
              ))}
            </div>
            <Field label="Hero Description">
              <textarea
                rows={2}
                value={processDraft.heroDescription}
                onChange={(e) =>
                  setProcessDraft((p) => ({
                    ...p,
                    heroDescription: e.target.value,
                  }))
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
            <Field label="Phases Section Intro">
              <textarea
                rows={2}
                value={processDraft.phasesIntro}
                onChange={(e) =>
                  setProcessDraft((p) => ({ ...p, phasesIntro: e.target.value }))
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </SectionCard>

          <SectionCard title="Process Phases (4 Stages)">
            <div className="space-y-4">
              {processDraft.phases.map((phase, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Field label="Number">
                      <input
                        type="text"
                        value={phase.number}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProcessDraft((p) => ({
                            ...p,
                            phases: p.phases.map((ph, i) =>
                              i === idx ? { ...ph, number: val } : ph
                            ),
                          }));
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                    <Field label="Title">
                      <input
                        type="text"
                        value={phase.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProcessDraft((p) => ({
                            ...p,
                            phases: p.phases.map((ph, i) =>
                              i === idx ? { ...ph, title: val } : ph
                            ),
                          }));
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                    <Field label="Subtitle">
                      <input
                        type="text"
                        value={phase.subtitle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProcessDraft((p) => ({
                            ...p,
                            phases: p.phases.map((ph, i) =>
                              i === idx ? { ...ph, subtitle: val } : ph
                            ),
                          }));
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                  </div>
                  <Field label="Summary">
                    <textarea
                      rows={2}
                      value={phase.summary}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProcessDraft((p) => ({
                          ...p,
                          phases: p.phases.map((ph, i) =>
                            i === idx ? { ...ph, summary: val } : ph
                          ),
                        }));
                      }}
                      className={ADMIN_TEXTAREA}
                    />
                  </Field>
                  <Field label="Deliverables" hint="One per line">
                    <textarea
                      rows={3}
                      value={joinLines(phase.deliverables)}
                      onChange={(e) => {
                        const val = splitLines(e.target.value);
                        setProcessDraft((p) => ({
                          ...p,
                          phases: p.phases.map((ph, i) =>
                            i === idx ? { ...ph, deliverables: val } : ph
                          ),
                        }));
                      }}
                      className={ADMIN_TEXTAREA}
                    />
                  </Field>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'legal' && (
        <div className="space-y-6">
          {(['privacy-policy', 'terms', 'cookie-policy'] as const).map((docKey) => {
            const docItem = legalDraft[docKey];
            return (
              <SectionCard key={docKey} title={`/${docKey} — ${docItem.title}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Eyebrow">
                    <input
                      type="text"
                      value={docItem.eyebrow}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLegalDraft((p) => ({
                          ...p,
                          [docKey]: { ...p[docKey], eyebrow: val },
                        }));
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <Field label="Page Title">
                    <input
                      type="text"
                      value={docItem.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLegalDraft((p) => ({
                          ...p,
                          [docKey]: { ...p[docKey], title: val },
                        }));
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                </div>
                <Field label="Intro Statement">
                  <textarea
                    rows={2}
                    value={docItem.intro}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLegalDraft((p) => ({
                        ...p,
                        [docKey]: { ...p[docKey], intro: val },
                      }));
                    }}
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
                <div className="space-y-3">
                  {docItem.sections.map((sec, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
                    >
                      <Field label={`Clause ${idx + 1} Heading`}>
                        <input
                          type="text"
                          value={sec.heading}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLegalDraft((p) => ({
                              ...p,
                              [docKey]: {
                                ...p[docKey],
                                sections: p[docKey].sections.map((s, i) =>
                                  i === idx ? { ...s, heading: val } : s
                                ),
                              },
                            }));
                          }}
                          className={ADMIN_INPUT}
                        />
                      </Field>
                      <Field label="Paragraphs" hint="One per line">
                        <textarea
                          rows={2}
                          value={joinLines(sec.paragraphs)}
                          onChange={(e) => {
                            const val = splitLines(e.target.value);
                            setLegalDraft((p) => ({
                              ...p,
                              [docKey]: {
                                ...p[docKey],
                                sections: p[docKey].sections.map((s, i) =>
                                  i === idx ? { ...s, paragraphs: val } : s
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
            );
          })}
        </div>
      )}
    </div>
  );
}
