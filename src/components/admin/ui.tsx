import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileEdit,
  Globe,
  Image as ImageIcon,
  Info,
  MoreHorizontal,
  Search,
  Upload,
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
  tableHeaderBg: string;
}

export function getAdminTheme(theme: AdminTheme): AdminThemeClasses {
  if (theme === 'light') {
    return {
      isDark: false,
      pageBg: 'bg-[#F7F7F5] text-[#171717]',
      surface: 'bg-[#FFFFFF] border border-[#E5E5E2] rounded-[4px]',
      surfaceAlt: 'bg-[#F2F2EE]',
      headerBg: 'bg-[#FFFFFF]/95 border-b border-[#E5E5E2]',
      sidebarBg: 'bg-[#141414] border-r border-[#242424]',
      border: 'border-[#E5E5E2]',
      borderStrong: 'border-[#D4D4CE]',
      text: 'text-[#171717]',
      textMuted: 'text-[#5C5C57]',
      textSubtle: 'text-[#747474]',
      inputBg:
        'bg-[#FFFFFF] border border-[#DEDED9] rounded-[4px] text-[#171717] placeholder:text-[#8F8F89]',
      hoverBg: 'hover:bg-[#F4F4F1]',
      activeNav: 'bg-[#232323] text-[#FFFFFF]',
      modalBg: 'bg-[#FFFFFF] border border-[#E5E5E2] rounded-[4px] text-[#171717]',
      divider: 'divide-[#ECECE8]',
      tableHeaderBg: 'bg-[#FAFAF8]',
    };
  }
  return {
    isDark: true,
    pageBg: 'bg-[#0C0C0C] text-[#F5F5F5]',
    surface: 'bg-[#141414] border border-[#242424] rounded-[4px]',
    surfaceAlt: 'bg-[#1B1B1B]',
    headerBg: 'bg-[#0F0F0F]/95 border-b border-[#242424]',
    sidebarBg: 'bg-[#141414] border-r border-[#242424]',
    border: 'border-[#242424]',
    borderStrong: 'border-[#333333]',
    text: 'text-[#F5F5F5]',
    textMuted: 'text-[#A3A3A3]',
    textSubtle: 'text-[#7B7B7B]',
    inputBg:
      'bg-[#101010] border border-[#2B2B2B] rounded-[4px] text-[#F5F5F5] placeholder:text-[#666666]',
    hoverBg: 'hover:bg-[#1C1C1C]',
    activeNav: 'bg-[#232323] text-[#FFFFFF]',
    modalBg: 'bg-[#141414] border border-[#2A2A2A] rounded-[4px] text-[#F5F5F5]',
    divider: 'divide-[#222222]',
    tableHeaderBg: 'bg-[#181818]',
  };
}

export const AdminThemeContext = createContext<{
  theme: AdminTheme;
  t: AdminThemeClasses;
  toggleTheme: () => void;
  setTheme?: (next: AdminTheme) => void;
}>({
  theme: 'light',
  t: getAdminTheme('light'),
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
        className="fixed bottom-5 right-5 z-[180] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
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
              ? 'border-[#16A34A]/45 text-[#4ADE80]'
              : item.kind === 'error'
                ? 'border-[#DC2626]/55 text-[#F87171]'
                : 'border-[#F8C311]/50 text-[#F8C311]';
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-[4px] bg-[#141414] text-[#F5F5F5] border ${color} text-sm shadow-lg`}
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="flex-1 text-[#F5F5F5] leading-snug text-[13px]">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-[#8A8A8A] hover:text-white transition-colors rounded-[4px] p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/* ============================================================================
 * Utilities (Safe URL, Slugify, CSV Formula Neutralization, Dates)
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

export function formatRelativeTime(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  const diffSec = Math.round((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatAdminDate(ms);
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

/** Warns users when closing/reloading browser tab with unsaved changes. */
export function useUnsavedGuard(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty || typeof window === 'undefined') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);
}

/* ============================================================================
 * Core Layout & Editorial Header Primitives
 * ============================================================================ */

export function SectionHeader({
  title,
  description,
  meta,
  actions,
}: {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useAdminTheme();
  return (
    <div
      className={`flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b ${t.border}`}
    >
      <div className="min-w-0">
        {meta && (
          <div className={`mb-1.5 text-[12px] font-medium ${t.textSubtle}`}>{meta}</div>
        )}
        <h2
          className={`font-admin-display text-[32px] sm:text-[38px] font-normal tracking-[0.025em] leading-[1.04] ${t.text}`}
        >
          {title}
        </h2>
        {description && (
          <p className={`mt-1.5 text-[13.5px] leading-relaxed ${t.textSubtle} max-w-2xl`}>
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export const PageHeader = SectionHeader;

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
    'inline-flex items-center justify-center gap-1.5 rounded-[4px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8C311] focus-visible:ring-offset-1 focus-visible:ring-offset-transparent';
  const sizes = size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13px]';
  const variants = {
    primary: 'bg-[#F8C311] text-[#141414] hover:bg-[#E7B50E] font-semibold',
    secondary: `border ${t.border} ${
      t.isDark
        ? 'bg-[#181818] text-[#F5F5F5] hover:bg-[#222222] hover:border-[#343434]'
        : 'bg-[#FFFFFF] text-[#171717] hover:bg-[#F4F4F1] hover:border-[#D4D4CE]'
    }`,
    ghost: `${t.textMuted} ${
      t.isDark ? 'hover:bg-[#1E1E1E] hover:text-[#F5F5F5]' : 'hover:bg-[#EFEEE9] hover:text-[#171717]'
    } bg-transparent`,
    danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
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
        <label className={`text-[12.5px] font-medium ${t.text}`}>
          {label}
          {required && <span className="text-[#D99B00] ml-0.5">*</span>}
        </label>
        {hint && <span className={`text-[11px] ${t.textSubtle}`}>{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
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
      className={`w-full h-9 px-3 text-[16px] sm:text-[13px] outline-none transition-colors focus:border-[#F8C311] focus:ring-2 focus:ring-[#F8C311]/20 disabled:opacity-55 disabled:cursor-not-allowed ${t.inputBg} ${className}`}
      {...props}
    />
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className = '',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const { t } = useAdminTheme();
  return (
    <div className={`relative ${className}`}>
      <Search
        aria-hidden="true"
        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${t.textSubtle}`}
      />
      <TextInput
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8 pr-8"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-[4px] transition-colors ${t.textSubtle} ${
            t.isDark ? 'hover:text-white' : 'hover:text-[#171717]'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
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
      className={`w-full px-3 py-2 text-[16px] sm:text-[13px] leading-relaxed outline-none transition-colors focus:border-[#F8C311] focus:ring-2 focus:ring-[#F8C311]/20 resize-y ${t.inputBg} ${className}`}
      {...props}
    />
  );
}

export function UnsavedChangesBanner({
  visible,
  onDiscard,
  onSave,
  saving = false,
  saveLabel = 'Save Changes',
}: {
  visible: boolean;
  onDiscard?: () => void;
  onSave?: () => void;
  saving?: boolean;
  saveLabel?: string;
}) {
  const { t } = useAdminTheme();
  if (!visible) return null;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[4px] border border-[#F8C311]/55 ${
        t.isDark ? 'bg-[#1D190C] text-[#F5F5F5]' : 'bg-[#FFFBEB] text-[#171717]'
      }`}
    >
      <span className="inline-flex items-center gap-2 text-[12.5px] font-medium">
        <AlertTriangle className="w-3.5 h-3.5 text-[#D99B00] shrink-0" />
        You have unsaved changes.
      </span>
      <div className="flex items-center gap-2 shrink-0">
        {onDiscard && (
          <AdminButton size="sm" variant="ghost" onClick={onDiscard} disabled={saving}>
            Discard
          </AdminButton>
        )}
        {onSave && (
          <AdminButton size="sm" variant="primary" onClick={onSave} disabled={saving}>
            {saving ? 'Saving…' : saveLabel}
          </AdminButton>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * Custom Brand Yatra SelectInput (Portal-rendered, Keyboard-accessible)
 * ============================================================================ */

interface ParsedSelectOption {
  value: string;
  label: string;
  disabled: boolean;
  group?: string;
}

function extractOptionText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractOptionText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractOptionText(node.props.children);
  }
  return '';
}

function parseSelectChildren(
  children: ReactNode,
  group?: string
): ParsedSelectOption[] {
  const out: ParsedSelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<Record<string, unknown>>;
    if (el.type === Fragment) {
      out.push(...parseSelectChildren(el.props.children as ReactNode, group));
      return;
    }
    if (el.type === 'optgroup') {
      const label = typeof el.props.label === 'string' ? el.props.label : group;
      out.push(...parseSelectChildren(el.props.children as ReactNode, label));
      return;
    }
    if (el.type === 'option') {
      const label = extractOptionText(el.props.children as ReactNode).trim();
      const rawVal = el.props.value;
      const value =
        rawVal !== undefined && rawVal !== null ? String(rawVal) : label;
      out.push({
        value,
        label: label || value,
        disabled: Boolean(el.props.disabled),
        group,
      });
    }
  });
  return out;
}

interface SelectMenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  maxHeight: number;
}

export function SelectInput({
  className = '',
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  required,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { t } = useAdminTheme();
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const options = useMemo(() => parseSelectChildren(children), [children]);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue !== undefined) return String(defaultValue);
    return options.find((opt) => !opt.disabled)?.value ?? '';
  });

  const currentValue = isControlled ? String(value ?? '') : internalValue;
  const selectedOption = options.find((opt) => opt.value === currentValue);
  const displayLabel = selectedOption?.label ?? currentValue;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [coords, setCoords] = useState<SelectMenuCoords | null>(null);

  const hasExplicitWidth = /(?:^|\s)(?:[a-z]+:)?w-(?!full\b)/.test(className);
  const wrapperClass = hasExplicitWidth
    ? 'relative inline-block max-w-full'
    : 'relative w-full';
  const triggerWidthClass = hasExplicitWidth ? 'min-w-[132px]' : 'w-full';

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;

    const maxHeight = Math.max(
      140,
      Math.min(280, (openUpward ? spaceAbove : spaceBelow) - 4)
    );
    const viewportCap = Math.max(180, viewportWidth - 24);
    const resolvedWidth = hasExplicitWidth
      ? Math.min(Math.max(rect.width, 168), Math.min(viewportCap, 360))
      : Math.min(rect.width, viewportCap);
    const safeLeft = Math.max(
      12,
      Math.min(rect.left, viewportWidth - resolvedWidth - 12)
    );

    if (openUpward) {
      setCoords(
        hasExplicitWidth
          ? {
              bottom: viewportHeight - rect.top + 4,
              left: safeLeft,
              minWidth: Math.min(rect.width, viewportCap),
              maxWidth: Math.min(viewportCap, 360),
              maxHeight,
            }
          : {
              bottom: viewportHeight - rect.top + 4,
              left: safeLeft,
              width: resolvedWidth,
              maxHeight,
            }
      );
    } else {
      setCoords(
        hasExplicitWidth
          ? {
              top: rect.bottom + 4,
              left: safeLeft,
              minWidth: Math.min(rect.width, viewportCap),
              maxWidth: Math.min(viewportCap, 360),
              maxHeight,
            }
          : {
              top: rect.bottom + 4,
              left: safeLeft,
              width: resolvedWidth,
              maxHeight,
            }
      );
    }
  }, [hasExplicitWidth]);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    const selectedIdx = options.findIndex(
      (opt) => opt.value === currentValue && !opt.disabled
    );
    const firstEnabled = options.findIndex((opt) => !opt.disabled);
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : firstEnabled);
    updatePosition();
    setIsOpen(true);
  }, [currentValue, disabled, options, updatePosition]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleResize = () => updatePosition();
    const handleScroll = (e: Event) => {
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) {
        return;
      }
      updatePosition();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };
    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleCaptureKeyDown, true);
    };
  }, [isOpen, closeMenu]);

  const moveHighlight = (dir: 1 | -1) => {
    if (options.length === 0) return;
    let next = highlightedIndex;
    for (let step = 0; step < options.length; step++) {
      next = (next + dir + options.length) % options.length;
      if (!options[next].disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  };

  const commitValue = (nextValue: string) => {
    if (!isControlled) setInternalValue(nextValue);
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextValue, name: name ?? '' },
        currentTarget: { value: nextValue, name: name ?? '' },
        persist: () => {},
        preventDefault: () => {},
        stopPropagation: () => {},
      } as unknown as ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    closeMenu(true);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) openMenu();
      else moveHighlight(1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) openMenu();
      else moveHighlight(-1);
      return;
    }
    if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      const first = options.findIndex((opt) => !opt.disabled);
      if (first >= 0) setHighlightedIndex(first);
      return;
    }
    if (e.key === 'End' && isOpen) {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          setHighlightedIndex(i);
          break;
        }
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else if (
        highlightedIndex >= 0 &&
        highlightedIndex < options.length &&
        !options[highlightedIndex].disabled
      ) {
        commitValue(options[highlightedIndex].value);
      }
      return;
    }
    if (e.key === 'Tab' && isOpen) closeMenu(false);
  };

  const menuThemeClass = t.isDark
    ? 'bg-[#141414] border-[#2C2C2C] shadow-[0_18px_48px_rgba(0,0,0,0.65)] by-dropdown-scroll'
    : 'bg-[#FFFFFF] border-[#E5E5E2] shadow-[0_16px_40px_rgba(23,23,23,0.12)] by-dropdown-scroll--light';

  return (
    <div className={wrapperClass}>
      {name && (
        <input type="hidden" name={name} value={currentValue} required={required} />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`${triggerWidthClass} h-9 flex items-center justify-between gap-2.5 px-3 text-left text-[13px] outline-none transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          t.inputBg
        } ${
          isOpen
            ? 'border-[#F8C311] ring-2 ring-[#F8C311]/20'
            : t.isDark
              ? 'hover:border-[#3A3A3A] focus-visible:border-[#F8C311]'
              : 'hover:border-[#C7C7C1] focus-visible:border-[#F8C311]'
        } ${className}`}
      >
        <span className="truncate whitespace-nowrap">{displayLabel || '\u00A0'}</span>
        <ChevronDown
          aria-hidden="true"
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            isOpen
              ? 'rotate-180 text-[#F8C311]'
              : t.isDark
                ? 'text-[#8A8A8A]'
                : 'text-[#747474]'
          }`}
        />
      </button>

      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            data-lenis-prevent
            data-admin-theme={t.isDark ? 'dark' : 'light'}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              minWidth: coords.minWidth,
              maxWidth: coords.maxWidth,
              maxHeight: coords.maxHeight,
            }}
            className={`z-[190] overflow-y-auto rounded-[4px] border p-1 ${menuThemeClass}`}
          >
            {options.map((opt, idx) => {
              const prevGroup = idx > 0 ? options[idx - 1].group : undefined;
              const showGroupHeader = opt.group && opt.group !== prevGroup;
              const isSelected = opt.value === currentValue;
              const isHighlighted = highlightedIndex === idx;

              const rowClasses = opt.disabled
                ? t.isDark
                  ? 'text-white/30 cursor-not-allowed'
                  : 'text-[#A3A39B] cursor-not-allowed'
                : isSelected
                  ? t.isDark
                    ? 'bg-[#F8C311]/[0.14] text-[#F8C311] font-medium cursor-pointer'
                    : 'bg-[#F8C311]/[0.18] text-[#171717] font-medium cursor-pointer'
                  : isHighlighted
                    ? t.isDark
                      ? 'bg-[#1F1F1F] text-[#FFFFFF] cursor-pointer'
                      : 'bg-[#F4F4F1] text-[#171717] cursor-pointer'
                    : t.isDark
                      ? 'text-white/85 cursor-pointer'
                      : 'text-[#2B2B28] cursor-pointer';

              return (
                <Fragment key={`${opt.group ?? ''}-${opt.value}-${idx}`}>
                  {showGroupHeader && (
                    <div
                      className={`px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-[0.08em] uppercase select-none ${t.textSubtle}`}
                    >
                      {opt.group}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => !opt.disabled && setHighlightedIndex(idx)}
                    onClick={() => !opt.disabled && commitValue(opt.value)}
                    className={`w-full px-2.5 py-2 text-left text-[13px] leading-snug flex items-center justify-between gap-2.5 rounded-[4px] transition-colors ${rowClasses}`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 shrink-0 ${
                          t.isDark ? 'text-[#F8C311]' : 'text-[#171717]'
                        }`}
                      />
                    )}
                  </button>
                </Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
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
    <label
      className={`flex items-center justify-between gap-4 select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span className="min-w-0">
        <span className={`block text-[13px] font-medium ${t.text}`}>{label}</span>
        {description && (
          <span className={`block text-[12px] ${t.textSubtle} mt-0.5`}>{description}</span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative w-9 h-5 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8C311] ${
          checked ? 'bg-[#F8C311]' : t.isDark ? 'bg-[#2C2C2C]' : 'bg-[#D6D6D1]'
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 rounded-full transition-transform ${
            checked
              ? 'translate-x-[18px] bg-[#141414]'
              : t.isDark
                ? 'translate-x-[3px] bg-[#A3A3A3]'
                : 'translate-x-[3px] bg-[#FFFFFF] shadow-xs'
          }`}
        />
      </button>
    </label>
  );
}

/* ============================================================================
 * Tabs, Dropdown Menu, Pagination, Data Table Shell, Status Label
 * ============================================================================ */

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
}: {
  tabs: ReadonlyArray<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  const { t } = useAdminTheme();
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-0.5 p-1 rounded-[4px] border ${t.border} ${
        t.isDark ? 'bg-[#101010]' : 'bg-[#EFEFEB]'
      } overflow-x-auto no-scrollbar max-w-full ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? t.isDark
                  ? 'bg-[#232323] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : t.isDark
                  ? 'text-[#8C8C8C] hover:text-[#F5F5F5]'
                  : 'text-[#747474] hover:text-[#171717]'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`text-[11px] tabular-nums ${
                  active
                    ? t.isDark
                      ? 'text-[#F8C311]'
                      : 'text-[#747474]'
                    : t.textSubtle
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface DropdownMenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export function DropdownMenu({
  items,
  label = 'More actions',
  align = 'right',
  trigger,
}: {
  items: DropdownMenuItem[];
  label?: string;
  align?: 'left' | 'right';
  trigger?: ReactNode;
}) {
  const { t } = useAdminTheme();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 188;
    const left =
      align === 'right'
        ? Math.max(12, rect.right - width)
        : Math.min(window.innerWidth - width - 12, Math.max(12, rect.left));
    const top =
      window.innerHeight - rect.bottom < 180
        ? Math.max(12, rect.top - items.length * 36 - 16)
        : rect.bottom + 6;
    setPos({ top, left });
  }, [align, items.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    const onResize = () => updatePos();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-center rounded-[4px] transition-colors cursor-pointer ${
          trigger
            ? ''
            : `w-8 h-8 ${t.textSubtle} ${
                t.isDark
                  ? 'hover:bg-[#1E1E1E] hover:text-white'
                  : 'hover:bg-[#EFEFEB] hover:text-[#171717]'
              }`
        }`}
      >
        {trigger || <MoreHorizontal className="w-4 h-4" />}
      </button>
      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            data-admin-theme={t.isDark ? 'dark' : 'light'}
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: 188 }}
            className={`z-[190] p-1 rounded-[4px] border shadow-[0_14px_36px_rgba(0,0,0,0.16)] ${
              t.isDark
                ? 'bg-[#141414] border-[#2C2C2C]'
                : 'bg-[#FFFFFF] border-[#E5E5E2]'
            }`}
          >
            {items.map((item, idx) => (
              <button
                key={idx}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-2 text-left text-[12.5px] rounded-[4px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  item.danger
                    ? 'text-[#DC2626] hover:bg-[#DC2626]/10'
                    : t.isDark
                      ? 'text-[#E5E5E5] hover:bg-[#222222]'
                      : 'text-[#171717] hover:bg-[#F4F4F1]'
                }`}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}

export function DataTableShell({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useAdminTheme();
  return (
    <div className={`overflow-hidden ${t.surface}`}>
      <div className="overflow-x-auto">{children}</div>
      {footer && (
        <div className={`px-4 py-3 border-t ${t.border} ${t.tableHeaderBg}`}>
          {footer}
        </div>
      )}
    </div>
  );
}

export function PaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}) {
  const { t } = useAdminTheme();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return (
      <p className={`text-[12px] tabular-nums ${t.textSubtle}`}>
        Showing {total} {total === 1 ? 'record' : 'records'}
      </p>
    );
  }
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className={`text-[12px] tabular-nums ${t.textSubtle}`}>
        Showing <span className={`font-medium ${t.text}`}>{start}–{end}</span> of{' '}
        <span className={`font-medium ${t.text}`}>{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </AdminButton>
        <span className={`px-2 text-[12px] tabular-nums ${t.textMuted}`}>
          {page} / {totalPages}
        </span>
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </AdminButton>
      </div>
    </div>
  );
}

/** Quiet unboxed status label with explicit icon + text (zero pill clutter). */
export function StatusLabel({ status }: { status: string }) {
  const { t } = useAdminTheme();
  const norm = status.toLowerCase();
  if (norm === 'published' || norm === 'active' || norm === 'qualified') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
          t.isDark ? 'text-[#4ADE80]' : 'text-[#15803D]'
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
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
      <span
        className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
          t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'
        }`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }
  if (norm === 'expired') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
          t.isDark ? 'text-[#F87171]' : 'text-[#DC2626]'
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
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
      <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${t.textSubtle}`}>
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${t.textMuted}`}>
      <FileEdit className="w-3.5 h-3.5 shrink-0" />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

/* ============================================================================
 * Image Upload & Preview Field
 * ============================================================================ */

export function ImageUploadField({
  label,
  value,
  onChange,
  onPick,
  buttonLabel = 'Browse Media',
  placeholder = 'https://… or /images/…',
  alt,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  onPick: () => void;
  buttonLabel?: string;
  placeholder?: string;
  alt?: string;
}) {
  const { t } = useAdminTheme();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [value]);

  return (
    <Field label={label}>
      <div className="flex items-start gap-3">
        <div
          className={`w-14 h-9 rounded-[4px] border ${t.border} ${t.surfaceAlt} shrink-0 overflow-hidden flex items-center justify-center`}
        >
          {value && !imgFailed ? (
            <img
              src={value}
              alt={alt || label}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon className={`w-4 h-4 ${t.textSubtle}`} />
          )}
        </div>
        <div className="flex-1 min-w-0 flex gap-2">
          <TextInput
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
          />
          <AdminButton variant="secondary" size="sm" onClick={onPick} className="h-9">
            <Upload className="w-3.5 h-3.5" />
            {buttonLabel}
          </AdminButton>
        </div>
      </div>
    </Field>
  );
}

/* ============================================================================
 * Empty, Loading & Error States
 * ============================================================================ */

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
    <div
      className={`py-14 px-6 text-center rounded-[4px] border border-dashed ${t.borderStrong}`}
    >
      <p className={`text-[14px] font-medium ${t.text}`}>{title}</p>
      <p className={`mt-1.5 text-[13px] ${t.textSubtle} max-w-md mx-auto`}>
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function AdminLoadingRows({ rows = 5 }: { rows?: number }) {
  const { t } = useAdminTheme();
  return (
    <div className="space-y-2 py-1" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`h-11 w-full rounded-[4px] animate-pulse ${
            t.isDark ? 'bg-[#1A1A1A]' : 'bg-[#EBEBE6]'
          }`}
        />
      ))}
    </div>
  );
}

export function AdminCardSkeleton({ cards = 6 }: { cards?: number }) {
  const { t } = useAdminTheme();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className={`h-52 rounded-[4px] border ${t.border} animate-pulse ${
            t.isDark ? 'bg-[#161616]' : 'bg-[#FFFFFF]'
          }`}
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
  const { t } = useAdminTheme();
  return (
    <div
      className={`p-4 rounded-[4px] border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        t.isDark
          ? 'border-[#DC2626]/40 bg-[#DC2626]/10'
          : 'border-[#FECACA] bg-[#FEF2F2]'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 mt-0.5 ${
            t.isDark ? 'text-[#F87171]' : 'text-[#DC2626]'
          }`}
        />
        <p className={`text-[13px] ${t.isDark ? 'text-[#FCA5A5]' : 'text-[#991B1B]'}`}>
          {message}
        </p>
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
 * Accessible Modal, SideDrawer & Confirm Dialog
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
      className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative z-10 w-full ${widths[size]} max-h-[90dvh] flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.28)] overflow-hidden ${t.modalBg}`}
        data-lenis-prevent
      >
        <div
          className={`flex items-start justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-b ${t.border} shrink-0`}
        >
          <div className="min-w-0">
            <h3
              className={`font-admin-display text-[22px] sm:text-[24px] font-normal tracking-[0.025em] leading-[1.1] ${t.text}`}
            >
              {title}
            </h3>
            {subtitle && (
              <p className={`mt-0.5 text-[12px] font-mono truncate ${t.textSubtle}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-[4px] transition-colors shrink-0 cursor-pointer ${t.textSubtle} ${
              t.isDark
                ? 'hover:bg-[#1E1E1E] hover:text-white'
                : 'hover:bg-[#F2F2EE] hover:text-[#171717]'
            }`}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">{children}</div>
        {footer && (
          <div
            className={`flex flex-wrap items-center justify-end gap-2 px-4 sm:px-6 py-3 sm:py-3.5 border-t ${t.border} ${t.tableHeaderBg} shrink-0`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function SideDrawer({
  open,
  title,
  subtitle,
  onClose,
  size = 'md',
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
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0" onClick={onClose} />
      <aside
        data-lenis-prevent
        className={`relative z-10 w-full ${widths[size]} h-full flex flex-col border-l shadow-[0_24px_64px_rgba(0,0,0,0.28)] ${
          t.isDark
            ? 'bg-[#141414] border-[#2A2A2A] text-[#F5F5F5]'
            : 'bg-[#FFFFFF] border-[#E5E5E2] text-[#171717]'
        }`}
      >
        <div
          className={`flex items-start justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-b ${t.border} shrink-0`}
        >
          <div className="min-w-0">
            <h3
              className={`font-admin-display text-[22px] sm:text-[24px] font-normal tracking-[0.025em] leading-[1.1] ${t.text}`}
            >
              {title}
            </h3>
            {subtitle && (
              <p className={`mt-0.5 text-[12px] font-mono truncate ${t.textSubtle}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-[4px] transition-colors shrink-0 cursor-pointer ${t.textSubtle} ${
              t.isDark
                ? 'hover:bg-[#1E1E1E] hover:text-white'
                : 'hover:bg-[#F2F2EE] hover:text-[#171717]'
            }`}
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">{children}</div>
        {footer && (
          <div
            className={`flex flex-wrap items-center justify-end gap-2 px-4 sm:px-6 py-3 sm:py-3.5 border-t ${t.border} ${t.tableHeaderBg} shrink-0`}
          >
            {footer}
          </div>
        )}
      </aside>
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
      <p className={`text-[13.5px] leading-relaxed ${t.textMuted}`}>{message}</p>
    </Modal>
  );
}
