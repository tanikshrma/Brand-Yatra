import { useMemo } from 'react';
import { AppRoute } from '../data/services';
import { CONTACT_FAQS } from '../data/contact';
import { useCms } from '../context/CmsContext';
import { ContactHero } from '../components/contact/ContactHero';
import { ContactForm } from '../components/contact/ContactForm';
import { ContactInfo } from '../components/contact/ContactInfo';
import { ContactFAQ } from '../components/contact/ContactFAQ';

interface ContactPageProps {
  initialService?: string;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function ContactPage({ initialService, onNavigate }: ContactPageProps) {
  const { siteConfig } = useCms();

  const structuredDataJson = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const canonicalUrl = `${origin}/contact`;

    const contactPageSchema = {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: `Contact ${siteConfig.global.brandName} — Start a Project`,
      url: canonicalUrl,
      description:
        `Start a branding, web development or digital marketing project with ${siteConfig.global.brandName}.`,
      mainEntity: {
        '@type': 'Organization',
        name: siteConfig.global.brandName,
        email: siteConfig.global.contact.email,
      },
    };

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: CONTACT_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    };

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Contact',
          item: canonicalUrl,
        },
      ],
    };

    return JSON.stringify([contactPageSchema, faqSchema, breadcrumbSchema])
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }, [siteConfig.global]);

  return (
    <div className="bg-[#0D0D0D] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredDataJson }}
      />

      <ContactHero />
      <ContactForm initialService={initialService} onNavigate={onNavigate} />
      <ContactInfo />
      <ContactFAQ />
    </div>
  );
}
