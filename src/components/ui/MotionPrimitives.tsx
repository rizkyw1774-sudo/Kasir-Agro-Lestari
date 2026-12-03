import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Search, X } from 'lucide-react';
import type { ToastMessage } from '../../types/pos';
import { hapticPulse } from '../../utils/format';
import { SheetCalendarIcon, SheetCheckIcon, SheetSelectChevIcon } from '../AgroIcons';

/* Hook deteksi mobile (<768px) agar animasi modal otomatis adaptif sheet vs dialog */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/* ==========================================================================
   1. SPRING MODAL (Center dialog di desktop, swipe-down sheet di mobile)
   ========================================================================== */
interface SpringModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg';
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const SpringModal: React.FC<SpringModalProps> = ({
  open,
  onClose,
  title,
  size = 'md',
  headerActions,
  footer,
  bodyClassName = '',
  children,
}) => {
  const isMobile = useIsMobile();
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const maxWidthClass =
    size === 'sm' ? 'md:max-w-[420px]' : size === 'lg' ? 'md:max-w-[760px]' : 'md:max-w-[540px]';

  const modalContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="spring-modal-backdrop fixed inset-0 z-100 flex items-end md:items-center justify-center md:p-4 bg-slate-900/40 backdrop-blur-[7px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`spring-modal-card w-full ${maxWidthClass} bg-white rounded-t-[26px] md:rounded-[22px] shadow-[0_24px_60px_rgba(15,23,42,0.28)] flex flex-col max-h-[92dvh] md:max-h-[88dvh] overflow-hidden border border-white/60`}
            initial={
              isMobile
                ? { y: '100%', opacity: 0.8 }
                : { opacity: 0, scale: 0.92, y: 16 }
            }
            animate={
              isMobile
                ? { y: 0, opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              isMobile
                ? { y: '105%', opacity: 0.6 }
                : { opacity: 0, scale: 0.94, y: 12 }
            }
            transition={{
              type: 'spring',
              stiffness: isMobile ? 370 : 430,
              damping: isMobile ? 34 : 30,
              mass: 0.78,
            }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 400 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 95 || info.velocity.y > 420) {
                hapticPulse(6);
                onClose();
              }
            }}
          >
            {/* Header & Drag handle di mobile */}
            <div
              onPointerDown={(e) => {
                if (isMobile && !(e.target as HTMLElement).closest('button')) {
                  dragControls.start(e);
                }
              }}
              className="spring-modal-header relative px-5 pt-4 md:pt-3.5 pb-3.5 border-b border-[#e4e8e6] bg-[#f0fdf4]/85 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 select-none touch-none"
            >
              {isMobile && (
                <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-10 h-1.5 rounded-full bg-slate-300" />
              )}
              <h3 className="font-extrabold text-[1.02rem] text-[#0f172a] tracking-tight truncate">
                {title}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                {headerActions}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={onClose}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200/80 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Body */}
            <div className={`spring-modal-body p-5 overflow-y-auto overscroll-contain flex-1 ${bodyClassName}`}>
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="spring-modal-footer px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] md:pb-3.5 border-t border-[#e4e8e6] bg-[#f8faf9] flex items-center justify-end gap-2.5 flex-wrap shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
};

/* ==========================================================================
   2. SPRING POPOVER MENU (Menu Cepat & Opsi Nota)
   ========================================================================== */
export interface PopoverItem {
  label: string;
  badge?: string | number;
  badgeTone?: 'green' | 'blue' | 'amber' | 'slate';
  danger?: boolean;
  dividerBefore?: boolean;
  onClick: () => void;
}

interface SpringPopoverProps {
  open: boolean;
  onClose: () => void;
  trigger: React.ReactNode;
  items: PopoverItem[];
  align?: 'right' | 'left';
}

export const SpringPopover: React.FC<SpringPopoverProps> = ({
  open,
  onClose,
  trigger,
  items,
  align = 'right',
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open, onClose]);

  const badgeClass = (tone?: PopoverItem['badgeTone']) => {
    if (tone === 'blue') return 'bg-[#f0fdfa] text-[#0d9488]';
    if (tone === 'amber') return 'bg-[#fffbeb] text-[#d97706]';
    if (tone === 'slate') return 'bg-slate-100 text-slate-600';
    return 'bg-[#dcfce7] text-[#14532d]';
  };

  return (
    <div ref={wrapRef} className="relative inline-block">
      {trigger}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: -6 }}
            transition={{ type: 'spring', stiffness: 480, damping: 30, mass: 0.7 }}
            style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
            className={`absolute top-[calc(100%+8px)] ${
              align === 'right' ? 'right-0' : 'left-0'
            } min-w-[244px] max-w-[calc(100vw-24px)] bg-white/95 backdrop-blur-xl border border-[#e4e8e6] rounded-[18px] shadow-[0_20px_48px_rgba(15,23,42,0.18)] p-1.5 z-75 flex flex-col gap-0.5`}
          >
            {items.map((item, idx) => (
              <React.Fragment key={item.label}>
                {item.dividerBefore && <div className="h-px bg-[#e4e8e6] my-1 mx-2" />}
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.02, duration: 0.16 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    hapticPulse(6);
                    onClose();
                    item.onClick();
                  }}
                  className={`flex items-center justify-between gap-3 w-full px-3 py-2.5 rounded-xl text-[0.85rem] font-semibold text-left transition-colors cursor-pointer ${
                    item.danger
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-slate-800 hover:bg-[#f0fdf4] hover:text-[#14532d]'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[0.7rem] font-bold px-2 py-0.5 rounded-full shrink-0 ${badgeClass(
                        item.badgeTone
                      )}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </motion.button>
              </React.Fragment>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ==========================================================================
   3. iOS CONFIRM DIALOG
   ========================================================================== */
export interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  okLabel?: string;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<{
  state: ConfirmState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  useEffect(() => {
    if (!state?.open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [state?.open, onClose]);

  const dialogContent = (
    <AnimatePresence>
      {state?.open && (
        <motion.div
          className="fixed inset-0 z-300 bg-slate-900/40 backdrop-blur-[6px] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            className="w-full max-w-[330px] bg-white/95 backdrop-blur-2xl rounded-[22px] shadow-[0_24px_60px_rgba(15,23,42,0.28)] overflow-hidden text-center"
          >
            <div className="px-5 pt-5 pb-4">
              <div className="font-extrabold text-[1.04rem] text-slate-900">{state.title}</div>
              <div className="text-[0.84rem] text-slate-500 mt-1.5 leading-relaxed">
                {state.message}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 px-3.5 pb-3.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
              >
                Batal
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  hapticPulse(12);
                  onClose();
                  state.onConfirm();
                }}
                className="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-sm cursor-pointer"
              >
                {state.okLabel || 'OK'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(dialogContent, document.body);
};

/* ==========================================================================
   4. TEXT PROMPT DIALOG (Kategori Baru, dll.)
   ========================================================================== */
export const TextPromptDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  defaultValue?: string;
  placeholder?: string;
  onClose: () => void;
  onSubmit: (value: string) => void;
}> = ({ open, title, description, defaultValue = '', placeholder = '', onClose, onSubmit }) => {
  const [val, setVal] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setVal(defaultValue);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open, defaultValue]);

  const promptContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-300 bg-slate-900/40 backdrop-blur-[6px] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.form
            onSubmit={(e) => {
              e.preventDefault();
              onClose();
              onSubmit(val);
            }}
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 440, damping: 28 }}
            className="w-full max-w-[360px] bg-white rounded-[22px] shadow-[0_24px_60px_rgba(15,23,42,0.28)] overflow-hidden text-center"
          >
            <div className="px-5 pt-5 pb-4">
              <div className="font-extrabold text-[1.02rem] text-slate-900">{title}</div>
              <div className="text-[0.82rem] text-slate-500 mt-1 mb-3">{description}</div>
              <input
                ref={inputRef}
                type="text"
                maxLength={40}
                required
                placeholder={placeholder}
                value={val}
                onChange={(e) => setVal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5d0] text-center font-medium text-slate-900 focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 px-3.5 pb-3.5">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(promptContent, document.body);
};

/* ==========================================================================
   5. SELECT SHEET (Bottom Sheet di mobile, Floating Picker di desktop)
   ========================================================================== */
export interface SelectOption {
  value: string;
  label: string;
}

interface SelectSheetProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  title?: string;
  placeholder?: string;
  className?: string;
  searchableThreshold?: number;
}

export const SelectSheet: React.FC<SelectSheetProps> = ({
  value,
  onChange,
  options,
  title = 'Pilih',
  placeholder = 'Pilih opsi',
  className = '',
  searchableThreshold = 7,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const searchRef = useRef<HTMLInputElement>(null);

  const activeOption = options.find((o) => o.value === value) || options[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      if (options.length > searchableThreshold && !isMobile) {
        setTimeout(() => searchRef.current?.focus(), 80);
      }
    }
  }, [open, options.length, searchableThreshold, isMobile]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex items-center justify-between gap-2 text-left bg-white border border-[#cbd5d0] hover:border-[#14532d]/50 rounded-[10px] px-3 py-2 w-full font-medium min-h-[42px] text-[0.9rem] transition-colors cursor-pointer ${className}`}
      >
        <span
          className={`truncate ${
            !activeOption || activeOption.value === '' ? 'text-slate-400' : 'text-slate-900'
          }`}
        >
          {activeOption ? activeOption.label : placeholder}
        </span>
        <SheetSelectChevIcon size={16} className="text-slate-500 shrink-0" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
          <motion.div
            className="fixed inset-0 z-400 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-[7px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className="w-full sm:w-[400px] max-h-[78dvh] sm:max-h-[70dvh] flex flex-col bg-white/97 rounded-t-[26px] sm:rounded-[22px] shadow-[0_-12px_40px_rgba(15,23,42,0.2)] sm:shadow-[0_24px_60px_rgba(15,23,42,0.28)] pb-[env(safe-area-inset-bottom,0px)] overflow-hidden"
              initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.93, y: 12 }}
              animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
              exit={isMobile ? { y: '105%' } : { opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 390, damping: 32, mass: 0.8 }}
              drag={isMobile ? 'y' : false}
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 320 }}
              dragElastic={{ top: 0.04, bottom: 0.5 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 85 || info.velocity.y > 400) setOpen(false);
              }}
            >
              <div
                onPointerDown={(e) => {
                  if (isMobile && !(e.target as HTMLElement).closest('button')) {
                    dragControls.start(e);
                  }
                }}
                className="flex flex-col shrink-0 select-none touch-none"
              >
                <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 mx-auto mt-2.5 mb-1" />
                <div className="flex items-center justify-between px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-[0.9rem] font-bold text-[#14532d] px-1 py-1 min-w-[54px] text-left cursor-pointer"
                  >
                    Tutup
                  </button>
                  <h3 className="text-[1rem] font-extrabold text-slate-900 text-center flex-1 truncate">
                    {title}
                  </h3>
                  <span className="min-w-[54px]" />
                </div>
              </div>

              {options.length > searchableThreshold && (
                <div className="mx-3.5 mb-2.5 flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-2 shrink-0">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari pilihan..."
                    className="w-full bg-transparent text-[0.95rem] focus:outline-none"
                  />
                </div>
              )}

              <div className="overflow-y-auto overscroll-contain px-3.5 pb-4">
                {filtered.length === 0 ? (
                  <div className="py-8 text-center text-sm text-slate-400">Tidak ditemukan</div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                    {filtered.map((opt, idx) => {
                      const selected = opt.value === value;
                      return (
                        <motion.button
                          key={opt.value}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(idx, 10) * 0.015, duration: 0.18 }}
                          onClick={() => {
                            hapticPulse(6);
                            onChange(opt.value);
                            setOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2.5 w-full min-h-[50px] px-4 py-2.5 text-left text-[0.94rem] transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#f0fdf4] text-[#14532d] font-bold'
                              : opt.value === ''
                              ? 'text-slate-400 hover:bg-slate-50'
                              : 'text-slate-800 hover:bg-slate-50 font-medium'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {selected && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                            >
                              <SheetCheckIcon size={20} className="text-[#14532d] shrink-0" />
                            </motion.span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

/* ==========================================================================
   6. DATE PICKER POPUP (Kalender interaktif ala iOS)
   ========================================================================== */
const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const DOW_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDateButton(val: string): string | null {
  if (!val) return null;
  const [y, m, d] = val.split('-').map(Number);
  if (!y || !m || !d) return null;
  return `${d} ${MONTHS_ID[m - 1].slice(0, 3)} ${y}`;
}

export const DatePickerSheet: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder = 'Pilih tanggal' }) => {
  const [open, setOpen] = useState(false);
  const today = new Date();
  const initialDate = value ? new Date(`${value}T00:00:00`) : today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [dir, setDir] = useState(1);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (open) {
      const base = value ? new Date(`${value}T00:00:00`) : new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
    }
  }, [open, value]);

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells: { iso: string; day: number; muted: boolean }[] = [];

    for (let i = 0; i < offset; i++) {
      const d = new Date(viewYear, viewMonth - 1, prevDays - offset + i + 1);
      cells.push({ iso: toIsoDate(d), day: d.getDate(), muted: true });
    }
    for (let n = 1; n <= daysInMonth; n++) {
      const d = new Date(viewYear, viewMonth, n);
      cells.push({ iso: toIsoDate(d), day: n, muted: false });
    }
    const tail = (7 - ((offset + daysInMonth) % 7)) % 7;
    for (let i = 1; i <= tail; i++) {
      const d = new Date(viewYear, viewMonth + 1, i);
      cells.push({ iso: toIsoDate(d), day: i, muted: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    setDir(delta);
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y--;
    }
    if (m > 11) {
      m = 0;
      y++;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const formattedLabel = formatDateButton(value);
  const todayIso = toIsoDate(today);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-between gap-2.5 min-w-[165px] bg-white border border-[#cbd5d0] hover:border-[#14532d]/60 rounded-[10px] px-3 py-2 min-h-[40px] text-[0.88rem] font-medium cursor-pointer transition-colors"
      >
        <span className={formattedLabel ? 'text-slate-900' : 'text-slate-400'}>
          {formattedLabel || placeholder}
        </span>
        <SheetCalendarIcon size={18} className="text-[#14532d] shrink-0" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
          <motion.div
            className="fixed inset-0 z-400 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-[7px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Pilih Tanggal"
              className="w-full sm:w-[375px] bg-white/97 rounded-t-[26px] sm:rounded-[22px] shadow-[0_-12px_40px_rgba(15,23,42,0.2)] sm:shadow-[0_24px_60px_rgba(15,23,42,0.28)] pb-[env(safe-area-inset-bottom,0px)] overflow-hidden"
              initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.93, y: 12 }}
              animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
              exit={isMobile ? { y: '105%' } : { opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 390, damping: 32 }}
            >
              <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 mx-auto mt-2.5" />
              <div className="flex items-center justify-between px-4 pt-3 pb-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-[0.9rem] font-bold text-[#14532d] min-w-[54px] text-left cursor-pointer"
                >
                  Tutup
                </button>
                <h3 className="text-[1rem] font-extrabold text-slate-900">Pilih Tanggal</h3>
                <span className="min-w-[54px]" />
              </div>

              <div className="px-4 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-[#dcfce7] text-[#14532d] font-extrabold text-lg cursor-pointer transition-colors"
                    aria-label="Bulan sebelumnya"
                  >
                    ‹
                  </button>
                  <b className="text-[0.95rem] font-extrabold text-slate-900">
                    {MONTHS_ID[viewMonth]} {viewYear}
                  </b>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-[#dcfce7] text-[#14532d] font-extrabold text-lg cursor-pointer transition-colors"
                    aria-label="Bulan berikutnya"
                  >
                    ›
                  </button>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${viewYear}-${viewMonth}`}
                    initial={{ opacity: 0, x: dir * 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -dir * 18 }}
                    transition={{ duration: 0.16 }}
                    className="grid grid-cols-7 gap-1"
                  >
                    {DOW_ID.map((d) => (
                      <div
                        key={d}
                        className="text-[11px] font-bold text-slate-400 text-center py-1"
                      >
                        {d}
                      </div>
                    ))}
                    {calendarCells.map((cell) => {
                      const isSelected = cell.iso === value;
                      const isToday = cell.iso === todayIso;
                      return (
                        <motion.button
                          key={cell.iso}
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => {
                            hapticPulse(6);
                            onChange(cell.iso);
                            setOpen(false);
                          }}
                          className={`aspect-square rounded-xl text-[0.86rem] font-semibold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#14532d] text-white shadow-[0_4px_12px_rgba(20,83,45,0.3)]'
                              : isToday
                              ? 'ring-2 ring-inset ring-[#86efac] text-[#14532d] hover:bg-[#dcfce7]'
                              : cell.muted
                              ? 'text-slate-300 hover:bg-slate-100'
                              : 'text-slate-800 hover:bg-[#dcfce7]'
                          }`}
                        >
                          {cell.day}
                        </motion.button>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                  >
                    Semua tanggal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(todayIso);
                      setOpen(false);
                    }}
                    className="py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
                  >
                    Hari ini
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

/* ==========================================================================
   7. TOAST STACK (Top-Center iOS Card Toast + Swipe-Up to Dismiss)
   ========================================================================== */
export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  const stack = (
    <div className="toast-stack-portal fixed top-[calc(env(safe-area-inset-top,0px)+0.8rem)] left-1/2 -translate-x-1/2 w-[min(92vw,420px)] z-500 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const bg =
            t.type === 'error'
              ? 'bg-[#b91c1c] border-[#991b1b]'
              : t.type === 'warning'
              ? 'bg-[#d97706] border-[#b45309]'
              : 'bg-[#14532d] border-[#166534]';
          const icon = t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : '!';

          return (
            <motion.div
              key={t.id}
              layout
              role={t.type === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: -22, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30 }}
              drag="y"
              dragConstraints={{ top: -80, bottom: 0 }}
              dragElastic={0.2}
              onDragEnd={(_, info) => {
                if (info.offset.y < -24) onDismiss(t.id);
              }}
              className={`pointer-events-auto flex items-start gap-3 px-3.5 py-3 rounded-[18px] text-white border shadow-[0_12px_30px_rgba(15,23,42,0.25)] font-semibold text-[0.86rem] cursor-grab active:cursor-grabbing ${bg}`}
            >
              <span className="shrink-0 w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[11px] font-extrabold mt-0.5">
                {icon}
              </span>
              <span className="flex-1 min-w-0 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                aria-label="Tutup notifikasi"
                className="shrink-0 opacity-75 hover:opacity-100 px-1 text-base leading-none cursor-pointer"
              >
                ×
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(stack, document.body);
};

/* ==========================================================================
   8. ANIMATED RP NUMBER (Angka total menghitung naik/turun mulus)
   ========================================================================== */
export const AnimatedRp: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;
    prevRef.current = to;
    setBump(true);
    const bumpTimer = setTimeout(() => setBump(false), 320);

    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 340);
      const eased = 1 - Math.pow(1 - k, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (k < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(bumpTimer);
    };
  }, [value]);

  return (
    <span
      className={`inline-block tabular-nums transition-transform duration-200 ${
        bump ? 'scale-105' : 'scale-100'
      } ${className}`}
    >
      {'Rp ' + Math.round(display).toLocaleString('id-ID')}
    </span>
  );
};
