import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { saveSiteConfigDoc } from '../../cms/service';
import type { AboutPageConfig } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_TEXTAREA,
  Field,
  ImageUrlField,
  SectionCard,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

export function AboutEditorModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { siteConfig, firebaseUser, refreshPublicContent } = useCms();
  const [draft, setDraft] = useState<AboutPageConfig>(siteConfig.about);
  const [saving, setSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    null | ((url: string, alt?: string) => void)
  >(null);

  useEffect(() => {
    setDraft(siteConfig.about);
  }, [siteConfig.about]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfigDoc('about', draft, firebaseUser?.email || 'admin');
      await refreshPublicContent();
      onNotify('About Us page published successfully.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save About Us page.',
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
            About Us Page Editor
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Update hero messaging, Brand Yatra story, philosophy, expertise & people sections.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Publishing...' : 'Publish About Page'}
        </button>
      </div>

      {/* Hero */}
      <SectionCard title="Hero Banner">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Hero Eyebrow">
            <input
              type="text"
              value={draft.heroEyebrow}
              onChange={(e) => setDraft((p) => ({ ...p, heroEyebrow: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Highlight Phrase">
            <input
              type="text"
              value={draft.heroHighlightPhrase}
              onChange={(e) =>
                setDraft((p) => ({ ...p, heroHighlightPhrase: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          {[0, 1, 2].map((idx) => (
            <Field key={idx} label={`Hero Headline Line ${idx + 1}`}>
              <input
                type="text"
                value={draft.heroLines[idx]}
                onChange={(e) => {
                  const nextLines = [...draft.heroLines] as [string, string, string];
                  nextLines[idx] = e.target.value;
                  setDraft((p) => ({ ...p, heroLines: nextLines }));
                }}
                className={ADMIN_INPUT}
              />
            </Field>
          ))}
        </div>

        <Field label="Hero Description">
          <textarea
            rows={2}
            value={draft.heroDescription}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroDescription: e.target.value }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUrlField
            label="Hero Image"
            value={draft.heroImage}
            onChange={(url) => setDraft((p) => ({ ...p, heroImage: url }))}
            onOpenPicker={() =>
              setPickerTarget(() => (url: string, alt?: string) =>
                setDraft((p) => ({
                  ...p,
                  heroImage: url,
                  heroImageAlt: alt || p.heroImageAlt,
                }))
              )
            }
          />
          <Field label="Hero Image Alt">
            <input
              type="text"
              value={draft.heroImageAlt}
              onChange={(e) =>
                setDraft((p) => ({ ...p, heroImageAlt: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>
      </SectionCard>

      {/* Story Section */}
      <SectionCard title="Our Story & Highlights">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Story Eyebrow">
            <input
              type="text"
              value={draft.storyEyebrow}
              onChange={(e) => setDraft((p) => ({ ...p, storyEyebrow: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.storyHeadingLines[0]}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  storyHeadingLines: [e.target.value, p.storyHeadingLines[1]],
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 2">
            <input
              type="text"
              value={draft.storyHeadingLines[1]}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  storyHeadingLines: [p.storyHeadingLines[0], e.target.value],
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <Field label="Story Lead Copy">
          <textarea
            rows={3}
            value={draft.storyLead}
            onChange={(e) => setDraft((p) => ({ ...p, storyLead: e.target.value }))}
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUrlField
            label="Story Feature Image"
            value={draft.storyImage}
            onChange={(url) => setDraft((p) => ({ ...p, storyImage: url }))}
            onOpenPicker={() =>
              setPickerTarget(() => (url: string, alt?: string) =>
                setDraft((p) => ({
                  ...p,
                  storyImage: url,
                  storyImageAlt: alt || p.storyImageAlt,
                }))
              )
            }
          />
          <Field label="Story Image Alt">
            <input
              type="text"
              value={draft.storyImageAlt}
              onChange={(e) =>
                setDraft((p) => ({ ...p, storyImageAlt: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          {draft.storyHighlights.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
            >
              <Field label="Highlight Title">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      storyHighlights: p.storyHighlights.map((h, i) =>
                        i === idx ? { ...h, title: val } : h
                      ),
                    }));
                  }}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Icon">
                <select
                  value={item.icon}
                  onChange={(e) => {
                    const val = e.target.value as 'store' | 'budget' | 'trending';
                    setDraft((p) => ({
                      ...p,
                      storyHighlights: p.storyHighlights.map((h, i) =>
                        i === idx ? { ...h, icon: val } : h
                      ),
                    }));
                  }}
                  className={ADMIN_SELECT}
                >
                  <option value="store">Store / Business</option>
                  <option value="budget">Budget / Currency</option>
                  <option value="trending">Trending Growth</option>
                </select>
              </Field>
              <Field label="Detail">
                <textarea
                  rows={2}
                  value={item.detail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      storyHighlights: p.storyHighlights.map((h, i) =>
                        i === idx ? { ...h, detail: val } : h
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

      {/* Philosophy & Belief Values */}
      <SectionCard title="Philosophy & Belief Values">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Eyebrow">
            <input
              type="text"
              value={draft.philosophyEyebrow}
              onChange={(e) =>
                setDraft((p) => ({ ...p, philosophyEyebrow: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Heading Line 1">
            <input
              type="text"
              value={draft.philosophyHeadingLine1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  philosophyHeadingLine1: e.target.value,
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Prefix">
            <input
              type="text"
              value={draft.philosophyHeadingLine2Prefix}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  philosophyHeadingLine2Prefix: e.target.value,
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <Field label="Line 2 Highlight">
            <input
              type="text"
              value={draft.philosophyHeadingLine2Highlight}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  philosophyHeadingLine2Highlight: e.target.value,
                }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
        </div>

        <Field label="Philosophy Intro">
          <textarea
            rows={2}
            value={draft.philosophyIntro}
            onChange={(e) =>
              setDraft((p) => ({ ...p, philosophyIntro: e.target.value }))
            }
            className={ADMIN_TEXTAREA}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {draft.beliefValues.map((val, idx) => (
            <div
              key={idx}
              className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-2"
            >
              <div className="grid grid-cols-3 gap-2">
                <Field label="Number">
                  <input
                    type="text"
                    value={val.number}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDraft((p) => ({
                        ...p,
                        beliefValues: p.beliefValues.map((b, i) =>
                          i === idx ? { ...b, number: next } : b
                        ),
                      }));
                    }}
                    className={ADMIN_INPUT}
                  />
                </Field>
                <div className="col-span-2">
                  <Field label="Title">
                    <input
                      type="text"
                      value={val.title}
                      onChange={(e) => {
                        const next = e.target.value;
                        setDraft((p) => ({
                          ...p,
                          beliefValues: p.beliefValues.map((b, i) =>
                            i === idx ? { ...b, title: next } : b
                          ),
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
                  value={val.description}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      beliefValues: p.beliefValues.map((b, i) =>
                        i === idx ? { ...b, description: next } : b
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

      {/* Expertise, Approach, People, Commitment, CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Expertise & Approach Headings">
          <Field label="Expertise Eyebrow">
            <input
              type="text"
              value={draft.expertiseEyebrow}
              onChange={(e) =>
                setDraft((p) => ({ ...p, expertiseEyebrow: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expertise Line 1">
              <input
                type="text"
                value={draft.expertiseHeadingLines[0]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    expertiseHeadingLines: [e.target.value, p.expertiseHeadingLines[1]],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Expertise Line 2">
              <input
                type="text"
                value={draft.expertiseHeadingLines[1]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    expertiseHeadingLines: [p.expertiseHeadingLines[0], e.target.value],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="Expertise Intro">
            <textarea
              rows={2}
              value={draft.expertiseIntro}
              onChange={(e) =>
                setDraft((p) => ({ ...p, expertiseIntro: e.target.value }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <hr className="border-[#ECEBE6]" />

          <Field label="Approach Eyebrow">
            <input
              type="text"
              value={draft.approachEyebrow}
              onChange={(e) =>
                setDraft((p) => ({ ...p, approachEyebrow: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Approach Line 1">
              <input
                type="text"
                value={draft.approachHeadingLines[0]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    approachHeadingLines: [e.target.value, p.approachHeadingLines[1]],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Approach Line 2">
              <input
                type="text"
                value={draft.approachHeadingLines[1]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    approachHeadingLines: [p.approachHeadingLines[0], e.target.value],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="Approach Intro">
            <textarea
              rows={2}
              value={draft.approachIntro}
              onChange={(e) =>
                setDraft((p) => ({ ...p, approachIntro: e.target.value }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>

        <SectionCard title="People, Commitment & CTA">
          <Field label="People Eyebrow">
            <input
              type="text"
              value={draft.peopleEyebrow}
              onChange={(e) =>
                setDraft((p) => ({ ...p, peopleEyebrow: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="People Line 1">
              <input
                type="text"
                value={draft.peopleHeadingLines[0]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    peopleHeadingLines: [e.target.value, p.peopleHeadingLines[1]],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="People Line 2">
              <input
                type="text"
                value={draft.peopleHeadingLines[1]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    peopleHeadingLines: [p.peopleHeadingLines[0], e.target.value],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="People Intro">
            <textarea
              rows={2}
              value={draft.peopleIntro}
              onChange={(e) =>
                setDraft((p) => ({ ...p, peopleIntro: e.target.value }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <ImageUrlField
            label="People Banner Image"
            value={draft.peopleImage}
            onChange={(url) => setDraft((p) => ({ ...p, peopleImage: url }))}
            onOpenPicker={() =>
              setPickerTarget(() => (url: string, alt?: string) =>
                setDraft((p) => ({
                  ...p,
                  peopleImage: url,
                  peopleImageAlt: alt || p.peopleImageAlt,
                }))
              )
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Caption Left">
              <input
                type="text"
                value={draft.peopleCaptionLeft}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, peopleCaptionLeft: e.target.value }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Caption Right">
              <input
                type="text"
                value={draft.peopleCaptionRight}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, peopleCaptionRight: e.target.value }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <hr className="border-[#ECEBE6]" />

          <Field label="Commitment Heading Line 1">
            <input
              type="text"
              value={draft.commitmentHeadingLine1}
              onChange={(e) =>
                setDraft((p) => ({ ...p, commitmentHeadingLine1: e.target.value }))
              }
              className={ADMIN_INPUT}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Commitment Line 2 Prefix">
              <input
                type="text"
                value={draft.commitmentHeadingLine2Prefix}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    commitmentHeadingLine2Prefix: e.target.value,
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Commitment Line 2 Highlight">
              <input
                type="text"
                value={draft.commitmentHeadingLine2Highlight}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    commitmentHeadingLine2Highlight: e.target.value,
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="Commitment Copy">
            <textarea
              rows={2}
              value={draft.commitmentCopy}
              onChange={(e) =>
                setDraft((p) => ({ ...p, commitmentCopy: e.target.value }))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="CTA Line 1">
              <input
                type="text"
                value={draft.ctaHeadingLines[0]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaHeadingLines: [e.target.value, p.ctaHeadingLines[1]],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="CTA Line 2">
              <input
                type="text"
                value={draft.ctaHeadingLines[1]}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    ctaHeadingLines: [p.ctaHeadingLines[0], e.target.value],
                  }))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="CTA Copy">
            <textarea
              rows={2}
              value={draft.ctaCopy}
              onChange={(e) => setDraft((p) => ({ ...p, ctaCopy: e.target.value }))}
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>
      </div>

      <MediaPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        defaultFolder="home"
        onSelect={(url, alt) => pickerTarget?.(url, alt)}
      />
    </div>
  );
}
