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
  Globe,
  Lock,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  fetchCloudinaryStatus,
  listMediaAssets,
  uploadMediaAsset,
  validateMediaFile,
} from '../../cms/service';
import type { MediaAssetRecord } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  DEFAULT_MEDIA_FOLDERS,
  getOptimizedImageUrl,
} from '../../lib/cloudinary';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  formatBytes,
} from './adminStyles';

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string, altText?: string) => void;
  defaultFolder?: string;
}

interface PickerUploadItem {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

type VisibilityTab = 'published' | 'all' | 'draft';

export function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  defaultFolder = 'general',
}: MediaPickerModalProps) {
  const { firebaseUser } = useCms();
  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('all');
  const [visibilityTab, setVisibilityTab] =
    useState<VisibilityTab>('published');
  const [cloudStatus, setCloudStatus] = useState<{
    configured: boolean;
    missingVars: string[];
  } | null>(null);

  const [altText, setAltText] = useState('');
  const [folder, setFolder] = useState(defaultFolder);
  const [uploadVisibility, setUploadVisibility] = useState<
    'published' | 'draft'
  >('published');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<PickerUploadItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setUploadQueue([]);
    setFolder(defaultFolder);
    setLoading(true);
    listMediaAssets()
      .then(setAssets)
      .catch((err) => {
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to load media library.'
        );
      })
      .finally(() => setLoading(false));
    fetchCloudinaryStatus().then((status) => {
      setCloudStatus({
        configured: status.configured,
        missingVars: status.missingVars,
      });
    });
  }, [isOpen, defaultFolder]);

  const allFolders = useMemo(() => {
    const set = new Set<string>([
      ...DEFAULT_MEDIA_FOLDERS,
      defaultFolder,
      ...assets.map((a) => a.folder).filter(Boolean),
    ]);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets, defaultFolder]);

  if (!isOpen) return null;

  const isUploading = uploadQueue.some((item) => item.status === 'uploading');

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setErrorMsg(null);

    const items = files.map((file, idx) => ({
      queueId: `p-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      validationError: validateMediaFile(file),
    }));

    setUploadQueue((prev) => [
      ...items.map(({ queueId, file, validationError }) => ({
        id: queueId,
        fileName: file.name,
        progress: 0,
        status: validationError ? ('error' as const) : ('uploading' as const),
        ...(validationError ? { error: validationError } : {}),
      })),
      ...prev,
    ]);

    const validItems = items.filter((item) => !item.validationError);
    let lastCreated: MediaAssetRecord | null = null;
    let successCount = 0;

    await Promise.all(
      validItems.map(async ({ queueId, file }) => {
        try {
          const derivedAlt =
            validItems.length === 1 && altText.trim()
              ? altText.trim()
              : file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
          const created = await uploadMediaAsset({
            file,
            altText: derivedAlt,
            folder,
            visibility: uploadVisibility,
            uploadedBy: firebaseUser?.email || 'admin',
            onProgress: (progress) => {
              setUploadQueue((prev) =>
                prev.map((q) =>
                  q.id === queueId ? { ...q, progress } : q
                )
              );
            },
          });
          setAssets((prev) => [created, ...prev]);
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === queueId ? { ...q, progress: 100, status: 'done' } : q
            )
          );
          lastCreated = created;
          successCount += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Upload failed.';
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === queueId ? { ...q, status: 'error', error: msg } : q
            )
          );
          setErrorMsg(msg);
        }
      })
    );

    if (validItems.length === 1 && successCount === 1 && lastCreated) {
      const chosen = lastCreated as MediaAssetRecord;
      setAltText('');
      onSelect(chosen.url, chosen.altText);
      onClose();
    } else if (successCount > 0) {
      setVisibilityTab(uploadVisibility);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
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

  const filtered = assets.filter((a) => {
    const matchesVisibility =
      visibilityTab === 'all' || a.visibility === visibilityTab;
    const matchesFolder = folderFilter === 'all' || a.folder === folderFilter;
    if (!matchesVisibility || !matchesFolder) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.altText.toLowerCase().includes(q) ||
      a.folder.toLowerCase().includes(q) ||
      (a.cloudinaryPublicId || '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[200] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      data-lenis-prevent
    >
      <div className="bg-white border border-[#E6E5E0] rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6E5E0] flex items-center justify-between gap-4 bg-[#FCFCFA]">
          <div>
            <h2 className="text-base font-semibold text-[#111111]">
              Select or Upload Media Asset
            </h2>
            <p className="text-xs text-[#6B6A64] mt-0.5">
              Up to 10 MB · WebP, JPEG, PNG, AVIF, GIF, SVG · Powered by Cloudinary CDN
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-[#6B6A64] hover:text-[#111111] hover:bg-[#F3F2EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {cloudStatus && !cloudStatus.configured && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
            <CloudOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Cloudinary is not configured yet. Add{' '}
              <span className="font-mono">
                {cloudStatus.missingVars.join(', ')}
              </span>{' '}
              as server-only environment variables to enable uploads.
            </span>
          </div>
        )}

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`px-6 py-4 border-b border-[#ECEBE6] space-y-3 transition-colors ${
            isDragging ? 'bg-[#FFFBEB]' : 'bg-[#F8F8F6]'
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <label className="block space-y-1 md:col-span-4">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                Alt Text (for single upload)
              </span>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Descriptive alt text for SEO"
                className={ADMIN_INPUT}
              />
            </label>
            <label className="block space-y-1 md:col-span-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                Folder
              </span>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className={ADMIN_SELECT}
              >
                {allFolders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 md:col-span-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4D4C47]">
                Visibility
              </span>
              <select
                value={uploadVisibility}
                onChange={(e) =>
                  setUploadVisibility(
                    e.target.value === 'draft' ? 'draft' : 'published'
                  )
                }
                className={ADMIN_SELECT}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
            <div className="md:col-span-3">
              <label
                className={`${ADMIN_BTN_PRIMARY} w-full cursor-pointer ${isUploading ? 'opacity-65 pointer-events-none' : ''}`}
              >
                <Upload className="w-3.5 h-3.5" />
                {isUploading ? 'Uploading...' : 'Upload or Drop'}
                <input
                  type="file"
                  multiple
                  accept="image/webp,image/jpeg,image/png,image/svg+xml,image/avif,image/gif"
                  onChange={handleFileChange}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {uploadQueue.length > 0 && (
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {uploadQueue.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E6E5E0] rounded-md px-3 py-1.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#111111] truncate">
                      {item.fileName}
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {item.status === 'uploading' && `${item.progress}%`}
                      {item.status === 'done' && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {item.status === 'error' && (
                        <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                      )}
                    </span>
                  </div>
                  {item.status === 'error' ? (
                    <p className="text-[11px] text-red-700">{item.error}</p>
                  ) : (
                    <div className="h-1 w-full rounded-full bg-[#ECEBE6] overflow-hidden">
                      <div
                        className={`h-full transition-all ${item.status === 'done' ? 'bg-emerald-500' : 'bg-[#F8C311]'}`}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="px-6 pt-4 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            {(['published', 'all', 'draft'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setVisibilityTab(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  visibilityTab === tab
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-[#E6E5E0] text-[#4D4C47] hover:border-[#111111]'
                }`}
              >
                {tab === 'published'
                  ? 'Published'
                  : tab === 'all'
                    ? 'All'
                    : 'Draft'}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[180px]">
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

        <div className="flex-1 overflow-y-auto p-6" data-lenis-prevent>
          {loading ? (
            <div className="py-12 text-center text-xs text-[#6B6A64]">
              Loading Cloudinary media library...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-[#DCDAD2] rounded-lg">
              <p className="text-sm font-medium text-[#111111]">
                No matching media assets found
              </p>
              <p className="text-xs text-[#6B6A64]">
                Drag and drop images above or switch visibility/folder filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((asset) => {
                const isDraft = asset.visibility === 'draft';
                const thumbUrl = isDraft
                  ? asset.url
                  : getOptimizedImageUrl(asset.url, {
                      width: 480,
                      crop: 'limit',
                    });
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onSelect(asset.url, asset.altText);
                      onClose();
                    }}
                    className="group text-left border border-[#E6E5E0] rounded-lg overflow-hidden bg-white hover:border-[#111111] transition-all cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#F3F2EE] relative overflow-hidden">
                      <img
                        src={thumbUrl}
                        alt={asset.altText || asset.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span
                        className={`absolute top-2 left-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold uppercase ${
                          isDraft
                            ? 'bg-[#111111]/90 text-[#F8C311]'
                            : 'bg-white/95 text-emerald-700'
                        }`}
                      >
                        {isDraft ? (
                          <Lock className="w-2.5 h-2.5" />
                        ) : (
                          <Globe className="w-2.5 h-2.5" />
                        )}
                        {isDraft ? 'Draft' : 'Live'}
                      </span>
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#F8C311] text-[#111111] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-medium text-[#111111] truncate">
                        {asset.name}
                      </p>
                      <p className="text-[11px] text-[#6B6A64] truncate">
                        {asset.folder} · {formatBytes(asset.sizeBytes)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-[#E6E5E0] bg-[#FCFCFA] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className={ADMIN_BTN_SECONDARY}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
