import type { ReactNode } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';

export const ADMIN_CARD =
  'bg-white border border-[#E6E5E0] rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.03)]';

export const ADMIN_INPUT =
  'w-full px-3 py-2 bg-white border border-[#DCDAD2] rounded-md text-sm text-[#111111] placeholder-[#8E8D87] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#F8C311]/35 transition-colors';

export const ADMIN_TEXTAREA =
  'w-full px-3 py-2 bg-white border border-[#DCDAD2] rounded-md text-sm text-[#111111] placeholder-[#8E8D87] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#F8C311]/35 transition-colors leading-relaxed';

export const ADMIN_SELECT =
  'w-full px-3 py-2 bg-white border border-[#DCDAD2] rounded-md text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#F8C311]/35 transition-colors';

export const ADMIN_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#F8C311] text-[#111111] text-xs font-semibold uppercase tracking-[0.08em] hover:bg-[#eab60c] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer';

export const ADMIN_BTN_DARK =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#141414] text-white text-xs font-semibold uppercase tracking-[0.08em] hover:bg-[#262626] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer';

export const ADMIN_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-md bg-white border border-[#DCDAD2] text-[#111111] text-xs font-semibold uppercase tracking-[0.08em] hover:bg-[#F5F4F0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer';

export const ADMIN_BTN_DANGER =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer';

export function slugifyValue(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function splitLines(val: string): string[] {
  return val
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function joinLines(items?: string[]): string {
  return (items || []).join('\n');
}

export function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </span>
        {hint && <span className="text-[11px] text-[#76756F]">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`${ADMIN_CARD} overflow-hidden`}>
      <div className="px-5 py-4 border-b border-[#ECEBE6] flex flex-wrap items-center justify-between gap-3 bg-[#FCFCFA]">
        <div>
          <h3 className="text-sm font-semibold text-[#111111]">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#6B6A64] mt-0.5">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      <div className="p-5 space-y-4">{children}</div>
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const styles =
    normalized === 'published' || normalized === 'qualified' || normalized === 'active'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : normalized === 'draft' || normalized === 'new'
        ? 'bg-[#FFF8DF] text-[#806000] border-[#F3D878]'
        : normalized === 'contacted'
          ? 'bg-blue-50 text-blue-800 border-blue-200'
          : 'bg-[#F3F2EE] text-[#5B5A55] border-[#DCDAD2]';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold uppercase tracking-[0.06em] ${styles}`}
    >
      {status}
    </span>
  );
}

export function ImageUrlField({
  label,
  value,
  onChange,
  onOpenPicker,
  hint,
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onOpenPicker: () => void;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
          {label}
        </span>
        {hint && <span className="text-[11px] text-[#76756F]">{hint}</span>}
      </div>
      <div className="flex items-center gap-2">
        <div className="w-11 h-10 rounded border border-[#DCDAD2] bg-[#F5F4F0] shrink-0 overflow-hidden flex items-center justify-center">
          {value ? (
            <img
              src={value}
              alt=""
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <ImageIcon className="w-4 h-4 text-[#8E8D87]" />
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/images/... or https://..."
          className={ADMIN_INPUT}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Clear image URL"
            className="p-2 rounded-md border border-[#DCDAD2] text-[#6B6A64] hover:text-[#111111] hover:bg-[#F5F4F0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenPicker}
          className={`${ADMIN_BTN_SECONDARY} shrink-0`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Media
        </button>
      </div>
    </div>
  );
}
