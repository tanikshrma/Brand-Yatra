import { useEffect, useState } from 'react';
import { Eye, Save, Upload } from 'lucide-react';
import {
  getSiteConfigDraft,
  publishSiteConfig,
  saveSiteConfigDraft,
  type CmsActor,
} from '../../cms/repository';
import type { HomepageConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  Field,
  Modal,
  SectionHeader,
  TextArea,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  useAdminTheme,
  useToast,
} from './ui';

type MediaTarget = 'heroDesktop' | 'heroMobile' | 'aboutImage' | 'whyImage' | null;

export function HomepageManager({ actor }: { actor: CmsActor }) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [draft, setDraft] = useState<HomepageConfig>(() =>
    structuredClone(siteConfig.homepage)
  );
  const [loadedDraftNote, setLoadedDraftNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<MediaTarget>(null);

  useEffect(() => {
    let active = true;
    getSiteConfigDraft('homepage')
      .then((res) => {
        if (!active) return;
        if (res?.payload) {
          setDraft(structuredClone(res.payload));
          setLoadedDraftNote(`Editing saved draft by ${res.updatedBy}`);
        } else {
          setDraft(structuredClone(siteConfig.homepage));
        }
      })
      .catch(() => {
        if (active) setDraft(structuredClone(siteConfig.homepage));
      });
    return () => {
      active = false;
    };
  }, [siteConfig.homepage]);

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'homepage', draft);
      setLoadedDraftNote(`Draft saved by ${actor.email}`);
      pushToast('Homepage draft saved privately.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save homepage draft.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      await publishSiteConfig(actor, 'homepage', draft);
      await refreshPublicContent({ bypassCache: true });
      setLoadedDraftNote(null);
      pushToast('Homepage changes published live.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not publish homepage.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const visKeys: Array<{ key: keyof HomepageConfig['sectionVisibility']; label: string }> = [
    { key: 'hero', label: 'Hero Banner' },
    { key: 'about', label: 'About / Who We Are' },
    { key: 'clients', label: 'Selected Clients' },
    { key: 'services', label: 'Services Overview' },
    { key: 'featuredWork', label: 'Featured Work' },
    { key: 'process', label: 'Process Stages' },
    { key: 'whyBrandYatra', label: 'Why Brand Yatra' },
    { key: 'insights', label: 'Insights & Guides' },
    { key: 'cta', label: 'Bottom Project CTA' },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Homepage Sections"
        description="Toggle homepage sections and edit hero, about, process, and call-to-action copy. Save as draft before publishing live."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="w-4 h-4" />
              Preview
            </AdminButton>
            <AdminButton variant="secondary" size="sm" onClick={handleSaveDraft} disabled={saving}>
              <Save className="w-4 h-4" />
              Save Draft
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={handlePublish} disabled={saving}>
              <Upload className="w-4 h-4" />
              {saving ? 'Publishing…' : 'Publish Live'}
            </AdminButton>
          </>
        }
      />

      {loadedDraftNote && (
        <p className="text-xs text-[#F8C311]">{loadedDraftNote}</p>
      )}

      {/* Visibility Controls */}
      <section className={`p-5 space-y-4 ${t.surface}`}>
        <h3 className={`text-sm font-semibold ${t.text}`}>Section Visibility</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
          {visKeys.map((item) => (
            <ToggleSwitch
              key={item.key}
              label={item.label}
              checked={Boolean(draft.sectionVisibility[item.key])}
              onChange={(checked) =>
                setDraft({
                  ...draft,
                  sectionVisibility: { ...draft.sectionVisibility, [item.key]: checked },
                })
              }
            />
          ))}
        </div>
      </section>

      {/* Hero Content */}
      <section className={`p-5 space-y-4 ${t.surface}`}>
        <h3 className={`text-sm font-semibold ${t.text}`}>Hero Banner</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Kicker">
            <TextInput
              value={draft.hero.kicker}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, kicker: e.target.value } })}
            />
          </Field>
          <Field label="Headline Line 3">
            <TextInput
              value={draft.hero.headlineLine3}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, headlineLine3: e.target.value } })
              }
            />
          </Field>
          <Field label="Primary CTA Label">
            <TextInput
              value={draft.hero.primaryCtaLabel}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, primaryCtaLabel: e.target.value } })
              }
            />
          </Field>
          <Field label="Secondary CTA Label">
            <TextInput
              value={draft.hero.secondaryCtaLabel}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, secondaryCtaLabel: e.target.value } })
              }
            />
          </Field>
          <Field label="Desktop Hero Image">
            <div className="flex gap-2">
              <TextInput
                value={draft.hero.imageDesktop}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, imageDesktop: e.target.value } })
                }
              />
              <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('heroDesktop')}>
                Pick
              </AdminButton>
            </div>
          </Field>
          <Field label="Mobile Hero Image">
            <div className="flex gap-2">
              <TextInput
                value={draft.hero.imageMobile}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, imageMobile: e.target.value } })
                }
              />
              <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('heroMobile')}>
                Pick
              </AdminButton>
            </div>
          </Field>
        </div>
        <Field label="Hero Description">
          <TextArea
            rows={2}
            value={draft.hero.description}
            onChange={(e) =>
              setDraft({ ...draft, hero: { ...draft.hero, description: e.target.value } })
            }
          />
        </Field>
      </section>

      {/* About & Why */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={`p-5 space-y-4 ${t.surface}`}>
          <h3 className={`text-sm font-semibold ${t.text}`}>About Section</h3>
          <Field label="Eyebrow">
            <TextInput
              value={draft.about.eyebrow}
              onChange={(e) => setDraft({ ...draft, about: { ...draft.about, eyebrow: e.target.value } })}
            />
          </Field>
          <Field label="Heading Line 1">
            <TextInput
              value={draft.about.headingLine1}
              onChange={(e) =>
                setDraft({ ...draft, about: { ...draft.about, headingLine1: e.target.value } })
              }
            />
          </Field>
          <Field label="Heading Line 2">
            <TextInput
              value={draft.about.headingLine2}
              onChange={(e) =>
                setDraft({ ...draft, about: { ...draft.about, headingLine2: e.target.value } })
              }
            />
          </Field>
          <Field label="Description">
            <TextArea
              rows={2}
              value={draft.about.description}
              onChange={(e) =>
                setDraft({ ...draft, about: { ...draft.about, description: e.target.value } })
              }
            />
          </Field>
          <Field label="Studio Image">
            <div className="flex gap-2">
              <TextInput
                value={draft.about.image}
                onChange={(e) => setDraft({ ...draft, about: { ...draft.about, image: e.target.value } })}
              />
              <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('aboutImage')}>
                Pick
              </AdminButton>
            </div>
          </Field>
        </section>

        <section className={`p-5 space-y-4 ${t.surface}`}>
          <h3 className={`text-sm font-semibold ${t.text}`}>Bottom CTA & Why Section</h3>
          <Field label="Why Brand Yatra Intro">
            <TextArea
              rows={2}
              value={draft.whySection.intro}
              onChange={(e) =>
                setDraft({ ...draft, whySection: { ...draft.whySection, intro: e.target.value } })
              }
            />
          </Field>
          <Field label="Why Section Image">
            <div className="flex gap-2">
              <TextInput
                value={draft.whySection.image}
                onChange={(e) =>
                  setDraft({ ...draft, whySection: { ...draft.whySection, image: e.target.value } })
                }
              />
              <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('whyImage')}>
                Pick
              </AdminButton>
            </div>
          </Field>
          <Field label="CTA Heading Line 1">
            <TextInput
              value={draft.ctaSection.headingLine1}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ctaSection: { ...draft.ctaSection, headingLine1: e.target.value },
                })
              }
            />
          </Field>
          <Field label="CTA Heading Line 2">
            <TextInput
              value={draft.ctaSection.headingLine2}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ctaSection: { ...draft.ctaSection, headingLine2: e.target.value },
                })
              }
            />
          </Field>
          <Field label="CTA Description">
            <TextArea
              rows={2}
              value={draft.ctaSection.description}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ctaSection: { ...draft.ctaSection, description: e.target.value },
                })
              }
            />
          </Field>
        </section>
      </div>

      <Modal open={previewOpen} title="Homepage Summary Preview" onClose={() => setPreviewOpen(false)} size="md">
        <div className="space-y-4">
          <div className="p-5 bg-[#0D0D0D] text-white border border-[#242424]">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#F8C311]">{draft.hero.kicker}</p>
            <h4 className="mt-2 font-heading text-4xl leading-none">
              <span className="text-[#F8C311]">{draft.hero.headlineLine1Highlight}</span> {draft.hero.headlineLine1Rest}
            </h4>
            <p className="mt-2 text-sm text-[#A3A3A3]">{draft.hero.description}</p>
          </div>
          <p className={`text-xs ${t.textMuted}`}>
            Visible sections: {visKeys.filter((k) => draft.sectionVisibility[k.key]).map((k) => k.label).join(', ')}
          </p>
        </div>
      </Modal>

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        actor={actor}
        defaultFolder="brand-yatra/home"
        onClose={() => setMediaTarget(null)}
        onSelect={(asset) => {
          if (mediaTarget === 'heroDesktop') {
            setDraft({ ...draft, hero: { ...draft.hero, imageDesktop: asset.url } });
          } else if (mediaTarget === 'heroMobile') {
            setDraft({ ...draft, hero: { ...draft.hero, imageMobile: asset.url } });
          } else if (mediaTarget === 'aboutImage') {
            setDraft({ ...draft, about: { ...draft.about, image: asset.url, imageAlt: asset.altText || draft.about.imageAlt } });
          } else if (mediaTarget === 'whyImage') {
            setDraft({ ...draft, whySection: { ...draft.whySection, image: asset.url, imageAlt: asset.altText || draft.whySection.imageAlt } });
          }
        }}
      />
    </div>
  );
}
