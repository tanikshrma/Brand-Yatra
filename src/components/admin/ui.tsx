import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  Globe,
  Info,
  X,
} from 'lucide-react';

export type AdminTheme = 'dark' | 'light';

export interface AdminThemeClasses {
  isDark: boolean;
  pageBg: string;
  surface: string;
  surfaceAlt: string;
  headerBg: string;
  sidebarBg: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  inputBg: string;
  hoverBg: string;
  activeNav: string;
  modalBg: string;
  divider: string;
}

export function getAdminTheme(theme: AdminTheme): AdminThemeClasses {
  if (theme === 'light') {
    return {
      isDark: false,
      pageBg: 'bg-[#F5F5F3] text-[#111111]',
      surface: 'bg-white border border-[#E5E5E0]',
      surfaceAlt: 'bg-[#FAF9F6]',
      headerBg: 'bg-white/95 border-b border-[#E5E5E0]',
      sidebarBg: 'bg-[#FFFFFF] border-r border-[#E5E5E0]',
      border: 'border-[#E5E5E0]',
      borderStrong: 'border-[#D1D1C8]',
      text: 'text-[#111111]',
      textMuted: 'text-[#57534E]',
      textSubtle: 'text-[#78716C]',
      inputBg: 'bg-white border border-[#D4D4CC] text-[#111111] placeholder:text-[#8A857D]',
      hoverBg: 'hover:bg-[#F3F2EE]',
      activeNav: 'bg-[#111111] text-[#FFFFFF]',
      modalBg: 'bg-white border border-[#E5E5E0] text-[#111111]',
      divider: 'divide-[#ECECE6]',
    };
  }
  return {
    isDark: true,
    pageBg: 'bg-[#0D0D0D] text-[#F5F5F5]',
    surface: 'bg-[#141414] border border-[#242424]',
    surfaceAlt: 'bg-[#1A1A1A]',
    headerBg: 'bg-[#0D0D0D]/95 border-b border-[#222222]',
    sidebarBg: 'bg-[#101010] border-r border-[#222222]',
    border: 'border-[#242424]',
    borderStrong: 'border-[#333333]',
    text: 'text-[#F5F5F5]',
    textMuted: 'text-[#A3A3A3]',
    textSubtle: 'text-[#737373]',
    inputBg: 'bg-[#0D0D0D] border border-[#2B2B2B] text-[#F5F5F5] placeholder:text-[#666666]',
    hoverBg: 'hover:bg-[#1C1C1C]',
    activeNav: 'bg-[#F8C311] text-[#0D0D0D]',
    modalBg: 'bg-[#141414] border border-[#2A2A2A] text-[#F5F5F5]',
    divider: 'divide-[#222222]',
  };
}

export const AdminThemeContext = createContext<{
  theme: AdminTheme;
  t: AdminThemeClasses;
  toggleTheme: () => void;
}>({
  theme: 'dark',
  t: getAdminTheme('dark'),
  toggleTheme: () => {},
});

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}

/* ============================================================================
 * Toast Notifications
 * ============================================================================ */

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<{
  pushToast: (message: string, kind?: ToastKind) => void;
}>({
  pushToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

let toastSeq = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = toastSeq++;
    setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const ctx = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[140] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {items.map((item) => {
          const Icon =
            item.kind === 'success'
              ? CheckCircle2
              : item.kind === 'error'
                ? AlertTriangle
                : Info;
          const color =
            item.kind === 'success'
              ? 'border-[#16A34A]/50 text-[#22C55E]'
              : item.kind === 'error'
                ? 'border-[#DC2626]/60 text-[#F87171]'
                : 'border-[#F8C311]/50 text-[#F8C311]';
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 bg-[#141414] text-[#F5F5F5] border ${color} text-sm shadow-xl`}
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="flex-1 text-[#F5F5F5] leading-snug">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-[#A3A3A3] hover:text-white transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/* ============================================================================
 * Utilities (Safe URL, Slugify, CSV Formula Neutralization)
 * ============================================================================ */

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function csvCell(value: unknown): string {
  const str = String(value ?? '');
  /* Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR) */
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function formatAdminDate(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatAdminDateTime(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function extractErrorMessage(err: unknown, fallback = 'Operation failed.'): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      /* Not JSON-encoded Firestore error */
    }
    return err.message;
  }
  return fallback;
}

/* ============================================================================
 * Core Layout & Form Primitives
 * ============================================================================ */

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  const { t } = useAdminTheme();
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b ${t.border}`}>
      <div className="min-w-0">
        <h2 className={`font-heading text-3xl sm:text-4xl tracking-wide leading-none ${t.text}`}>
          {title}
        </h2>
        {description && (
          <p className={`mt-2 text-sm ${t.textMuted} max-w-2xl`}>{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function AdminButton({
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}) {
  const { t } = useAdminTheme();
  const base =
    'inline-flex items-center justify-center gap-2 font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8C311]';
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const variants = {
    primary: 'bg-[#F8C311] text-[#0D0D0D] hover:bg-[#e5b30f]',
    secondary: `${t.surface} ${t.text} ${t.hoverBg}`,
    ghost: `${t.textMuted} hover:text-[#F8C311] bg-transparent`,
    danger: 'bg-[#DC2626] text-white hover:bg-[#b91c1c]',
  };
  return (
    <button type={type} className={`${base} ${sizes} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const { t } = useAdminTheme();
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className={`text-xs font-medium tracking-wide ${t.text}`}>
          {label}
          {required && <span className="text-[#F8C311] ml-0.5">*</span>}
        </label>
        {hint && <span className={`text-[11px] ${t.textSubtle}`}>{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs text-[#F87171]">{error}</p>}
    </div>
  );
}

export function TextInput({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useAdminTheme();
  return (
    <input
      className={`w-full px-3 py-2 text-sm outline-none transition-colors focus:border-[#F8C311] ${t.inputBg} ${className}`}
      {...props}
    />
  );
}

export function TextArea({
  className = '',
  rows = 3,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { t } = useAdminTheme();
  return (
    <textarea
      rows={rows}
      className={`w-full px-3 py-2 text-sm outline-none transition-colors focus:border-[#F8C311] resize-y ${t.inputBg} ${className}`}
      {...props}
    />
  );
}

export function SelectInput({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { t } = useAdminTheme();
  return (
    <select
      className={`w-full px-3 py-2 text-sm outline-none transition-colors focus:border-[#F8C311] ${t.inputBg} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const { t } = useAdminTheme();
  return (
    <label className={`flex items-center justify-between gap-4 cursor-pointer select-none ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
      <span className="min-w-0">
        <span className={`block text-sm font-medium ${t.text}`}>{label}</span>
        {description && <span className={`block text-xs ${t.textMuted}`}>{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative w-10 h-5 shrink-0 transition-colors ${
          checked ? 'bg-[#F8C311]' : t.isDark ? 'bg-[#2B2B2B]' : 'bg-[#D4D4CC]'
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 bg-[#0D0D0D] transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

/** Quiet unboxed status label with explicit icon + text (zero pill enclosure). */
export function StatusLabel({ status }: { status: string }) {
  const norm = status.toLowerCase();
  if (norm === 'published' || norm === 'active' || norm === 'qualified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E] whitespace-nowrap">
        <Globe className="w-3.5 h-3.5" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }
  if (
    norm === 'scheduled' ||
    norm === 'contacted' ||
    norm === 'new' ||
    norm === 'pending invitation' ||
    norm === 'pending'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F8C311] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }
  if (norm === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F87171] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        Expired
      </span>
    );
  }
  if (
    norm === 'inactive' ||
    norm === 'deactivated' ||
    norm === 'archived' ||
    norm === 'closed'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3A3] whitespace-nowrap">
      <FileEdit className="w-3.5 h-3.5" />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const { t } = useAdminTheme();
  return (
    <div className={`py-14 px-6 text-center border border-dashed ${t.borderStrong}`}>
      <p className={`text-base font-medium ${t.text}`}>{title}</p>
      <p className={`mt-1.5 text-sm ${t.textMuted} max-w-md mx-auto`}>{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function AdminLoadingRows({ rows = 5 }: { rows?: number }) {
  const { t } = useAdminTheme();
  return (
    <div className="space-y-2 py-2" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`h-11 w-full animate-pulse ${t.isDark ? 'bg-[#1A1A1A]' : 'bg-[#ECECE6]'}`}
        />
      ))}
    </div>
  );
}

export function AdminErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="p-5 border border-[#DC2626]/40 bg-[#DC2626]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
        <p className="text-sm text-[#FCA5A5]">{message}</p>
      </div>
      {onRetry && (
        <AdminButton size="sm" variant="secondary" onClick={onRetry}>
          Retry
        </AdminButton>
      )}
    </div>
  );
}

/* ============================================================================
 * Accessible Modal & Confirm Dialog
 * ============================================================================ */

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  size = 'lg',
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useAdminTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative z-10 w-full ${widths[size]} max-h-[90vh] flex flex-col shadow-2xl ${t.modalBg}`}
        data-lenis-prevent
      >
        <div className={`flex items-start justify-between gap-4 px-6 py-4 border-b ${t.border} shrink-0`}>
          <div className="min-w-0">
            <h3 className={`font-heading text-2xl tracking-wide leading-tight ${t.text}`}>
              {title}
            </h3>
            {subtitle && <p className={`mt-1 text-xs ${t.textMuted}`}>{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 ${t.textMuted} hover:text-[#F8C311] transition-colors shrink-0`}
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className={`flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t ${t.border} shrink-0`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useAdminTheme();
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <AdminButton variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </AdminButton>
          <AdminButton variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </AdminButton>
        </>
      }
    >
      <p className={`text-sm leading-relaxed ${t.textMuted}`}>{message}</p>
    </Modal>
  );
}
