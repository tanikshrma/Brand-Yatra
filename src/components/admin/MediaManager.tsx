import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  FileText,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  registerMediaAsset,
  type CmsActor,
} from '../../cms/repository';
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
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  Field,
  Modal,
  SectionHeader,
  SelectInput,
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

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'raw'>('all');
  const [visFilter, setVisFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | MediaSourceKind>('all');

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

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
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
  }, [assets, query, typeFilter, visFilter, sourceFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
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
        <div className={`px-4 py-2.5 text-xs ${t.surfaceAlt} border ${t.border} ${t.textMuted}`}>
          Some media sources could not be loaded completely: {warnings.join(' · ')}
        </div>
      )}

      {/* Upload Toolbar */}
      <div className={`p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${t.surface}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
          <Field label="Upload Folder">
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
          {uploadStatusText && (
            <span className={`text-xs ${t.textMuted}`}>{uploadStatusText}</span>
          )}
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-[#F8C311] text-[#0D0D0D] hover:bg-[#e5b30f] transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading…' : 'Upload Images / Videos'}
            <input
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,application/pdf"
              className="sr-only"
              onChange={handleUpload}
              disabled={uploading || configured === false}
            />
          </label>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSubtle}`} />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by file name, URL, source, folder, or usage…"
            className="pl-9"
          />
        </div>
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
        </div>
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No media assets found"
          description="Try clearing your search or filters, or upload new images and videos above."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className={`flex flex-col overflow-hidden ${t.surface}`}>
              <button
                type="button"
                onClick={() => {
                  setPreviewItem(item);
                  setAltDraft(item.altText || '');
                }}
                className={`aspect-4/3 overflow-hidden relative flex items-center justify-center ${t.surfaceAlt} group`}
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
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : item.contentType?.startsWith('image/') ? (
                  <ImageIcon className={`w-10 h-10 ${t.textSubtle}`} />
                ) : (
                  <FileText className={`w-10 h-10 ${t.textSubtle}`} />
                )}
              </button>
              <div className="p-3.5 flex-1 flex flex-col gap-2">
                <div className="min-w-0">
                  <p className={`text-sm font-medium truncate ${t.text}`} title={item.name}>
                    {item.name}
                  </p>
                  <p className={`text-xs truncate tabular-nums ${t.textSubtle}`}>
                    {item.sourceLabel} · {item.resourceType || 'image'} · {formatBytes(item.sizeBytes)}
                    {item.createdAtMs ? ` · ${formatAdminDate(item.createdAtMs)}` : ''}
                  </p>
                  <p className={`mt-1 text-[11px] font-mono truncate ${t.textSubtle}`} title={item.url}>
                    {item.url}
                  </p>
                </div>
                <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-current/10">
                  <StatusLabel status={item.visibility || 'published'} />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item.url)}
                      className={`p-1.5 ${t.textMuted} hover:text-[#F8C311] transition-colors`}
                      title="Copy URL"
                      aria-label="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {isSuperAdmin && item.isRegistryBacked && item.cloudinaryPublicId && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-[#A3A3A3] hover:text-[#F87171] transition-colors"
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
      )}

      {/* Preview / Metadata Modal */}
      <Modal
        open={Boolean(previewItem)}
        title={previewItem?.name || 'Media Details'}
        subtitle={
          previewItem
            ? `${previewItem.sourceLabel} · ${previewItem.folder} · ${previewItem.contentType} · ${formatBytes(previewItem.sizeBytes)}`
            : undefined
        }
        onClose={() => setPreviewItem(null)}
        size="lg"
        footer={
          previewItem && (
            <>
              <AdminButton
                variant="secondary"
                onClick={() => handleCopyUrl(previewItem.url)}
              >
                <Copy className="w-4 h-4" />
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
                      <Eye className="w-4 h-4" />
                      Make Public
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-4 h-4" />
                      Set Draft
                    </>
                  )}
                </AdminButton>
              )}
              {isSuperAdmin && previewItem.isRegistryBacked && previewItem.cloudinaryPublicId && (
                <AdminButton
                  variant="danger"
                  onClick={() => setDeleteTarget(previewItem)}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </AdminButton>
              )}
            </>
          )
        }
      >
        {previewItem && (
          <div className="space-y-5">
            <div className={`overflow-hidden flex items-center justify-center max-h-[380px] ${t.surfaceAlt}`}>
              {previewItem.resourceType === 'video' ? (
                <video src={previewItem.url} controls className="max-h-[380px] w-full" />
              ) : previewItem.contentType?.startsWith('image/') && !failedThumbIds[previewItem.id] ? (
                <img
                  src={previewItem.url}
                  alt={previewItem.altText || previewItem.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[380px] object-contain"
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
                    className="text-sm text-[#F8C311] underline"
                  >
                    Open File
                  </a>
                </div>
              )}
            </div>

            <Field label="Image URL">
              <TextInput value={previewItem.url} readOnly onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
            </Field>

            {previewItem.usedIn.length > 0 && (
              <div className="space-y-1.5">
                <p className={`text-xs font-medium ${t.textMuted}`}>Used In</p>
                <p className={`text-xs leading-relaxed ${t.textSubtle}`}>
                  {previewItem.usedIn.join(' · ')}
                </p>
              </div>
            )}

            {previewItem.isRegistryBacked ? (
              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <Field label="Alt Text (for accessibility & SEO)">
                    <TextInput
                      value={altDraft}
                      onChange={(e) => setAltDraft(e.target.value)}
                      placeholder="Describe this image clearly…"
                    />
                  </Field>
                </div>
                <AdminButton variant="primary" onClick={handleSaveAlt} disabled={savingAlt}>
                  {savingAlt ? 'Saving…' : 'Save Alt Text'}
                </AdminButton>
              </div>
            ) : (
              <p className={`text-xs ${t.textSubtle}`}>
                Read-only asset referenced from {previewItem.sourceLabel}. Copy its URL to reuse it anywhere without modifying or deleting the original file.
              </p>
            )}
          </div>
        )}
      </Modal>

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
