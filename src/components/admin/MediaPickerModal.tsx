import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Check, Upload, Image as ImageIcon, Search } from 'lucide-react';
import {
  registerMediaAsset,
  type CmsActor,
} from '../../cms/repository';
import {
  loadUnifiedMediaLibrary,
  type UnifiedMediaItem,
} from '../../cms/mediaLibrary';
import type { MediaAssetRecord } from '../../cms/types';
import { uploadMediaWithSignature } from '../../lib/cloudinary';
import { auth } from '../../lib/firebase';
import {
  AdminButton,
  AdminEmptyState,
  AdminLoadingRows,
  Modal,
  SelectInput,
  TextInput,
  extractErrorMessage,
  useAdminTheme,
  useToast,
} from './ui';

const UPLOAD_FOLDERS = [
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

export function MediaPickerModal({
  open,
  actor,
  defaultFolder = 'brand-yatra/media',
  onClose,
  onSelect,
}: {
  open: boolean;
  actor: CmsActor;
  defaultFolder?: string;
  onClose: () => void;
  onSelect: (asset: { url: string; altText: string; publicId?: string; resourceType?: string }) => void;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const [assets, setAssets] = useState<UnifiedMediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [folder, setFolder] = useState(defaultFolder);
  const [query, setQuery] = useState('');
  const [selectedUrl, setSelectedUrl] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const library = await loadUnifiedMediaLibrary({ auth, onlyUsed: false });
      setAssets(library.items);
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not load media library.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (open) {
      setFolder(defaultFolder);
      void load();
    }
  }, [open, defaultFolder, load]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaWithSignature({
        auth,
        file,
        folder,
        visibility: 'published',
      });
      const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const record: Omit<MediaAssetRecord, 'createdAtMs' | 'updatedAtMs'> = {
        id,
        name: file.name.slice(0, 160),
        url: uploaded.secureUrl,
        storagePath: uploaded.publicId,
        cloudinaryPublicId: uploaded.publicId,
        cloudinaryType: uploaded.uploadType,
        resourceType: uploaded.resourceType,
        visibility: 'published',
        altText: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 400),
        contentType: uploaded.contentType,
        sizeBytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        format: uploaded.format,
        folder: uploaded.folder,
        uploadedBy: actor.email,
      };
      await registerMediaAsset(actor, record);
      pushToast('Media uploaded to Cloudinary and registered.', 'success');
      onSelect({
        url: record.url,
        altText: record.altText,
        publicId: record.cloudinaryPublicId,
        resourceType: record.resourceType,
      });
      onClose();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Upload failed.'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const filtered = assets.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.altText.toLowerCase().includes(q) ||
      item.folder.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      item.sourceLabel.toLowerCase().includes(q) ||
      item.usedIn.some((u) => u.toLowerCase().includes(q))
    );
  });

  return (
    <Modal
      open={open}
      title="Select or Upload Media"
      subtitle="Upload directly to Cloudinary via signed server URL or choose an existing asset."
      onClose={onClose}
      size="xl"
    >
      <div className="space-y-5">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSubtle}`} />
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search media name, alt text, or folder…"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="w-auto min-w-[190px]"
            >
              {UPLOAD_FOLDERS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </SelectInput>
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-[#F8C311] text-[#0D0D0D] hover:bg-[#e5b30f] transition-colors cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading…' : 'Upload New'}
              <input
                type="file"
                accept="image/*,video/mp4,video/webm,application/pdf"
                className="sr-only"
                onChange={handleUpload}
                disabled={uploading}
              />
            </label>
          </div>
        </div>

        {loading ? (
          <AdminLoadingRows rows={4} />
        ) : filtered.length === 0 ? (
          <AdminEmptyState
            title="No matching media found"
            description="Upload a new image or video to Cloudinary to use it in your content."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filtered.map((item) => {
              const active = selectedUrl === item.url;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedUrl(item.url);
                    onSelect({
                      url: item.url,
                      altText: item.altText,
                      publicId: item.cloudinaryPublicId,
                      resourceType: item.resourceType,
                    });
                    onClose();
                  }}
                  className={`group text-left overflow-hidden border transition-colors ${
                    active ? 'border-[#F8C311]' : t.border
                  } ${t.hoverBg}`}
                >
                  <div className={`aspect-4/3 overflow-hidden relative flex items-center justify-center ${t.surfaceAlt}`}>
                    {item.resourceType === 'video' ? (
                      <video src={item.url} className="w-full h-full object-cover" muted preload="metadata" />
                    ) : item.contentType?.startsWith('image/') ? (
                      <img
                        src={item.url}
                        alt={item.altText || item.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <ImageIcon className={`w-8 h-8 ${t.textSubtle}`} />
                    )}
                    {active && (
                      <span className="absolute top-2 right-2 bg-[#F8C311] text-[#0D0D0D] p-1">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className={`text-xs font-medium truncate ${t.text}`}>{item.name}</p>
                    <p className={`text-[11px] truncate ${t.textSubtle}`}>
                      {item.sourceLabel} · {item.folder}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="mt-5 flex justify-end">
        <AdminButton variant="secondary" onClick={onClose}>
          Close
        </AdminButton>
      </div>
    </Modal>
  );
}
