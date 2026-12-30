import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudOff,
  Copy,
  Eye,
  FolderPlus,
  Globe,
  Lock,
  RefreshCw,
  Replace,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteMediaAsset,
  fetchCloudinaryStatus,
  findMediaReferences,
  listAllArticles,
  listAllClients,
  listAllProjects,
  listAllServices,
  listMediaAssets,
  replaceMediaAssetFile,
  updateMediaAssetMeta,
  updateMediaVisibility,
  uploadMediaAsset,
  validateMediaFile,
} from '../../cms/service';
import type { MediaAssetRecord } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  DEFAULT_MEDIA_FOLDERS,
  getOptimizedImageUrl,
  getResponsiveSrcSet,
  isCloudinaryUrl,
} from '../../lib/cloudinary';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  Field,
  SectionCard,
  formatBytes,
  formatDateShort,
} from './adminStyles';

interface UploadQueueItem {
  id: string;
  fileName: string;
  sizeBytes: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

type VisibilityFilter = 'all' | 'published' | 'draft';

function sanitizeFolderSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const RESPONSIVE_WIDTHS = [480, 768, 1280, 1920] as const;

export function MediaLibraryModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { firebaseUser, siteConfig, refreshPublicContent } = useCms();
  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudStatus, setCloudStatus] = useState<{
    configured: boolean;
    missingVars: string[];
  } | null>(null);

  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('all');
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>('all');

  const [uploadFolder, setUploadFolder] = useState('general');
  const [uploadVisibility, setUploadVisibility] = useState<
    'published' | 'draft'
  >('published');
  const [uploadAlt, setUploadAlt] = useState('');
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [replacingState, setReplacingState] = useState<{
    id: string;
    progress: number;
  } | null>(null);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<
    string | null
  >(null);

  const [previewAsset, setPreviewAsset] = useState<MediaAssetRecord | null>(
    null
  );
  const [editingMeta, setEditingMeta] = useState<{
    id: string;
    altText: string;
    folder: string;
  } | null>(null);

  const loadAssets = async () => {
    setLoading(true);
    try {
      const list = await listMediaAssets();
      setAssets(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to load media library.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAssets();
    fetchCloudinaryStatus().then((status) => {
      setCloudStatus({
        configured: status.configured,
        missingVars: status.missingVars,
      });
    });
  }, []);

  const allFolders = useMemo(() => {
    const set = new Set<string>([
      ...DEFAULT_MEDIA_FOLDERS,
      ...customFolders,
      ...assets.map((a) => a.folder).filter(Boolean),
    ]);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets, customFolders]);

  const counts = useMemo(() => {
    let published = 0;
    let draft = 0;
    for (const a of assets) {
      if (a.visibility === 'draft') draft += 1;
      else published += 1;
    }
    return { all: assets.length, published, draft };
  }, [assets]);

  const isUploadingAny = uploadQueue.some((item) => item.status === 'uploading');

  const handleAddFolder = () => {
    const slug = sanitizeFolderSlug(newFolderName);
    if (!slug) {
      onNotify('Enter a valid folder name (letters, numbers, hyphens).', 'error');
      return;
    }
    if (!allFolders.includes(slug)) {
      setCustomFolders((prev) => [...prev, slug]);
    }
    setUploadFolder(slug);
    setNewFolderName('');
    setShowNewFolderInput(false);
    onNotify(`Folder "${slug}" is ready for uploads.`);
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const batchItems: Array<{ queueId: string; file: File; validationErr: string | null }> =
      files.map((file, index) => ({
        queueId: `q-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        validationErr: validateMediaFile(file),
      }));

    setUploadQueue((prev) => [
      ...batchItems.map(({ queueId, file, validationErr }) => ({
        id: queueId,
        fileName: file.name,
        sizeBytes: file.size,
        progress: 0,
        status: validationErr ? ('error' as const) : ('uploading' as const),
        ...(validationErr ? { error: validationErr } : {}),
      })),
      ...prev,
    ]);

    let successCount = 0;
    let failCount = batchItems.filter((b) => b.validationErr).length;
    const validItems = batchItems.filter((b) => !b.validationErr);

    await Promise.all(
      validItems.map(async ({ queueId, file }) => {
        try {
          const derivedAlt =
            validItems.length === 1 && uploadAlt.trim()
              ? uploadAlt.trim()
              : file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');

          const created = await uploadMediaAsset({
            file,
            altText: derivedAlt,
            folder: uploadFolder,
            visibility: uploadVisibility,
            uploadedBy: firebaseUser?.email || 'admin',
            onProgress: (percent) => {
              setUploadQueue((prev) =>
                prev.map((q) =>
                  q.id === queueId ? { ...q, progress: percent } : q
                )
              );
            },
          });

          setAssets((prev) => [created, ...prev]);
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === queueId
                ? { ...q, progress: 100, status: 'done' }
                : q
            )
          );
          successCount += 1;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Upload failed.';
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === queueId
                ? { ...q, status: 'error', error: message }
                : q
            )
          );
          failCount += 1;
        }
      })
    );

    if (successCount > 0) {
      if (validItems.length === 1) setUploadAlt('');
      onNotify(
        `Uploaded ${successCount} image${successCount === 1 ? '' : 's'} to Cloudinary (${uploadVisibility === 'draft' ? 'Private Draft' : 'Published CDN'}).${failCount > 0 ? ` ${failCount} failed.` : ''}`,
        failCount > 0 ? 'error' : 'success'
      );
    } else if (failCount > 0) {
      onNotify(
        `Failed to upload ${failCount} image${failCount === 1 ? '' : 's'}. Check the upload queue for details.`,
        'error'
      );
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleReplace = async (
    asset: MediaAssetRecord,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationErr = validateMediaFile(file);
    if (validationErr) {
      onNotify(validationErr, 'error');
      return;
    }

    setReplacingState({ id: asset.id, progress: 0 });
    try {
      await replaceMediaAssetFile({
        asset,
        file,
        onProgress: (progress) => setReplacingState({ id: asset.id, progress }),
      });
      await Promise.all([loadAssets(), refreshPublicContent()]);
      onNotify(`Replaced "${asset.name}" on Cloudinary.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Asset replacement failed.',
        'error'
      );
    } finally {
      setReplacingState(null);
    }
  };

  const handleToggleVisibility = async (asset: MediaAssetRecord) => {
    const toVisibility: 'published' | 'draft' =
      asset.visibility === 'draft' ? 'published' : 'draft';
    setTogglingVisibilityId(asset.id);
    try {
      const updated = await updateMediaVisibility({ asset, toVisibility });
      setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      if (previewAsset?.id === updated.id) {
        setPreviewAsset(updated);
      }
      onNotify(
        toVisibility === 'published'
          ? `Published "${asset.name}" to Cloudinary public CDN.`
          : `Moved "${asset.name}" to private draft storage.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to change media visibility.',
        'error'
      );
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const handleSaveMeta = async () => {
    if (!editingMeta) return;
    const cleanFolder = sanitizeFolderSlug(editingMeta.folder) || 'general';
    try {
      await updateMediaAssetMeta(editingMeta.id, {
        altText: editingMeta.altText,
        folder: cleanFolder,
      });
      setEditingMeta(null);
      await loadAssets();
      onNotify('Updated asset metadata.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to update metadata.',
        'error'
      );
    }
  };

  const handleProtectedDelete = async (asset: MediaAssetRecord) => {
    try {
      const [services, projects, clients, articles] = await Promise.all([
        listAllServices(),
        listAllProjects(),
        listAllClients(),
        listAllArticles(),
      ]);

      const refs = findMediaReferences(asset.url, {
        siteConfig,
        services,
        projects,
        clients,
        articles,
      });

      await deleteMediaAsset(asset, refs);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      if (previewAsset?.id === asset.id) {
        setPreviewAsset(null);
      }
      onNotify(`Deleted "${asset.name}" from Cloudinary and Firestore.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Cannot delete media asset.',
        'error'
      );
    }
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify(`Unable to copy ${label}.`, 'error');
    }
  };

  const filtered = assets.filter((a) => {
    const matchesFolder = folderFilter === 'all' || a.folder === folderFilter;
    const matchesVisibility =
      visibilityFilter === 'all' || a.visibility === visibilityFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.altText.toLowerCase().includes(q) ||
      a.folder.toLowerCase().includes(q) ||
      (a.cloudinaryPublicId || '').toLowerCase().includes(q);
    return matchesFolder && matchesVisibility && matchesSearch;
  });

  const previewSrcSet = previewAsset
    ? getResponsiveSrcSet(previewAsset.url, [...RESPONSIVE_WIDTHS])
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Media Library ({assets.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Signed Cloudinary uploads with automatic WebP/AVIF optimization, responsive transforms, draft privacy, and reference protection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAssets()}
          className={ADMIN_BTN_SECONDARY}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {cloudStatus && !cloudStatus.configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <CloudOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-900">
            <p className="font-semibold text-sm">
              Cloudinary server credentials are not configured yet
            </p>
            <p>
              Add the following server-only environment variables in AI Studio Secrets, your local{' '}
              <code className="px-1 py-0.5 rounded bg-amber-100 font-mono">.env</code>, and Vercel project settings (never prefix with{' '}
              <code className="px-1 py-0.5 rounded bg-amber-100 font-mono">VITE_</code>):
            </p>
            <p className="font-mono text-[11px] text-amber-950">
              {cloudStatus.missingVars.join(', ')}
            </p>
          </div>
        </div>
      )}

      <SectionCard title="Upload Images to Cloudinary">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <Field label="Alt Text (applied to single upload)">
                <input
                  type="text"
                  value={uploadAlt}
                  onChange={(e) => setUploadAlt(e.target.value)}
                  placeholder="Descriptive alt text for SEO & accessibility"
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>
            <div className="md:col-span-4">
              <Field label="Target Folder">
                <div className="flex items-center gap-2">
                  <select
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value)}
                    className={ADMIN_SELECT}
                  >
                    {allFolders.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowNewFolderInput((prev) => !prev)}
                    className={ADMIN_BTN_SECONDARY}
                    title="Create new folder"
                  >
                    <FolderPlus className="w-4 h-4" />
                  </button>
                </div>
              </Field>
            </div>
            <div className="md:col-span-3">
              <Field label="Visibility">
                <select
                  value={uploadVisibility}
                  onChange={(e) =>
                    setUploadVisibility(
                      e.target.value === 'draft' ? 'draft' : 'published'
                    )
                  }
                  className={ADMIN_SELECT}
                >
                  <option value="published">Published (Public CDN)</option>
                  <option value="draft">Draft (Private Signed)</option>
                </select>
              </Field>
            </div>
          </div>

          {showNewFolderInput && (
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-[#F8F8F6] border border-[#E6E5E0]">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFolder();
                  }
                }}
                placeholder="New folder slug (e.g. campaigns, brand-kit)"
                className={`${ADMIN_INPUT} max-w-xs`}
              />
              <button
                type="button"
                onClick={handleAddFolder}
                className={ADMIN_BTN_PRIMARY}
              >
                Add Folder
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewFolderInput(false);
                  setNewFolderName('');
                }}
                className={ADMIN_BTN_SECONDARY}
              >
                Cancel
              </button>
            </div>
          )}

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-[#F8C311] bg-[#FFFBEB]'
                : 'border-[#D7D5CD] bg-[#FCFCFA] hover:border-[#111111]'
            }`}
          >
            <Upload className="w-6 h-6 text-[#111111] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#111111]">
              Drag and drop one or multiple images here
            </p>
            <p className="text-xs text-[#6B6A64] mt-1 mb-4">
              WebP, JPEG, PNG, AVIF, GIF, or SVG · Max 10 MB per file · Destination:{' '}
              <span className="font-mono text-[#111111]">
                brand-yatra/{uploadVisibility}/{uploadFolder}
              </span>
            </p>
            <label
              className={`${ADMIN_BTN_PRIMARY} cursor-pointer ${isUploadingAny ? 'opacity-70' : ''}`}
            >
              <Upload className="w-4 h-4" />
              {isUploadingAny ? 'Uploading...' : 'Select Images'}
              <input
                type="file"
                multiple
                accept="image/webp,image/jpeg,image/png,image/svg+xml,image/avif,image/gif"
                onChange={handleFileInput}
                className="hidden"
              />
            </label>
          </div>

          {uploadQueue.length > 0 && (
            <div className="space-y-2 border-t border-[#ECEBE6] pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                  Upload Queue ({uploadQueue.length})
                </p>
                {!isUploadingAny && (
                  <button
                    type="button"
                    onClick={() => setUploadQueue([])}
                    className="text-xs text-[#6B6A64] hover:text-[#111111] cursor-pointer"
                  >
                    Clear completed
                  </button>
                )}
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {uploadQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E6E5E0] bg-white px-3.5 py-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-[#111111] truncate">
                        {item.fileName}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 text-[#6B6A64]">
                        <span>{formatBytes(item.sizeBytes)}</span>
                        {item.status === 'uploading' && (
                          <span className="font-semibold text-[#111111]">
                            {item.progress}%
                          </span>
                        )}
                        {item.status === 'done' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                        {item.status === 'error' && (
                          <AlertCircle className="w-4 h-4 text-red-600" />
                        )}
                      </span>
                    </div>
                    {item.status === 'error' ? (
                      <p className="text-[11px] text-red-700">{item.error}</p>
                    ) : (
                      <div className="h-1.5 w-full rounded-full bg-[#ECEBE6] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            item.status === 'done'
                              ? 'bg-emerald-500'
                              : 'bg-[#F8C311]'
                          }`}
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'published', 'draft'] as const).map((tab) => {
            const active = visibilityFilter === tab;
            const label =
              tab === 'all'
                ? `All (${counts.all})`
                : tab === 'published'
                  ? `Published (${counts.published})`
                  : `Draft / Private (${counts.draft})`;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setVisibilityFilter(tab)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-[#E6E5E0] text-[#4D4C47] hover:border-[#111111]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 justify-end min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, alt text, folder, or public ID..."
              className={`${ADMIN_INPUT} pl-9`}
            />
          </div>
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className={`${ADMIN_SELECT} w-auto`}
          >
            <option value="all">All Folders</option>
            {allFolders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className={`${ADMIN_CARD} p-12 text-center text-xs text-[#6B6A64]`}>
          Loading Cloudinary media library...
        </div>
      ) : filtered.length === 0 ? (
        <div className={`${ADMIN_CARD} p-12 text-center space-y-2`}>
          <AlertCircle className="w-6 h-6 text-[#8E8D87] mx-auto" />
          <p className="text-sm font-medium text-[#111111]">
            {assets.length === 0
              ? 'No uploaded assets yet'
              : 'No matching assets found'}
          </p>
          <p className="text-xs text-[#6B6A64]">
            {assets.length === 0
              ? 'Drag and drop images above to store them on Cloudinary and attach them across pages, services, projects, clients, or articles.'
              : 'Try adjusting your search query, folder filter, or visibility tab.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((asset) => {
            const isEditingThis = editingMeta?.id === asset.id;
            const isReplacingThis = replacingState?.id === asset.id;
            const isDraft = asset.visibility === 'draft';
            const thumbUrl = isDraft
              ? asset.url
              : getOptimizedImageUrl(asset.url, { width: 640, crop: 'limit' });
            const isToggling = togglingVisibilityId === asset.id;

            return (
              <div
                key={asset.id}
                className={`${ADMIN_CARD} overflow-hidden flex flex-col`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewAsset(asset)}
                  className="aspect-[16/10] bg-[#F3F2EE] border-b border-[#ECEBE6] overflow-hidden relative group cursor-pointer text-left"
                >
                  <img
                    src={thumbUrl}
                    alt={asset.altText || asset.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase shadow-sm ${
                      isDraft
                        ? 'bg-[#111111]/90 text-[#F8C311]'
                        : 'bg-white/95 text-emerald-700'
                    }`}
                  >
                    {isDraft ? (
                      <Lock className="w-3 h-3" />
                    ) : (
                      <Globe className="w-3 h-3" />
                    )}
                    {isDraft ? 'Draft' : 'Published'}
                  </span>
                  <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-[#111111] text-xs font-medium shadow">
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </span>
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  {isEditingThis ? (
                    <div className="space-y-2.5">
                      <Field label="Alt Text">
                        <input
                          type="text"
                          value={editingMeta.altText}
                          onChange={(e) =>
                            setEditingMeta((p) =>
                              p ? { ...p, altText: e.target.value } : p
                            )
                          }
                          className={ADMIN_INPUT}
                        />
                      </Field>
                      <Field label="Folder">
                        <select
                          value={editingMeta.folder}
                          onChange={(e) =>
                            setEditingMeta((p) =>
                              p ? { ...p, folder: e.target.value } : p
                            )
                          }
                          className={ADMIN_SELECT}
                        >
                          {allFolders.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSaveMeta}
                          className={ADMIN_BTN_PRIMARY}
                        >
                          <Save className="w-3.5 h-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMeta(null)}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-[#111111] truncate">
                          {asset.name}
                        </p>
                        <p className="text-xs text-[#6B6A64] line-clamp-2">
                          {asset.altText || 'No alt text'}
                        </p>
                        <p className="text-[11px] text-[#8E8D87]">
                          {asset.folder} · {formatBytes(asset.sizeBytes)}
                          {asset.width && asset.height
                            ? ` · ${asset.width}×${asset.height}`
                            : ''}
                          {asset.format ? ` · ${asset.format.toUpperCase()}` : ''} ·{' '}
                          {formatDateShort(asset.createdAtMs)}
                        </p>
                      </div>

                      {isReplacingThis && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-[#4D4C47]">
                            <span>Replacing on Cloudinary...</span>
                            <span className="font-semibold">
                              {replacingState.progress}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#ECEBE6] overflow-hidden">
                            <div
                              className="h-full bg-[#F8C311] transition-all"
                              style={{ width: `${replacingState.progress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#ECEBE6]">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(asset.url, 'image URL')
                          }
                          className={ADMIN_BTN_SECONDARY}
                          title="Copy Cloudinary URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewAsset(asset)}
                          className={ADMIN_BTN_SECONDARY}
                          title="Inspect & copy responsive URLs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => void handleToggleVisibility(asset)}
                          className={ADMIN_BTN_SECONDARY}
                          title={
                            isDraft
                              ? 'Publish to public CDN'
                              : 'Move to private draft'
                          }
                        >
                          {isDraft ? (
                            <Globe className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          {isToggling
                            ? '...'
                            : isDraft
                              ? 'Publish'
                              : 'Draft'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingMeta({
                              id: asset.id,
                              altText: asset.altText,
                              folder: asset.folder,
                            })
                          }
                          className={ADMIN_BTN_SECONDARY}
                        >
                          Edit Alt
                        </button>
                        <label
                          className={`${ADMIN_BTN_SECONDARY} ${isReplacingThis ? 'opacity-60 pointer-events-none' : ''}`}
                          title="Replace underlying file on Cloudinary"
                        >
                          <Replace className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/webp,image/jpeg,image/png,image/svg+xml,image/avif,image/gif"
                            onChange={(e) => void handleReplace(asset, e)}
                            disabled={isReplacingThis}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleProtectedDelete(asset)}
                          className={ADMIN_BTN_DANGER}
                          title="Delete asset (protected if referenced)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewAsset && (
        <div
          className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          data-lenis-prevent
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="bg-white border border-[#E6E5E0] rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E6E5E0] bg-[#FCFCFA] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-[#111111] truncate">
                    {previewAsset.name}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      previewAsset.visibility === 'draft'
                        ? 'bg-[#111111] text-[#F8C311]'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {previewAsset.visibility === 'draft' ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : (
                      <Globe className="w-2.5 h-2.5" />
                    )}
                    {previewAsset.visibility === 'draft' ? 'Draft' : 'Published'}
                  </span>
                </div>
                <p className="text-xs text-[#6B6A64] truncate mt-0.5 font-mono">
                  {previewAsset.cloudinaryPublicId || previewAsset.storagePath}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="p-2 rounded-md text-[#6B6A64] hover:text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="rounded-lg border border-[#E6E5E0] bg-[#F3F2EE] overflow-hidden flex items-center justify-center max-h-[420px]">
                <img
                  src={previewAsset.url}
                  alt={previewAsset.altText || previewAsset.name}
                  className="max-h-[420px] w-auto object-contain"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-[#ECEBE6] bg-[#FCFCFA] p-3">
                  <p className="text-[#8E8D87] uppercase tracking-wider text-[10px] font-semibold">
                    Dimensions
                  </p>
                  <p className="text-[#111111] font-medium mt-1">
                    {previewAsset.width && previewAsset.height
                      ? `${previewAsset.width} × ${previewAsset.height} px`
                      : 'Vector / Auto'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#ECEBE6] bg-[#FCFCFA] p-3">
                  <p className="text-[#8E8D87] uppercase tracking-wider text-[10px] font-semibold">
                    Format / Size
                  </p>
                  <p className="text-[#111111] font-medium mt-1">
                    {(previewAsset.format || previewAsset.contentType.split('/')[1] || 'img').toUpperCase()}{' '}
                    · {formatBytes(previewAsset.sizeBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#ECEBE6] bg-[#FCFCFA] p-3">
                  <p className="text-[#8E8D87] uppercase tracking-wider text-[10px] font-semibold">
                    Folder
                  </p>
                  <p className="text-[#111111] font-medium mt-1">
                    {previewAsset.folder}
                  </p>
                </div>
                <div className="rounded-lg border border-[#ECEBE6] bg-[#FCFCFA] p-3">
                  <p className="text-[#8E8D87] uppercase tracking-wider text-[10px] font-semibold">
                    Uploaded
                  </p>
                  <p className="text-[#111111] font-medium mt-1 truncate">
                    {formatDateShort(previewAsset.createdAtMs)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                    Primary Delivery URL
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        previewAsset.url,
                        previewAsset.visibility === 'draft'
                          ? 'signed draft URL'
                          : 'optimized CDN URL'
                      )
                    }
                    className={ADMIN_BTN_PRIMARY}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {previewAsset.visibility === 'draft'
                      ? 'Copy Signed Draft URL'
                      : 'Copy Optimized URL'}
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  value={previewAsset.url}
                  className={`${ADMIN_INPUT} font-mono text-xs bg-[#F8F8F6]`}
                />
              </div>

              {previewAsset.visibility === 'published' &&
                isCloudinaryUrl(previewAsset.url) &&
                previewSrcSet && (
                  <div className="space-y-3 border-t border-[#ECEBE6] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                          Responsive Transforms (WebP/AVIF Auto)
                        </p>
                        <p className="text-[11px] text-[#6B6A64]">
                          Cloudinary serves optimal format and compression per browser automatically.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(previewSrcSet, 'responsive srcSet')
                        }
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Copy srcSet
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {RESPONSIVE_WIDTHS.map((w) => {
                        const url = getOptimizedImageUrl(previewAsset.url, {
                          width: w,
                          crop: 'limit',
                        });
                        return (
                          <button
                            key={w}
                            type="button"
                            onClick={() =>
                              void handleCopyText(url, `${w}w URL`)
                            }
                            className="flex items-center justify-between px-3 py-2 rounded-md border border-[#E6E5E0] bg-white hover:border-[#111111] text-xs font-medium text-[#111111] cursor-pointer"
                          >
                            <span>{w}w</span>
                            <Copy className="w-3 h-3 text-[#6B6A64]" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#E6E5E0] bg-[#FCFCFA] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={togglingVisibilityId === previewAsset.id}
                onClick={() => void handleToggleVisibility(previewAsset)}
                className={ADMIN_BTN_SECONDARY}
              >
                {previewAsset.visibility === 'draft' ? (
                  <>
                    <Globe className="w-3.5 h-3.5" /> Publish to CDN
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Move to Private Draft
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className={ADMIN_BTN_SECONDARY}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
