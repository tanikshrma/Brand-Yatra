import { useEffect, useMemo, useState } from 'react';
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
  ImageUploadField,
  Modal,
  PageHeader,
  TextArea,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

type MediaTarget = 'heroDesktop' | 'heroMobile' | 'aboutImage' | 'whyImage' | null;

export function HomepageManager({
  actor,
  embedded = false,
}: {
  actor: CmsActor;
  embedded?: boolean;
}) {
  const { siteConfig, refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [draft, setDraft] = useState<HomepageConfig>(() =>
    structuredClone(siteConfig.homepage)
  );
  const [baseline, setBaseline] = useState<string>(() =>
    JSON.stringify(siteConfig.homepage)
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
        const source = res?.payload ? structuredClone(res.payload) : structuredClone(siteConfig.homepage);
        setDraft(source);
        setBaseline(JSON.stringify(source));
        if (res?.payload) {
          setLoadedDraftNote(`Editing saved draft by ${res.updatedBy}`);
        } else {
          setLoadedDraftNote(null);
        }
      })
      .catch(() => {
        if (!active) return;
        const fallback = structuredClone(siteConfig.homepage);
        setDraft(fallback);
        setBaseline(JSON.stringify(fallback));
      });
    return () => {
      active = false;
    };
  }, [siteConfig.homepage]);

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline]);
  useUnsavedGuard(isDirty);

  const handleDiscard = () => {
    setDraft(JSON.parse(baseline) as HomepageConfig);
    pushToast('Discarded unsaved homepage edits.', 'info');
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDraft(actor, 'homepage', draft);
      setBaseline(JSON.stringify(draft));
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
      setBaseline(JSON.stringify(draft));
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

  const visibleCount = visKeys.filter((k) => Boolean(draft.sectionVisibility[k.key])).length;

  const actionButtons = (
    <>
      <AdminButton variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
        <Eye className="w-3.5 h-3.5" />
        Preview
      </AdminButton>
      <AdminButton variant="secondary" size="sm" onClick={handleSaveDraft} disabled={saving}>
        <Save className="w-3.5 h-3.5" />
        Save Draft
      </AdminButton>
      <AdminButton variant="primary" size="sm" onClick={handlePublish} disabled={saving}>
        <Upload className="w-3.5 h-3.5" />
        {saving ? 'Publishing…' : 'Publish Live'}
      </AdminButton>
    </>
  );

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title="Homepage Sections"
          description="Control homepage section visibility and update hero, about, process, and call-to-action copy. Save drafts before publishing live."
          actions={actionButtons}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-[13px] ${t.textSubtle}`}>
              {visibleCount} of {visKeys.length} sections visible on the live homepage.
              {loadedDraftNote && (
                <span className={`ml-2 font-medium ${t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'}`}>
                  {loadedDraftNote}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actionButtons}</div>
        </div>
      )}

      {!embedded && loadedDraftNote && (
        <p className={`text-[12.5px] font-medium ${t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'}`}>
          {loadedDraftNote}
        </p>
      )}

      <UnsavedChangesBanner
        visible={isDirty}
        onDiscard={handleDiscard}
        onSave={handleSaveDraft}
        saving={saving}
        saveLabel="Save Draft"
      />

      {/* Section Visibility */}
      <section className={`p-5 space-y-4 ${t.surface}`}>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className={`text-[14px] font-semibold ${t.text}`}>Section Visibility</h3>
          <span className={`text-[12px] tabular-nums ${t.textSubtle}`}>
            {visibleCount} active
          </span>
        </div>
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
        <h3 className={`text-[14px] font-semibold ${t.text}`}>Hero Banner</h3>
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
          <ImageUploadField
            label="Desktop Hero Image"
            value={draft.hero.imageDesktop}
            onChange={(next) =>
              setDraft({ ...draft, hero: { ...draft.hero, imageDesktop: next } })
            }
            onPick={() => setMediaTarget('heroDesktop')}
            buttonLabel="Browse"
          />
          <ImageUploadField
            label="Mobile Hero Image"
            value={draft.hero.imageMobile}
            onChange={(next) =>
              setDraft({ ...draft, hero: { ...draft.hero, imageMobile: next } })
            }
            onPick={() => setMediaTarget('heroMobile')}
            buttonLabel="Browse"
          />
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

      {/* About & Why / CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={`p-5 space-y-4 ${t.surface}`}>
          <h3 className={`text-[14px] font-semibold ${t.text}`}>About Section</h3>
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
          <ImageUploadField
            label="Studio Image"
            value={draft.about.image}
            onChange={(next) => setDraft({ ...draft, about: { ...draft.about, image: next } })}
            onPick={() => setMediaTarget('aboutImage')}
            buttonLabel="Browse"
          />
        </section>

        <section className={`p-5 space-y-4 ${t.surface}`}>
          <h3 className={`text-[14px] font-semibold ${t.text}`}>Bottom CTA & Why Section</h3>
          <Field label="Why Brand Yatra Intro">
            <TextArea
              rows={2}
              value={draft.whySection.intro}
              onChange={(e) =>
                setDraft({ ...draft, whySection: { ...draft.whySection, intro: e.target.value } })
              }
            />
          </Field>
          <ImageUploadField
            label="Why Section Image"
            value={draft.whySection.image}
            onChange={(next) =>
              setDraft({ ...draft, whySection: { ...draft.whySection, image: next } })
            }
            onPick={() => setMediaTarget('whyImage')}
            buttonLabel="Browse"
          />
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
          <div className="p-6 rounded-[4px] bg-[#0D0D0D] text-white border border-[#242424]">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#F8C311]">{draft.hero.kicker}</p>
            <h4 className="mt-2 font-heading text-4xl leading-none">
              <span className="text-[#F8C311]">{draft.hero.headlineLine1Highlight}</span> {draft.hero.headlineLine1Rest}
            </h4>
            <p className="mt-2 text-[13.5px] text-[#A3A3A3]">{draft.hero.description}</p>
          </div>
          <p className={`text-[12.5px] ${t.textMuted}`}>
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
