import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  FileText,
  Film,
  Folder,
  Image as ImageIcon,
  LayoutGrid,
  List,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { registerMediaAsset, type CmsActor } from '../../cms/repository';
import {
  loadUnifiedMediaLibrary,
  type MediaSourceKind,
  type UnifiedMediaItem,
} from '../../cms/mediaLibrary';
import {
  deleteMediaAssetServer,
  fetchMediaServiceStatus,
  uploadMediaWithSignature,
} from '../../lib/cloudinary';
import { auth, db } from '../../lib/firebase';
import {
  AdminButton,
  AdminCardSkeleton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  DataTableShell,
  Field,
  PageHeader,
  SearchInput,
  SelectInput,
  SideDrawer,
  StatusLabel,
  TextInput,
  extractErrorMessage,
  formatAdminDate,
  useAdminTheme,
  useToast,
} from './ui';

const MEDIA_FOLDERS = [
  'brand-yatra/media',
  'brand-yatra/home',
  'brand-yatra/about',
  'brand-yatra/services',
  'brand-yatra/projects',
  'brand-yatra/articles',
  'brand-yatra/clients',
  'brand-yatra/testimonials',
  'brand-yatra/seo',
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [assets, setAssets] = useState<UnifiedMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [missingVars, setMissingVars] = useState<string[]>([]);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const [folder, setFolder] = useState('brand-yatra/media');
  const [visibilityUpload, setVisibilityUpload] = useState<'published' | 'draft'>('published');
  const [uploading, setUploading] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [query, setQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'raw'>('all');
  const [visFilter, setVisFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | MediaSourceKind>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [previewItem, setPreviewItem] = useState<UnifiedMediaItem | null>(null);
  const [altDraft, setAltDraft] = useState('');
  const [savingAlt, setSavingAlt] = useState(false);
  const [togglingVis, setTogglingVis] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedMediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setWarnings([]);
    try {
      const [status, library] = await Promise.all([
        fetchMediaServiceStatus(),
        loadUnifiedMediaLibrary({ auth, onlyUsed: true }),
      ]);
      setConfigured(status.configured);
      setMissingVars(status.missingVars);
      setAssets(library.items);
      setWarnings(library.warnings);
      setFailedThumbIds({});
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load media assets.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (configured === false) {
      pushToast('Cloudinary credentials are not configured on the server.', 'error');
      return;
    }
    setUploading(true);
    let succeeded = 0;
    try {
      for (let idx = 0; idx < files.length; idx += 1) {
        const file = files[idx];
        setUploadStatusText(`Uploading ${idx + 1} of ${files.length}: ${file.name}`);
        const uploaded = await uploadMediaWithSignature({
          auth,
          file,
          folder,
          visibility: visibilityUpload,
        });
        const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await registerMediaAsset(actor, {
          id,
          name: file.name.slice(0, 160),
          url: uploaded.secureUrl,
          storagePath: uploaded.publicId,
          cloudinaryPublicId: uploaded.publicId,
          cloudinaryType: uploaded.uploadType,
          resourceType: uploaded.resourceType,
          visibility: visibilityUpload,
          altText: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 400),
          contentType: uploaded.contentType,
          sizeBytes: uploaded.bytes,
          width: uploaded.width,
          height: uploaded.height,
          format: uploaded.format,
          folder: uploaded.folder,
          uploadedBy: actor.email,
        });
        succeeded += 1;
      }
      pushToast(
        `Uploaded ${succeeded} file(s) to Cloudinary. Assign and publish them in website content to display here.`,
        'success'
      );
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Media upload failed.'), 'error');
    } finally {
      setUploading(false);
      setUploadStatusText('');
    }
  };

  const handleUploadInput = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await uploadFiles(files);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    await uploadFiles(files);
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      pushToast('Media URL copied to clipboard.', 'success');
    } catch {
      pushToast('Unable to copy URL in this browser context.', 'error');
    }
  };

  const handleSaveAlt = async () => {
    if (!previewItem || !previewItem.isRegistryBacked) return;
    setSavingAlt(true);
    try {
      await updateDoc(doc(db, 'media', previewItem.id), {
        altText: altDraft.trim().slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      setPreviewItem({ ...previewItem, altText: altDraft.trim().slice(0, 400) });
      setAssets((prev) =>
        prev.map((a) => (a.id === previewItem.id ? { ...a, altText: altDraft.trim().slice(0, 400) } : a))
      );
      pushToast('Alt text updated.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not update alt text.'), 'error');
    } finally {
      setSavingAlt(false);
    }
  };

  const handleToggleVisibility = async (item: UnifiedMediaItem) => {
    if (!item.isRegistryBacked || !item.cloudinaryPublicId) {
      pushToast('Only registered Cloudinary uploads support visibility toggling.', 'error');
      return;
    }
    const nextVis = item.visibility === 'draft' ? 'published' : 'draft';
    setTogglingVis(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const res = await fetch('/api/media/visibility', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          publicId: item.cloudinaryPublicId,
          resourceType: item.resourceType || 'image',
          fromType: item.cloudinaryType || (item.visibility === 'draft' ? 'authenticated' : 'upload'),
          visibility: nextVis,
          mediaId: item.id,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        cloudinaryType?: 'upload' | 'private' | 'authenticated';
        message?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || `Visibility update failed (HTTP ${res.status}).`);
      }
      pushToast(`Asset visibility changed to ${nextVis}.`, 'success');
      await load();
      setPreviewItem((prev) =>
        prev && prev.id === item.id
          ? {
              ...prev,
              visibility: nextVis,
              cloudinaryType: data.cloudinaryType || prev.cloudinaryType,
              url: data.url || prev.url,
            }
          : prev
      );
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not change visibility.'), 'error');
    } finally {
      setTogglingVis(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || !isSuperAdmin || !deleteTarget.isRegistryBacked) return;
    setDeleting(true);
    try {
      if (!deleteTarget.cloudinaryPublicId) {
        throw new Error('Asset is missing Cloudinary publicId.');
      }
      await deleteMediaAssetServer({
        auth,
        publicId: deleteTarget.cloudinaryPublicId,
        resourceType:
          deleteTarget.resourceType === 'video' || deleteTarget.resourceType === 'raw'
            ? deleteTarget.resourceType
            : 'image',
        uploadType: deleteTarget.cloudinaryType || 'upload',
        mediaId: deleteTarget.id,
      });
      pushToast(`Deleted "${deleteTarget.name}" permanently.`, 'success');
      setDeleteTarget(null);
      setPreviewItem(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const availableFolders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of assets) {
      const f = item.folder || 'uncategorized';
      counts.set(f, (counts.get(f) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [assets]);

  const filtered = useMemo(() => {
    return assets.filter((item) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.altText.toLowerCase().includes(q) &&
        !item.folder.toLowerCase().includes(q) &&
        !item.url.toLowerCase().includes(q) &&
        !item.sourceLabel.toLowerCase().includes(q) &&
        !item.usedIn.some((u) => u.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (folderFilter !== 'all' && (item.folder || 'uncategorized') !== folderFilter) return false;
      if (typeFilter !== 'all' && (item.resourceType || 'image') !== typeFilter) return false;
      if (visFilter !== 'all' && (item.visibility || 'published') !== visFilter) return false;
      if (sourceFilter !== 'all') {
        if (sourceFilter === 'cloudinary') {
          const isCld =
            item.sources.includes('cloudinary') ||
            /^https?:\/\/res\.cloudinary\.com\//i.test(item.url);
          if (!isCld) return false;
        } else if (!item.sources.includes(sourceFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [assets, query, folderFilter, typeFilter, visFilter, sourceFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Showing only images currently used across published website pages, projects, clients, services, articles, and testimonials."
        actions={
          <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </AdminButton>
        }
      />

      {configured === false && (
        <AdminErrorState
          message={`Cloudinary server credentials missing: ${missingVars.join(', ')}. Existing website and CMS images remain visible below; configure credentials before uploading.`}
        />
      )}

      {error && <AdminErrorState message={error} onRetry={load} />}

      {warnings.length > 0 && (
        <div className={`px-4 py-2.5 rounded-[4px] text-[12.5px] ${t.surfaceAlt} border ${t.border} ${t.textMuted}`}>
          Some media sources could not be loaded completely: {warnings.join(' · ')}
        </div>
      )}

      {/* Drag-and-Drop Upload Panel */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (configured !== false) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`p-5 rounded-[4px] border transition-colors flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${
          isDragging
            ? 'border-[#F8C311] bg-[#F8C311]/10'
            : `${t.border} ${t.isDark ? 'bg-[#141414]' : 'bg-[#FFFFFF]'}`
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
          <Field label="Target Cloudinary Folder">
            <SelectInput value={folder} onChange={(e) => setFolder(e.target.value)}>
              {MEDIA_FOLDERS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Default Visibility">
            <SelectInput
              value={visibilityUpload}
              onChange={(e) => setVisibilityUpload(e.target.value as 'published' | 'draft')}
            >
              <option value="published">Published (public URL)</option>
              <option value="draft">Draft (authenticated)</option>
            </SelectInput>
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className={`text-[12px] ${t.textSubtle}`}>
            {uploadStatusText || (isDragging ? 'Drop files to upload' : 'Drag files here or browse')}
          </span>
          <label
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[4px] text-[13px] font-semibold bg-[#F8C311] text-[#141414] hover:bg-[#E7B50E] transition-colors whitespace-nowrap ${
              uploading || configured === false ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading…' : 'Upload Media'}
            <input
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,application/pdf"
              className="sr-only"
              onChange={handleUploadInput}
              disabled={uploading || configured === false}
            />
          </label>
        </div>
      </div>

      {/* Filters + Explorer Controls */}
      <div className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search file name, URL, source, folder, or usage…"
          className="flex-1 max-w-md"
        />
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | MediaSourceKind)}
            className="w-auto"
          >
            <option value="all">All Sources</option>
            <option value="media_registry">Media Registry</option>
            <option value="cloudinary">Cloudinary</option>
            <option value="firestore_cms">CMS Records</option>
            <option value="public_assets">Public Assets</option>
          </SelectInput>
          <SelectInput
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'image' | 'video' | 'raw')}
            className="w-auto"
          >
            <option value="all">All Types</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="raw">Documents (PDF)</option>
          </SelectInput>
          <SelectInput
            value={visFilter}
            onChange={(e) => setVisFilter(e.target.value as 'all' | 'published' | 'draft')}
            className="w-auto"
          >
            <option value="all">All Visibility</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </SelectInput>
          <div
            className={`inline-flex items-center p-1 rounded-[4px] border ${t.border} ${
              t.isDark ? 'bg-[#101010]' : 'bg-[#EFEFEB]'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'list'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-5 items-start">
        {/* Folder Explorer Rail */}
        <aside className={`p-3 space-y-1 ${t.surface}`}>
          <p className={`px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${t.textSubtle}`}>
            Folders
          </p>
          <button
            type="button"
            onClick={() => setFolderFilter('all')}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] text-[12.5px] cursor-pointer transition-colors ${
              folderFilter === 'all'
                ? t.isDark
                  ? 'bg-[#232323] text-white font-medium'
                  : 'bg-[#F2F2EE] text-[#171717] font-medium'
                : `${t.textMuted} ${t.hoverBg}`
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Folder className="w-3.5 h-3.5 shrink-0" />
              All Assets
            </span>
            <span className={`text-[11px] tabular-nums ${t.textSubtle}`}>{assets.length}</span>
          </button>
          {availableFolders.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => setFolderFilter(name)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] text-[12.5px] cursor-pointer transition-colors ${
                folderFilter === name
                  ? t.isDark
                    ? 'bg-[#232323] text-white font-medium'
                    : 'bg-[#F2F2EE] text-[#171717] font-medium'
                  : `${t.textMuted} ${t.hoverBg}`
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{name.replace(/^brand-yatra\//, '')}</span>
              </span>
              <span className={`text-[11px] tabular-nums ${t.textSubtle}`}>{count}</span>
            </button>
          ))}
        </aside>

        {/* Assets View */}
        <div className="min-w-0">
          {loading ? (
            viewMode === 'grid' ? <AdminCardSkeleton cards={6} /> : <AdminLoadingRows rows={6} />
          ) : filtered.length === 0 ? (
            <AdminEmptyState
              title="No media assets found"
              description="Try clearing your search, folder, or filters, or upload new images and videos above."
            />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((item) => (
                <div key={item.id} className={`flex flex-col overflow-hidden ${t.surface}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewItem(item);
                      setAltDraft(item.altText || '');
                    }}
                    className={`aspect-4/3 overflow-hidden relative flex items-center justify-center ${t.surfaceAlt} group cursor-pointer`}
                  >
                    {item.resourceType === 'video' ? (
                      <video src={item.url} className="w-full h-full object-cover" muted preload="metadata" />
                    ) : item.contentType?.startsWith('image/') && !failedThumbIds[item.id] ? (
                      <img
                        src={item.url}
                        alt={item.altText || item.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedThumbIds((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : item.contentType?.startsWith('image/') ? (
                      <ImageIcon className={`w-9 h-9 ${t.textSubtle}`} />
                    ) : (
                      <FileText className={`w-9 h-9 ${t.textSubtle}`} />
                    )}
                  </button>
                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div className="min-w-0">
                      <p className={`text-[13px] font-medium truncate ${t.text}`} title={item.name}>
                        {item.name}
                      </p>
                      <p className={`text-[11.5px] truncate tabular-nums ${t.textSubtle}`}>
                        {item.sourceLabel} · {formatBytes(item.sizeBytes)}
                        {item.createdAtMs ? ` · ${formatAdminDate(item.createdAtMs)}` : ''}
                      </p>
                      <p className={`mt-1 text-[11px] font-mono truncate ${t.textSubtle}`} title={item.url}>
                        {item.url}
                      </p>
                    </div>
                    <div className={`mt-auto pt-2.5 flex items-center justify-between gap-2 border-t ${t.border}`}>
                      <StatusLabel status={item.visibility || 'published'} />
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(item.url)}
                          className={`p-1.5 rounded-[4px] ${t.textMuted} hover:text-[#F8C311] transition-colors cursor-pointer`}
                          title="Copy URL"
                          aria-label="Copy URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {isSuperAdmin && item.isRegistryBacked && item.cloudinaryPublicId && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className={`p-1.5 rounded-[4px] ${t.textSubtle} hover:text-[#DC2626] transition-colors cursor-pointer`}
                            title="Delete permanently"
                            aria-label="Delete permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <DataTableShell>
              <table className="w-full text-left text-[13px]">
                <thead className={t.tableHeaderBg}>
                  <tr className={`border-b ${t.border} text-[12px] ${t.textSubtle}`}>
                    <th className="py-2.5 px-4 font-medium">Asset</th>
                    <th className="py-2.5 px-4 font-medium">Source</th>
                    <th className="py-2.5 px-4 font-medium">Size</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${t.divider}`}>
                  {filtered.map((item) => (
                    <tr key={item.id} className={`transition-colors ${t.hoverBg}`}>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewItem(item);
                            setAltDraft(item.altText || '');
                          }}
                          className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                        >
                          <div
                            className={`w-11 h-8 rounded-[4px] overflow-hidden shrink-0 border ${t.border} ${t.surfaceAlt} flex items-center justify-center`}
                          >
                            {item.contentType?.startsWith('image/') && !failedThumbIds[item.id] ? (
                              <img
                                src={item.url}
                                alt={item.altText || item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className={`w-3.5 h-3.5 ${t.textSubtle}`} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className={`font-medium truncate max-w-[260px] ${t.text}`}>
                              {item.name}
                            </p>
                            <p className={`text-[11px] font-mono truncate max-w-[260px] ${t.textSubtle}`}>
                              {item.folder}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className={`py-2.5 px-4 text-[12.5px] ${t.textMuted}`}>
                        {item.sourceLabel}
                      </td>
                      <td className={`py-2.5 px-4 text-[12px] tabular-nums ${t.textSubtle}`}>
                        {formatBytes(item.sizeBytes)}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusLabel status={item.visibility || 'published'} />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <AdminButton
                            size="sm"
                            variant="secondary"
                            onClick={() => handleCopyUrl(item.url)}
                          >
                            Copy URL
                          </AdminButton>
                          {isSuperAdmin && item.isRegistryBacked && item.cloudinaryPublicId && (
                            <AdminButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                            </AdminButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          )}
        </div>
      </div>

      {/* Metadata Side Drawer */}
      <SideDrawer
        open={Boolean(previewItem)}
        title={previewItem?.name || 'Media Details'}
        subtitle={
          previewItem
            ? `${previewItem.sourceLabel} · ${previewItem.folder} · ${formatBytes(previewItem.sizeBytes)}`
            : undefined
        }
        onClose={() => setPreviewItem(null)}
        size="md"
        footer={
          previewItem && (
            <>
              <AdminButton variant="secondary" onClick={() => handleCopyUrl(previewItem.url)}>
                <Copy className="w-3.5 h-3.5" />
                Copy URL
              </AdminButton>
              {previewItem.isRegistryBacked && previewItem.cloudinaryPublicId && (
                <AdminButton
                  variant="secondary"
                  onClick={() => handleToggleVisibility(previewItem)}
                  disabled={togglingVis}
                >
                  {previewItem.visibility === 'draft' ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Make Public
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Set Draft
                    </>
                  )}
                </AdminButton>
              )}
              {isSuperAdmin && previewItem.isRegistryBacked && previewItem.cloudinaryPublicId && (
                <AdminButton variant="danger" onClick={() => setDeleteTarget(previewItem)}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </AdminButton>
              )}
            </>
          )
        }
      >
        {previewItem && (
          <div className="space-y-5">
            <div className={`rounded-[4px] border ${t.border} overflow-hidden flex items-center justify-center max-h-[320px] ${t.surfaceAlt}`}>
              {previewItem.resourceType === 'video' ? (
                <video src={previewItem.url} controls className="max-h-[320px] w-full" />
              ) : previewItem.contentType?.startsWith('image/') && !failedThumbIds[previewItem.id] ? (
                <img
                  src={previewItem.url}
                  alt={previewItem.altText || previewItem.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[320px] object-contain"
                />
              ) : (
                <div className="py-12 flex flex-col items-center gap-2">
                  {previewItem.resourceType === 'image' ? (
                    <ImageIcon className="w-10 h-10 text-[#F8C311]" />
                  ) : (
                    <Film className="w-10 h-10 text-[#F8C311]" />
                  )}
                  <a
                    href={previewItem.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`text-[13px] underline ${t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'}`}
                  >
                    Open File
                  </a>
                </div>
              )}
            </div>

            <Field label="Image URL">
              <TextInput
                value={previewItem.url}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                className="font-mono text-[12px]"
              />
            </Field>

            {previewItem.usedIn.length > 0 && (
              <div className="space-y-1.5">
                <p className={`text-[12.5px] font-medium ${t.text}`}>Used In</p>
                <p className={`text-[12.5px] leading-relaxed ${t.textSubtle}`}>
                  {previewItem.usedIn.join(' · ')}
                </p>
              </div>
            )}

            {previewItem.isRegistryBacked ? (
              <div className="flex flex-col sm:flex-row gap-2.5 items-end">
                <div className="flex-1 w-full">
                  <Field label="Alt Text (accessibility & SEO)">
                    <TextInput
                      value={altDraft}
                      onChange={(e) => setAltDraft(e.target.value)}
                      placeholder="Describe this image clearly…"
                    />
                  </Field>
                </div>
                <AdminButton variant="primary" onClick={handleSaveAlt} disabled={savingAlt}>
                  {savingAlt ? 'Saving…' : 'Save Alt'}
                </AdminButton>
              </div>
            ) : (
              <p className={`text-[12.5px] leading-relaxed ${t.textSubtle}`}>
                Read-only asset referenced from {previewItem.sourceLabel}. Copy its URL to reuse it anywhere without modifying or deleting the original file.
              </p>
            )}
          </div>
        )}
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Media Asset"
        message={`Permanently delete "${deleteTarget?.name || ''}" from Cloudinary and the Firestore registry? Any pages referencing this URL will break.`}
        confirmLabel="Delete Permanently"
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
