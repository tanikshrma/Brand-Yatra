import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_ARTICLES,
  DEFAULT_CLIENTS,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from './defaults';
import {
  buildArticleWriteFields,
  buildClientWriteFields,
  buildProjectWriteFields,
  buildServiceWriteFields,
  type SiteConfigDocKey,
} from './service';

export interface MigrationCountResult {
  created: number;
  updated: number;
  skipped: number;
}

export interface MigrationReport {
  siteConfig: MigrationCountResult;
  services: MigrationCountResult;
  projects: MigrationCountResult;
  clients: MigrationCountResult;
  articles: MigrationCountResult;
}

const SITE_CONFIG_KEYS: SiteConfigDocKey[] = [
  'global',
  'homepage',
  'about',
  'process',
  'navigation',
  'seo',
  'legal',
];

async function getExistingDocIds(collectionName: string): Promise<Set<string>> {
  try {
    const snaps = await getDocs(query(collection(db, collectionName), limit(250)));
    return new Set(snaps.docs.map((d) => d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function migrateAllDatasetsToFirestore(options: {
  overwriteExisting: boolean;
  userEmail: string;
}): Promise<MigrationReport> {
  const { overwriteExisting, userEmail } = options;

  const report: MigrationReport = {
    siteConfig: { created: 0, updated: 0, skipped: 0 },
    services: { created: 0, updated: 0, skipped: 0 },
    projects: { created: 0, updated: 0, skipped: 0 },
    clients: { created: 0, updated: 0, skipped: 0 },
    articles: { created: 0, updated: 0, skipped: 0 },
  };

  const [
    existingConfigs,
    existingServices,
    existingProjects,
    existingClients,
    existingArticles,
  ] = await Promise.all([
    getExistingDocIds('site_config'),
    getExistingDocIds('services'),
    getExistingDocIds('projects'),
    getExistingDocIds('clients'),
    getExistingDocIds('articles'),
  ]);

  let batch = writeBatch(db);
  let opCount = 0;

  const commitIfNeeded = async (force = false) => {
    if (opCount >= 350 || (force && opCount > 0)) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'migration_batch');
      }
      batch = writeBatch(db);
      opCount = 0;
    }
  };

  /* 1. Site Config (7 singleton documents) */
  for (const key of SITE_CONFIG_KEYS) {
    const exists = existingConfigs.has(key);
    if (exists && !overwriteExisting) {
      report.siteConfig.skipped += 1;
      continue;
    }
    const ref = doc(db, 'site_config', key);
    if (exists) {
      batch.update(ref, {
        payload: DEFAULT_SITE_CONFIG[key],
        updatedBy: userEmail.slice(0, 180),
        updatedAt: serverTimestamp(),
      });
      report.siteConfig.updated += 1;
    } else {
      batch.set(ref, {
        docKey: key,
        payload: DEFAULT_SITE_CONFIG[key],
        updatedBy: userEmail.slice(0, 180),
        updatedAt: serverTimestamp(),
      });
      report.siteConfig.created += 1;
    }
    opCount += 1;
    await commitIfNeeded();
  }

  /* 2. Services (8 services, slugs preserved) */
  for (const service of DEFAULT_SERVICES) {
    const exists = existingServices.has(service.slug);
    if (exists && !overwriteExisting) {
      report.services.skipped += 1;
      continue;
    }
    const ref = doc(db, 'services', service.slug);
    const fields = buildServiceWriteFields(service);
    if (exists) {
      batch.update(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      report.services.updated += 1;
    } else {
      batch.set(ref, {
        slug: service.slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      report.services.created += 1;
    }
    opCount += 1;
    await commitIfNeeded();
  }

  /* 3. Clients (IDs and verified status preserved) */
  for (const client of DEFAULT_CLIENTS) {
    const exists = existingClients.has(client.id);
    if (exists && !overwriteExisting) {
      report.clients.skipped += 1;
      continue;
    }
    const ref = doc(db, 'clients', client.id);
    const fields = buildClientWriteFields(client, exists);
    if (exists) {
      batch.update(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      report.clients.updated += 1;
    } else {
      batch.set(ref, {
        id: client.id,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      report.clients.created += 1;
    }
    opCount += 1;
    await commitIfNeeded();
  }

  /* 4. Projects (All slugs, client relationships, galleries preserved) */
  for (const project of DEFAULT_PROJECTS) {
    const exists = existingProjects.has(project.slug);
    if (exists && !overwriteExisting) {
      report.projects.skipped += 1;
      continue;
    }
    const ref = doc(db, 'projects', project.slug);
    const fields = buildProjectWriteFields(project, exists);
    if (exists) {
      batch.update(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      report.projects.updated += 1;
    } else {
      batch.set(ref, {
        slug: project.slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      report.projects.created += 1;
    }
    opCount += 1;
    await commitIfNeeded();
  }

  /* 5. Articles (Slugs and editorial sections preserved) */
  for (const article of DEFAULT_ARTICLES) {
    const exists = existingArticles.has(article.slug);
    if (exists && !overwriteExisting) {
      report.articles.skipped += 1;
      continue;
    }
    const ref = doc(db, 'articles', article.slug);
    const fields = buildArticleWriteFields(article, exists);
    if (exists) {
      batch.update(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      report.articles.updated += 1;
    } else {
      batch.set(ref, {
        slug: article.slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      report.articles.created += 1;
    }
    opCount += 1;
    await commitIfNeeded();
  }

  await commitIfNeeded(true);
  return report;
}
