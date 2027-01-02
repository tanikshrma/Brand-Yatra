import { useMemo } from 'react';
import { AppRoute, ServicePageData, getServiceHref } from '../data/services';
import { useCms } from '../context/CmsContext';
import { ServiceHero } from '../components/services/ServiceHero';
import { ServiceOverview } from '../components/services/ServiceOverview';
import { ServiceCapabilities } from '../components/services/ServiceCapabilities';
import { ServiceApproach } from '../components/services/ServiceApproach';
import { ServiceBenefits } from '../components/services/ServiceBenefits';
import { ServiceFAQ } from '../components/services/ServiceFAQ';
import { ServiceCTA } from '../components/services/ServiceCTA';

interface DynamicServicePageProps {
  service: ServicePageData;
  onNavigate: (path: AppRoute, hash?: string) => void;
  onStartProject: (serviceTitle?: string) => void;
}

export function DynamicServicePage({
  service,
  onNavigate,
  onStartProject,
}: DynamicServicePageProps) {
  const { siteConfig } = useCms();

  const structuredDataJson = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const canonicalUrl = `${origin}${getServiceHref(service.slug)}`;

    const serviceSchema = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `${service.title} Services — ${siteConfig.global.brandName}`,
      serviceType: service.title,
      description: service.seoDescription,
      url: canonicalUrl,
      provider: {
        '@type': 'Organization',
        name: siteConfig.global.brandName,
        email: siteConfig.global.contact.email,
      },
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
          name: service.title,
          item: canonicalUrl,
        },
      ],
    };

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: service.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    };

    return JSON.stringify([serviceSchema, breadcrumbSchema, faqSchema])
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }, [service, siteConfig.global]);

  return (
    <div className="bg-[#0D0D0D] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredDataJson }}
      />

      <ServiceHero service={service} onStartProject={onStartProject} />
      <ServiceOverview service={service} />
      <ServiceCapabilities service={service} />
      <ServiceApproach service={service} />
      <ServiceBenefits service={service} />
      <ServiceFAQ service={service} />
      <ServiceCTA
        service={service}
        onStartProject={onStartProject}
        onNavigate={onNavigate}
      />
    </div>
  );
}
