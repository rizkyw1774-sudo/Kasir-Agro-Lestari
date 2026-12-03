import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Sparkles, X } from 'lucide-react';
import type { CartItem, Customer, Product, StoreSettings } from '../../types/pos';
import { formatRp, hapticPulse } from '../../utils/format';
import { AgroCategoryIcon, ChevronDownIcon, SearchIcon } from '../AgroIcons';
import { AnimatedRp, SelectSheet, SpringPopover } from '../ui/MotionPrimitives';

interface PosViewProps {
  products: Product[];
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onProductClick: (product: Product) => void;
  onOpenQuickItem: () => void;
  onLoadSampleData: () => void;
  cart: CartItem[];
  customers: Customer[];
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  onOpenNewCustomer: () => void;
  cartNote: string;
  onCartNoteChange: (note: string) => void;
  activeSavedOrderLabel: string;
  cartDiscount: number;
  cartExtraFee: number;
  useTax: boolean;
  onToggleTax: (checked: boolean) => void;
  settings: StoreSettings;
  totals: {
    subtotal: number;
    discount: number;
    tax: number;
    extraFee: number;
    grandTotal: number;
  };
  onUpdateCartQty: (index: number, delta: number) => void;
  onPromptItemDiscount: (index: number) => void;
  onPromptCartDiscount: () => void;
  onPromptExtraFee: () => void;
  onPreviewWarehouseSlip: () => void;
  onConfirmClearCart: () => void;
  onOpenSaveOrder: () => void;
  onOpenCheckout: () => void;
  cartPanelRef: React.RefObject<HTMLDivElement | null>;
}

export const PosView: React.FC<PosViewProps> = ({
  products,
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  searchInputRef,
  onProductClick,
  onOpenQuickItem,
  onLoadSampleData,
  cart,
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onOpenNewCustomer,
  cartNote,
  onCartNoteChange,
  activeSavedOrderLabel,
  useTax,
  onToggleTax,
  settings,
  totals,
  onUpdateCartQty,
  onPromptItemDiscount,
  onPromptCartDiscount,
  onPromptExtraFee,
  onPreviewWarehouseSlip,
  onConfirmClearCart,
  onOpenSaveOrder,
  onOpenCheckout,
  cartPanelRef,
}) => {
  const [cartMenuOpen, setCartMenuOpen] = useState(false);
  const [cardAnimMap, setCardAnimMap] = useState<Record<string, 'pop' | 'shake'>>({});
  const [editingCartKey, setEditingCartKey] = useState<string | null>(null);
  const [editingQtyStr, setEditingQtyStr] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'Semua' || p.category === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.activeIngredient && p.activeIngredient.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const cartQtyByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((item) => {
      if (!item.isQuickItem) {
        map[item.productId] = (map[item.productId] || 0) + Number(item.qty || 0);
      }
    });
    return map;
  }, [cart]);

  const customerOptions = useMemo(
    () => [
      { value: '', label: 'Pelanggan Umum (Walk-in)' },
      ...customers.map((c) => ({
        value: c.id,
        label: `${c.name}${c.phone ? ` (${c.phone})` : ''}`,
      })),
    ],
    [customers]
  );

  const handleCardTap = (p: Product) => {
    hapticPulse(6);
    const kind = p.stock <= 0 ? 'shake' : 'pop';
    setCardAnimMap((prev) => ({ ...prev, [p.id]: kind }));
    setTimeout(() => {
      setCardAnimMap((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
    }, 360);
    onProductClick(p);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_415px] gap-4 lg:gap-5 items-start">
      {/* KIRI: PENCARIAN, KATEGORI & GRID PRODUK */}
      <div className="min-w-0 relative z-10">
        <div className="flex flex-wrap gap-2.5 mb-3.5">
          <div className="relative flex-1 min-w-[220px]">
            <SearchIcon
              size={16}
              className="text-[#14532d] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari produk atau bahan aktif…"
              autoComplete="off"
              className="w-full bg-white border border-[#cbd5d0] rounded-full pl-9 pr-10 py-2.5 text-[0.9rem] text-slate-900 focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15 transition-all"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <span className="ag-kbd hidden sm:inline-block absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                /
              </span>
            )}
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenQuickItem}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.86rem] shadow-[0_2px_8px_rgba(20,83,45,0.25)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Item Cepat</span>
          </motion.button>
        </div>

        {/* Kategori Pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-3">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <motion.button
                key={cat}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  hapticPulse(5);
                  onSelectCategory(cat);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[0.81rem] font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#14532d] text-white border-[#14532d] shadow-[0_3px_10px_rgba(20,83,45,0.24)]'
                    : 'bg-white text-slate-600 border-[#e4e8e6] hover:border-[#86efac] hover:text-[#14532d] hover:bg-[#f0fdf4]'
                }`}
              >
                {cat !== 'Semua' && <AgroCategoryIcon category={cat} size={14} />}
                <span>{cat}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Grid Produk */}
        {products.length === 0 ? (
          <div className="bg-white border border-[#e4e8e6] rounded-2xl p-8 text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#14532d] flex items-center justify-center mx-auto mb-3 border border-[#86efac]/60">
              <AgroCategoryIcon category="Benih" size={26} />
            </div>
            <h3 className="font-extrabold text-slate-900 text-base">
              Katalog Produk Pertanian Masih Kosong
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Tambahkan produk di menu <b>Produk, Repack & Stok</b>, gunakan{' '}
              <b>+ Item Cepat</b>, atau muat contoh katalog toko pertanian untuk mencoba fitur kasir.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Muat Contoh Produk Pertanian</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onOpenQuickItem}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
              >
                + Item Cepat
              </motion.button>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#e4e8e6] rounded-2xl p-8 text-center text-slate-500 text-sm">
            Produk tidak ditemukan. Gunakan kata kunci lain atau klik <b>+ Item Cepat</b> untuk
            penjualan eceran.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
            {filteredProducts.map((p) => {
              const minStok = Number(p.minStock ?? 5);
              const isOut = p.stock <= 0;
              const isLow = !isOut && p.stock <= minStok;
              const hasOptions =
                (p.variants && p.variants.length > 0) || (p.addons && p.addons.length > 0);
              const inCartQty = cartQtyByProduct[p.id] || 0;
              const anim = cardAnimMap[p.id];

              return (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleCardTap(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardTap(p);
                    }
                  }}
                  className={`group isolate bg-white border rounded-[14px] p-2.5 sm:p-3 flex flex-col justify-between cursor-pointer relative select-none shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(20,83,45,0.11)] hover:border-[#86efac] ${
                    inCartQty > 0 ? 'border-[#16a34a] ring-2 ring-[#16a34a]/15' : 'border-[#e4e8e6]'
                  } ${isOut ? 'opacity-60' : ''} ${
                    anim === 'pop' ? 'animate-tap-pop' : anim === 'shake' ? 'animate-shake' : ''
                  }`}
                >
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 z-2 pointer-events-none">
                    <span className="bg-white/95 text-[#166534] border border-[#86efac] text-[0.64rem] font-bold px-1.5 py-0.5 rounded-full min-w-0 truncate">
                      {p.category || 'Umum'}
                    </span>
                    <span
                      className={`text-[0.67rem] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                        isOut
                          ? 'bg-red-600 text-white'
                          : isLow
                          ? 'bg-[#fffbeb] text-[#d97706] border border-[#fde68a]'
                          : 'bg-[#dcfce7] text-[#166534]'
                      }`}
                    >
                      {isOut ? 'Habis' : `Stok: ${p.stock}`}
                    </span>
                  </div>

                  <div className="w-full h-[78px] sm:h-[94px] rounded-[10px] bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7] flex items-center justify-center mb-2 overflow-hidden text-[#14532d] border border-[#e5efe9] relative">
                    {p.imageBase64 ? (
                      <img
                        src={p.imageBase64}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <AgroCategoryIcon category={p.category} size={34} />
                    )}
                    {inCartQty > 0 && (
                      <span className="absolute bottom-1.5 right-1.5 bg-[#14532d] text-white text-[0.68rem] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                        {inCartQty} di nota
                      </span>
                    )}
                  </div>

                  <div className="font-bold text-[0.84rem] sm:text-[0.88rem] text-slate-900 mb-0.5 line-clamp-2 leading-snug">
                    {p.name}
                  </div>
                  <div className="text-[0.71rem] text-slate-500 mb-2 truncate">
                    {p.activeIngredient || 'Sarana Pertanian'}
                  </div>

                  <div className="flex items-center justify-between gap-1 mt-auto pt-1.5 border-t border-dashed border-[#e4e8e6]">
                    <span className="font-extrabold text-[#14532d] text-[0.88rem] tabular-nums">
                      {formatRp(p.price)}
                    </span>
                    <span className="text-[0.67rem] bg-[#f1f5f3] text-slate-600 px-1.5 py-0.5 rounded font-semibold shrink-0">
                      {p.unit || 'Pcs'}
                      {hasOptions ? ' +Opsi' : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* KANAN: PANEL NOTA PENJUALAN */}
      <div
        ref={cartPanelRef}
        id="cartPanel"
        className="bg-white border border-[#e4e8e6] rounded-[20px] shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col lg:sticky lg:top-[76px] lg:z-20 lg:max-h-[calc(100dvh-92px)]"
      >
        {/* Header Keranjang */}
        <div className="px-4 py-3.5 border-b border-[#e4e8e6] bg-[#f0fdf4] rounded-t-[20px] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="font-extrabold text-[0.96rem] text-[#166534]">Nota Penjualan</div>
            <div className="text-[0.74rem] text-slate-500 truncate">
              {activeSavedOrderLabel
                ? `Melanjutkan Bon: ${activeSavedOrderLabel}`
                : 'Transaksi Baru'}
            </div>
          </div>

          <SpringPopover
            open={cartMenuOpen}
            onClose={() => setCartMenuOpen(false)}
            trigger={
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setCartMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-white border border-[#cbd5d0] hover:border-[#86efac] hover:text-[#14532d] font-bold text-[0.8rem] text-slate-700 shadow-2xs cursor-pointer"
              >
                <span>Opsi</span>
                <ChevronDownIcon size={14} />
              </motion.button>
            }
            items={[
              {
                label: 'Slip Pengambilan Gudang',
                onClick: onPreviewWarehouseSlip,
              },
              {
                label: 'Atur Diskon Nota',
                onClick: onPromptCartDiscount,
              },
              {
                label: 'Tambah Ongkir / Packing',
                onClick: onPromptExtraFee,
              },
              {
                label: 'Kosongkan Keranjang',
                danger: true,
                dividerBefore: true,
                onClick: onConfirmClearCart,
              },
            ]}
          />
        </div>

        {/* Pelanggan & Catatan */}
        <div className="px-4 py-2.5 border-b border-[#e4e8e6] bg-slate-50/70 flex flex-col gap-2 shrink-0">
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <SelectSheet
                value={selectedCustomerId}
                onChange={onSelectCustomer}
                options={customerOptions}
                title="Pilih Pelanggan / Petani"
              />
            </div>
            <button
              type="button"
              onClick={onOpenNewCustomer}
              className="px-3 py-2 rounded-[10px] bg-white border border-[#cbd5d0] hover:bg-[#f0fdf4] hover:border-[#86efac] hover:text-[#14532d] font-bold text-[0.8rem] text-slate-700 shrink-0 cursor-pointer"
            >
              + Baru
            </button>
          </div>
          <input
            type="text"
            value={cartNote}
            onChange={(e) => onCartNoteChange(e.target.value)}
            placeholder="Catatan nota (opsional)"
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.86rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
          />
        </div>

        {/* List Item Keranjang */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-2 min-h-[140px] max-h-[45vh] lg:max-h-none">
          {cart.length === 0 ? (
            <div className="text-center text-slate-500 text-sm py-9 px-3">
              Belum ada sarana pertanian dipilih.
              <br />
              Klik produk atau gunakan <b>+ Item Cepat</b>.
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {cart.map((item, idx) => {
                const cartKey = `${item.productId}-${item.name}-${item.price}`;
                const lineTotal = Math.max(0, item.price * item.qty - (item.discount || 0));
                const isEditingQty = editingCartKey === cartKey;
                const commitQtyEdit = () => {
                  const parsed = parseFloat(editingQtyStr.replace(',', '.'));
                  setEditingCartKey(null);
                  if (!Number.isFinite(parsed) || parsed < 0) return;
                  const delta = Number((parsed - item.qty).toFixed(2));
                  if (delta !== 0) onUpdateCartQty(idx, delta);
                };

                return (
                  <motion.div
                    key={cartKey}
                    layout
                    initial={{ opacity: 0, x: 18, backgroundColor: '#dcfce7' }}
                    animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(255,255,255,0)' }}
                    exit={{ opacity: 0, x: -14, height: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="flex flex-col gap-1.5 py-2.5 px-1 -mx-1 rounded-lg border-b border-dashed border-[#e4e8e6] last:border-b-0"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[0.87rem] text-slate-900 leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[0.74rem] text-slate-500 tabular-nums">
                          {formatRp(item.price)} x {item.qty} {item.unit || 'Pcs'}
                          {item.discount > 0 && (
                            <span className="text-red-600 font-semibold">
                              {' '}
                              (Diskon -{formatRp(item.discount)})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="font-bold text-[0.9rem] text-slate-900 shrink-0 tabular-nums">
                        {formatRp(lineTotal)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#cbd5d0] rounded-full overflow-hidden bg-white">
                        <button
                          type="button"
                          onClick={() => {
                            hapticPulse(5);
                            onUpdateCartQty(idx, -1);
                          }}
                          className="w-7 h-7 flex items-center justify-center bg-[#f1f5f3] hover:bg-[#dcfce7] hover:text-[#14532d] font-bold cursor-pointer"
                        >
                          −
                        </button>
                        {isEditingQty ? (
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            inputMode="decimal"
                            autoFocus
                            value={editingQtyStr}
                            onChange={(e) => setEditingQtyStr(e.target.value)}
                            onBlur={commitQtyEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitQtyEdit();
                              } else if (e.key === 'Escape') {
                                setEditingCartKey(null);
                              }
                            }}
                            className="w-12 text-center font-bold text-[0.84rem] tabular-nums py-0.5 focus:outline-none bg-[#f0fdf4] text-[#14532d]"
                          />
                        ) : (
                          <button
                            type="button"
                            title="Ketuk untuk ubah jumlah"
                            onClick={() => {
                              setEditingCartKey(cartKey);
                              setEditingQtyStr(String(item.qty));
                            }}
                            className="px-2.5 h-7 font-bold text-[0.84rem] tabular-nums hover:bg-[#f0fdf4] hover:text-[#14532d] cursor-text"
                          >
                            {item.qty}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            hapticPulse(5);
                            onUpdateCartQty(idx, 1);
                          }}
                          className="w-7 h-7 flex items-center justify-center bg-[#f1f5f3] hover:bg-[#dcfce7] hover:text-[#14532d] font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPromptItemDiscount(idx)}
                        className="px-2.5 py-1 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-slate-600 text-[0.73rem] font-semibold cursor-pointer"
                      >
                        Diskon Item
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Ringkasan & Tombol Bayar */}
        <div className="px-4 py-3.5 bg-white border-t border-[#e4e8e6] rounded-b-[20px] shrink-0">
          <div className="flex justify-between items-center text-[0.83rem] text-slate-500 mb-1.5">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatRp(totals.subtotal)}
            </span>
          </div>

          <div className="flex justify-between items-center text-[0.83rem] text-slate-500 mb-1.5">
            <span className="flex items-center gap-1.5">
              <span>Diskon Nota</span>
              <button
                type="button"
                onClick={onPromptCartDiscount}
                className="px-2 py-0.5 rounded-full bg-[#fffbeb] text-[#d97706] border border-[#fde68a] text-[0.71rem] font-bold cursor-pointer hover:bg-amber-100"
              >
                Atur (Rp/%)
              </button>
            </span>
            <span className="text-red-600 font-semibold tabular-nums">
              - {formatRp(totals.discount)}
            </span>
          </div>

          <div className="flex justify-between items-center text-[0.83rem] text-slate-500 mb-1.5">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useTax}
                onChange={(e) => onToggleTax(e.target.checked)}
                className="ios-switch"
              />
              <span>PPN ({settings.taxRate}%)</span>
            </label>
            <span className="tabular-nums">{formatRp(totals.tax)}</span>
          </div>

          <div className="flex justify-between items-center text-[0.83rem] text-slate-500 mb-2">
            <span className="flex items-center gap-1.5">
              <span>Ongkir / Packing</span>
              <button
                type="button"
                onClick={onPromptExtraFee}
                className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-[0.71rem] font-bold cursor-pointer"
              >
                + Biaya
              </button>
            </span>
            <span className="tabular-nums">{formatRp(totals.extraFee)}</span>
          </div>

          <div className="flex justify-between items-center text-[1.12rem] font-extrabold text-slate-900 border-t border-[#cbd5d0] pt-2.5 mt-1.5 mb-3">
            <span>TOTAL BAYAR</span>
            <AnimatedRp value={totals.grandTotal} className="text-[#14532d]" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenSaveOrder}
              className="py-2.5 px-3 rounded-[12px] bg-[#fffbeb] hover:bg-amber-100 text-[#d97706] border border-[#fde68a] font-bold text-[0.85rem] cursor-pointer"
            >
              Bon / Bayar Nanti
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenCheckout}
              className="py-2.5 px-3 rounded-[12px] bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.85rem] shadow-[0_3px_10px_rgba(20,83,45,0.25)] cursor-pointer"
            >
              Bayar Sekarang
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};
