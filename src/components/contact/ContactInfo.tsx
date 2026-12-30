import { useRef } from 'react';
import { ArrowUpRight, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useStaggerReveal } from '../animations/gsapHooks';

function isUnverifiedPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  return !trimmed || (trimmed.startsWith('[') && trimmed.endsWith(']'));
}

export function ContactInfo() {
  const { siteConfig } = useCms();
  const stripRef = useRef<HTMLDivElement | null>(null);

  useStaggerReveal(stripRef, {
    y: 20,
    stagger: 0.08,
    duration: 0.78,
    start: 'top 90%',
  });

  const { contact, socials } = siteConfig.global;
  const configuredSocials = Object.entries(socials || {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0
  );

  return (
    <section
      data-cursor-theme="dark"
      aria-label="Direct Contact Information"
      className="bg-[#171717] text-white py-16 sm:py-20 lg:py-24 border-t border-white/[0.08]"
    >
      <div className="by-container">
        <div
          ref={stripRef}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
        >
          {/* EMAIL */}
          <div
            data-stagger-item
            className="group bg-[#0D0D0D] border border-white/[0.1] p-7 sm:p-9 flex flex-col justify-between transition-colors duration-300 hover:border-[#F8C311]/45"
          >
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.1]">
              <Mail
                aria-hidden="true"
                className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8C311] stroke-[1.65] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
              />
              <span className="eyebrow-label text-[#A8A8A8]">EMAIL</span>
            </div>

            <div className="pt-6">
              <a
                href={`mailto:${contact.email}`}
                className="text-[19px] sm:text-[21px] font-medium text-white hover:text-[#F8C311] transition-colors break-words focus-visible:outline-2 focus-visible:outline-[#F8C311]"
              >
                {contact.email}
              </a>
              <span
                aria-hidden="true"
                className="block w-10 h-[2px] bg-[#F8C311] mt-6 transition-all duration-300 ease-out group-hover:w-16"
              />
            </div>
          </div>

          {/* PHONE */}
          <div
            data-stagger-item
            className="group bg-[#0D0D0D] border border-white/[0.1] p-7 sm:p-9 flex flex-col justify-between transition-colors duration-300 hover:border-[#F8C311]/45"
          >
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.1]">
              <Phone
                aria-hidden="true"
                className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8C311] stroke-[1.65] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
              />
              <span className="eyebrow-label text-[#A8A8A8]">PHONE</span>
            </div>

            <div className="pt-6">
              {isUnverifiedPlaceholder(contact.phone) ? (
                <p className="text-[16px] leading-[1.6] text-white/80">
                  Shared upon inquiry confirmation
                </p>
              ) : (
                <a
                  href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                  className="text-[19px] sm:text-[21px] font-medium text-white hover:text-[#F8C311] transition-colors tabular-nums"
                >
                  {contact.phone}
                </a>
              )}
              <span
                aria-hidden="true"
                className="block w-10 h-[2px] bg-[#F8C311] mt-6 transition-all duration-300 ease-out group-hover:w-16"
              />
            </div>
          </div>

          {/* LOCATION */}
          <div
            data-stagger-item
            className="group bg-[#0D0D0D] border border-white/[0.1] p-7 sm:p-9 flex flex-col justify-between transition-colors duration-300 hover:border-[#F8C311]/45"
          >
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.1]">
              <MapPin
                aria-hidden="true"
                className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8C311] stroke-[1.65] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
              />
              <span className="eyebrow-label text-[#A8A8A8]">LOCATION</span>
            </div>

            <div className="pt-6">
              <p className="text-[16.5px] leading-[1.6] text-white/85">
                {isUnverifiedPlaceholder(contact.location)
                  ? 'India · Supporting Local & Online Businesses'
                  : contact.location}
              </p>
              <span
                aria-hidden="true"
                className="block w-10 h-[2px] bg-[#F8C311] mt-6 transition-all duration-300 ease-out group-hover:w-16"
              />
            </div>
          </div>

          {/* CONNECT */}
          <div
            data-stagger-item
            className="group bg-[#0D0D0D] border border-white/[0.1] p-7 sm:p-9 flex flex-col justify-between transition-colors duration-300 hover:border-[#F8C311]/45"
          >
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.1]">
              <Send
                aria-hidden="true"
                className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8C311] stroke-[1.65] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
              />
              <span className="eyebrow-label text-[#A8A8A8]">CONNECT</span>
            </div>

            <div className="pt-6">
              {configuredSocials.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {configuredSocials.map(([platform, url]) => (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[16px] font-medium capitalize text-white hover:text-[#F8C311] transition-colors whitespace-nowrap"
                    >
                      <span>{platform}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#F8C311]" />
                    </a>
                  ))}
                </div>
              ) : (
                <a
                  href={`mailto:${contact.email}`}
                  className="inline-flex items-center gap-1.5 text-[17px] font-medium text-white hover:text-[#F8C311] transition-colors"
                >
                  <span>Direct Studio Inbox</span>
                  <ArrowUpRight className="w-4 h-4 text-[#F8C311]" />
                </a>
              )}
              <span
                aria-hidden="true"
                className="block w-10 h-[2px] bg-[#F8C311] mt-6 transition-all duration-300 ease-out group-hover:w-16"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
