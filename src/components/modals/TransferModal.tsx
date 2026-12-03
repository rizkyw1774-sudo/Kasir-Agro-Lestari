import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Product, StockInRecord } from '../../types/pos';
import {
  AgroSku,
  buildAgroCsv,
  type ParsedCatalogPayload,
  type ParsedTransferPayload,
  parseTransferOrCatalogFile,
} from '../../utils/agroCsv';
import { downloadFile, formatNumber } from '../../utils/format';
import { SpringModal } from '../ui/MotionPrimitives';

export type TransferTab = 'send' | 'recv' | 'cat';

interface TransferModalProps {
  open: boolean;
  initialTab: TransferTab;
  onClose: () => void;
  products: Product[];
  stockIn: StockInRecord[];
  onApplyStockDelta: (productId: string, delta: number, note: string) => Promise<void>;
  onUpsertProductFromSync: (
    productId: string | null,
    data: Partial<Product>
  ) => Promise<void>;
  onCompleteRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

const TABS: { id: TransferTab; label: string }[] = [
  { id: 'send', label: 'Retur ke Gudang' },
  { id: 'recv', label: 'Terima dari Gudang' },
  { id: 'cat', label: 'Sinkron Barang' },
];

const norm = (s: string | undefined) => String(s || '').trim().toLowerCase();

export const TransferModal: React.FC<TransferModalProps> = ({
  open,
  initialTab,
  onClose,
  products,
  stockIn,
  onApplyStockDelta,
  onUpsertProductFromSync,
  onCompleteRefresh,
  onToast,
}) => {
  const [tab, setTab] = useState<TransferTab>(initialTab);
  const [sendView, setSendView] = useState<'pick' | 'review' | 'done'>('pick');
  const [selQty, setSelQty] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [lastSend, setLastSend] = useState<{
    id: string;
    file: string;
    name: string;
    items: { sku: string; name: string; unit: string; qty: number }[];
  } | null>(null);

  const [recvParsed, setRecvParsed] = useState<{
    err?: string;
    id?: string;
    from?: string;
    ok?: { sku: string; name: string; unit: string; qty: number; p: Product }[];
    miss?: { sku: string; name: string; unit: string; qty: number }[];
  } | null>(null);
  const [recvDone, setRecvDone] = useState<{ id: string; n: number } | null>(null);

  const [catParsed, setCatParsed] = useState<{
    err?: string;
    rows?: {
      kind: 'new' | 'chg';
      it: {
        sku: string;
        name: string;
        category: string;
        unit: string;
        cost: number | null;
        price: number | null;
        minStock: number | null;
        autoSku?: boolean;
      };
      m?: Product;
      ch?: { k: keyof Product; l: string; a: string; b: string | number; g: 'sku' | 'price' | 'info' }[];
    }[];
    same?: number;
  } | null>(null);
  const [catChk, setCatChk] = useState<Record<number, boolean>>({});
  const [optPrice, setOptPrice] = useState(true);
  const [optInfo, setOptInfo] = useState(true);
  const [catDone, setCatDone] = useState<{ n: number; u: number; sku?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSendView('pick');
      setSelQty({});
      setSearch('');
      setLastSend(null);
      setRecvParsed(null);
      setRecvDone(null);
      setCatParsed(null);
      setCatChk({});
      setOptPrice(true);
      setOptInfo(true);
      setCatDone(null);
      setBusy(false);
    }
  }, [open, initialTab]);

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.name.localeCompare(b.name)),
    [products]
  );

  const filteredSendProducts = useMemo(() => {
    const q = norm(search);
    if (!q) return sortedProducts;
    return sortedProducts.filter(
      (p) => norm(p.name).includes(q) || norm(p.sku).includes(q)
    );
  }, [sortedProducts, search]);

  const selectedItems = useMemo(
    () =>
      sortedProducts
        .filter((p) => (selQty[p.id] || 0) > 0)
        .map((p) => ({ p, qty: selQty[p.id] })),
    [sortedProducts, selQty]
  );

  const isTransferDone = (id: string) =>
    stockIn.some((s) => String(s.supplier || '').includes(`[${id}]`));

  const handleConfirmSend = async () => {
    if (busy || selectedItems.length === 0) return;
    setBusy(true);
    try {
      const id = `TRF-K-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      const list = selectedItems.map(({ p, qty }) => ({
        sku: p.sku || '',
        name: p.name,
        unit: p.unit || 'Pcs',
        qty,
      }));
      for (const { p, qty } of selectedItems) {
        await onApplyStockDelta(p.id, -qty, `Transfer ke Gudang [${id}]`);
      }
      const csv = buildAgroCsv([
        ['#AGRO-TRANSFER', id, 'kasir', new Date().toISOString()],
        ['SKU', 'Nama Barang', 'Satuan', 'Jumlah'],
        ...list.map((i) => [i.sku, i.name, i.unit, i.qty]),
      ]);
      const filename = `${id}.csv`;
      setLastSend({ id, file: csv, name: filename, items: list });
      setSelQty({});
      setSendView('done');
      downloadFile(filename, csv, 'text/csv;charset=utf-8');
      await onCompleteRefresh();
    } catch (e) {
      onToast('Gagal membuat transfer: ' + (e instanceof Error ? e.message : String(e)), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleReadRecvFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const d = parseTransferOrCatalogFile(String(reader.result)) as ParsedTransferPayload | null;
      if (!d || d.format !== 'agro-transfer-v1' || !Array.isArray(d.items)) {
        setRecvParsed({
          err: 'File tidak valid. Gunakan file transfer stok (.csv) dari aplikasi Gudang.',
        });
      } else if (d.from === 'kasir') {
        setRecvParsed({
          err: 'File ini dibuat oleh aplikasi ini sendiri, bukan dari Gudang.',
        });
      } else if (isTransferDone(d.id)) {
        setRecvParsed({
          err: `File ${d.id} sudah pernah diterima. Tidak diproses lagi agar stok tidak ganda.`,
        });
      } else {
        const ok: { sku: string; name: string; unit: string; qty: number; p: Product }[] = [];
        const miss: { sku: string; name: string; unit: string; qty: number }[] = [];
        d.items.forEach((it) => {
          const qty = Number(it.qty);
          if (!(qty > 0)) return;
          const p =
            products.find((x) => it.sku && norm(x.sku) === norm(it.sku)) ||
            products.find((x) => norm(x.name) === norm(it.name));
          if (p) ok.push({ ...it, qty, p });
          else miss.push(it);
        });
        setRecvParsed({ id: d.id, from: d.from, ok, miss });
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRecv = async () => {
    if (busy || !recvParsed?.ok?.length || !recvParsed.id) return;
    if (isTransferDone(recvParsed.id)) {
      onToast('File ini sudah pernah diterima', 'warning');
      return;
    }
    setBusy(true);
    try {
      for (const o of recvParsed.ok) {
        const sourceLabel =
          recvParsed.from === 'gudang' ? 'Transfer dari Gudang' : 'Impor CSV';
        await onApplyStockDelta(o.p.id, o.qty, `${sourceLabel} [${recvParsed.id}]`);
      }
      setRecvDone({ id: recvParsed.id, n: recvParsed.ok.length });
      setRecvParsed(null);
      await onCompleteRefresh();
    } catch (e) {
      onToast('Gagal menerima transfer: ' + (e instanceof Error ? e.message : String(e)), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCatalog = () => {
    if (products.length === 0) {
      onToast('Belum ada barang untuk dikirim', 'warning');
      return;
    }
    const items = [...products].sort(
      (a, b) =>
        String(a.sku || '').localeCompare(String(b.sku || '')) || a.name.localeCompare(b.name)
    );
    const csv = buildAgroCsv([
      ['#AGRO-KATALOG', '', 'kasir', new Date().toISOString()],
      ['SKU', 'Nama Barang', 'Kategori', 'Satuan', 'Harga Modal', 'Harga Jual', 'Stok Minimum'],
      ...items.map((i) => [
        i.sku || '',
        i.name,
        i.category || '',
        i.unit || '',
        Number(i.cost) || 0,
        Number(i.price) || 0,
        Number(i.minStock) || 0,
      ]),
    ]);
    downloadFile(
      `KATALOG-KASIR-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    onToast(`Katalog ${items.length} barang diunduh (CSV)`);
  };

  const handleExportTemplate = () => {
    const csv = buildAgroCsv([
      ['SKU', 'Nama Barang', 'Kategori', 'Satuan', 'Harga Modal', 'Harga Jual', 'Stok Minimum'],
      ['', '(contoh, hapus baris ini) Pupuk NPK 16-16-16 1 Kg', 'Pupuk', 'Kg', 12000, 15000, 10],
    ]);
    downloadFile('TEMPLATE-KATALOG.csv', csv, 'text/csv;charset=utf-8');
    onToast('Template diunduh. SKU boleh dikosongkan, akan terisi otomatis.');
  };

  const handleFillAutoSku = async () => {
    const missing = products.filter((p) => !p.sku);
    if (busy || missing.length === 0) return;
    setBusy(true);
    try {
      const used = products.map((p) => p.sku);
      let count = 0;
      for (const m of missing) {
        const nextSku = AgroSku.next(m.category, used);
        used.push(nextSku);
        await onUpsertProductFromSync(m.id, { sku: nextSku });
        count++;
      }
      setCatDone({ n: 0, u: count, sku: true });
      await onCompleteRefresh();
    } catch (e) {
      onToast('Gagal mengisi SKU: ' + (e instanceof Error ? e.message : String(e)), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleReadCatFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const d = parseTransferOrCatalogFile(String(reader.result)) as ParsedCatalogPayload | null;
      if (!d || d.format !== 'agro-catalog-v1' || !Array.isArray(d.items)) {
        setCatParsed({
          err: 'File tidak valid. Gunakan file katalog (.csv) dari aplikasi Gudang.',
        });
        return;
      }
      if (d.from === 'kasir') {
        setCatParsed({
          err: 'File ini dibuat oleh aplikasi ini sendiri, bukan dari Gudang.',
        });
        return;
      }

      const reserved = d.items.map((r) => String(r.sku || '').trim()).filter(Boolean);
      const rows: NonNullable<typeof catParsed>['rows'] = [];
      let same = 0;

      d.items.forEach((raw) => {
        const it = {
          sku: String(raw.sku || '').trim(),
          name: String(raw.name || '').trim(),
          category: String(raw.category || '').trim(),
          unit: String(raw.unit || '').trim(),
          cost: raw.cost == null ? null : Number(raw.cost) || 0,
          price: raw.price == null ? null : Number(raw.price) || 0,
          minStock: raw.minStock == null ? null : Number(raw.minStock) || 0,
          autoSku: false,
        };
        if (!it.name) return;

        const m =
          products.find((x) => it.sku && norm(x.sku) === norm(it.sku)) ||
          products.find((x) => norm(x.name) === norm(it.name));

        if (!m) {
          if (!it.sku) {
            it.sku = AgroSku.next(
              it.category,
              products.map((x) => x.sku).concat(reserved)
            );
            it.autoSku = true;
            reserved.push(it.sku);
          }
          rows.push({ kind: 'new', it });
          return;
        }

        const ch: NonNullable<NonNullable<typeof rows>[number]['ch']> = [];
        if (!m.sku && it.sku) {
          ch.push({ k: 'sku', l: 'SKU', a: '(kosong)', b: it.sku, g: 'sku' });
        }
        if (it.cost != null && Number(m.cost) !== it.cost) {
          ch.push({
            k: 'cost',
            l: 'Harga modal',
            a: formatNumber(m.cost),
            b: formatNumber(it.cost),
            g: 'price',
          });
        }
        if (it.price != null && Number(m.price) !== it.price) {
          ch.push({
            k: 'price',
            l: 'Harga jual',
            a: formatNumber(m.price),
            b: formatNumber(it.price),
            g: 'price',
          });
        }
        (['name', 'category', 'unit', 'minStock'] as const).forEach((k) => {
          const labels = {
            name: 'Nama',
            category: 'Kategori',
            unit: 'Satuan',
            minStock: 'Stok minimum',
          };
          const a = k === 'minStock' ? Number(m.minStock) || 0 : String(m[k] || '').trim();
          if (it[k] != null && it[k] !== '' && it[k] !== a) {
            ch.push({
              k,
              l: labels[k],
              a: a === '' ? '(kosong)' : String(a),
              b: it[k]!,
              g: 'info',
            });
          }
        });
        if (ch.length) rows.push({ kind: 'chg', it, m, ch });
        else same++;
      });

      const initialChk: Record<number, boolean> = {};
      rows.forEach((_, idx) => {
        initialChk[idx] = true;
      });
      setCatChk(initialChk);
      setCatParsed({ rows, same });
    };
    reader.readAsText(file);
  };

  const getFilteredChanges = (
    ch: NonNullable<NonNullable<typeof catParsed>['rows']>[number]['ch']
  ) =>
    (ch || []).filter(
      (c) => c.g === 'sku' || (c.g === 'price' && optPrice) || (c.g === 'info' && optInfo)
    );

  const catTodo = useMemo(() => {
    if (!catParsed?.rows) return [];
    return catParsed.rows.filter(
      (r, idx) => catChk[idx] && (r.kind === 'new' || getFilteredChanges(r.ch).length > 0)
    );
  }, [catParsed, catChk, optPrice, optInfo]);

  const handleApplyCatSync = async () => {
    if (busy || catTodo.length === 0) return;
    setBusy(true);
    try {
      let n = 0;
      let u = 0;
      for (const r of catTodo) {
        if (r.kind === 'new') {
          await onUpsertProductFromSync(null, {
            name: r.it.name,
            category: r.it.category || 'Lainnya',
            sku: r.it.sku,
            unit: r.it.unit || 'Pcs',
            cost: r.it.cost || 0,
            price: r.it.price || 0,
            minStock: r.it.minStock || 5,
          });
          n++;
        } else if (r.m) {
          const patch: Record<string, unknown> = {};
          getFilteredChanges(r.ch).forEach((c) => {
            patch[c.k] = r.it[c.k as keyof typeof r.it];
          });
          await onUpsertProductFromSync(r.m.id, patch as Partial<Product>);
          u++;
        }
      }
      setCatDone({ n, u });
      setCatParsed(null);
      await onCompleteRefresh();
    } catch (e) {
      onToast('Gagal sinkron: ' + (e instanceof Error ? e.message : String(e)), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const noSkuProducts = products.filter((p) => !p.sku);

  const okCheckSvg = (
    <svg className="w-16 h-16 mx-auto mb-2 block" viewBox="0 0 52 52">
      <motion.circle
        cx="26"
        cy="26"
        r="24"
        fill="none"
        stroke="#14532d"
        strokeWidth="3"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
      <motion.path
        d="M15 27l8 8 15-17"
        fill="none"
        stroke="#14532d"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.3, ease: 'easeOut' }}
      />
    </svg>
  );

  // Footer per tab
  const renderFooter = () => {
    if (tab === 'send') {
      if (sendView === 'pick') {
        return (
          <div className="w-full">
            <div className="flex justify-between text-[0.82rem] mb-2">
              <span>
                <b className="text-[#14532d]">{selectedItems.length}</b> barang dipilih
              </span>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelQty({})}
                  className="text-red-600 font-bold cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={() => setSendView('review')}
              className="w-full py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-40 text-white font-bold text-[0.95rem] cursor-pointer"
            >
              Lanjut: Tinjau Transfer
            </button>
          </div>
        );
      }
      if (sendView === 'review') {
        return (
          <div className="flex gap-2 w-full">
            <button
              type="button"
              disabled={busy}
              onClick={() => setSendView('pick')}
              className="flex-1 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmSend}
              className="flex-2 py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
            >
              {busy ? 'Memproses...' : 'Konfirmasi & Buat File'}
            </button>
          </div>
        );
      }
      return (
        <div className="flex gap-2 w-full">
          <button
            type="button"
            onClick={() =>
              lastSend && downloadFile(lastSend.name, lastSend.file, 'text/csv;charset=utf-8')
            }
            className="flex-1 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer"
          >
            Unduh Ulang File
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Selesai
          </button>
        </div>
      );
    }

    if (tab === 'recv') {
      if (recvDone) {
        return (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Selesai
          </button>
        );
      }
      return (
        <button
          type="button"
          disabled={!recvParsed?.ok?.length || busy}
          onClick={handleConfirmRecv}
          className="w-full py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
        >
          {busy
            ? 'Memproses...'
            : recvParsed?.ok
            ? `Terima & Tambah Stok (${recvParsed.ok.length} barang)`
            : 'Terima & Tambah Stok'}
        </button>
      );
    }

    if (catDone) {
      return (
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
        >
          Selesai
        </button>
      );
    }
    return (
      <button
        type="button"
        disabled={catTodo.length === 0 || busy}
        onClick={handleApplyCatSync}
        className="w-full py-3 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
      >
        {busy
          ? 'Memproses...'
          : catTodo.length > 0
          ? `Terapkan Sinkron (${catTodo.length} barang)`
          : 'Terapkan Sinkron'}
      </button>
    );
  };

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      title="Transfer Stok & Sinkron Barang"
      footer={renderFooter()}
    >
      {/* Animated Sliding Pill Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-100 rounded-[14px] p-1 mb-4 relative">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={busy}
              onClick={() => {
                setTab(t.id);
                if (t.id === 'send') setSendView('pick');
              }}
              className={`relative z-10 py-2.5 px-1.5 rounded-[10px] font-bold text-[0.78rem] leading-tight transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="transferTabPill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-[#14532d] rounded-[10px] shadow-[0_3px_8px_rgba(20,83,45,0.3)] -z-10"
                />
              )}
              {t.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${tab}-${sendView}-${recvDone ? 'rdone' : 'r'}-${catDone ? 'cdone' : 'c'}`}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.18 }}
        >
          {/* TAB 1: RETUR KE GUDANG */}
          {tab === 'send' && sendView === 'pick' && (
            <div>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau SKU barang…"
                className="w-full px-3.5 py-2.5 border-[1.5px] border-slate-300 rounded-xl text-[0.92rem] focus:outline-none focus:border-[#14532d]"
              />
              <div className="text-xs text-slate-500 my-2.5">
                Ketuk barang atau isi jumlahnya. Bisa memilih banyak barang sekaligus.
              </div>
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                {filteredSendProducts.length === 0 ? (
                  <p className="text-slate-400 text-center py-6 text-sm">
                    Barang tidak ditemukan
                  </p>
                ) : (
                  filteredSendProducts.map((p) => {
                    const qty = selQty[p.id] || 0;
                    const off = p.stock <= 0;
                    const checked = qty > 0;
                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          if (off) return;
                          setSelQty((prev) => {
                            const next = { ...prev };
                            if (next[p.id] > 0) delete next[p.id];
                            else next[p.id] = 1;
                            return next;
                          });
                        }}
                        className={`flex items-center gap-2.5 p-2.5 border-[1.5px] rounded-[13px] select-none transition-all ${
                          checked
                            ? 'border-[#14532d] bg-[#f0fdf4]'
                            : 'border-slate-200 hover:border-[#86efac]'
                        } ${off ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-xs font-extrabold shrink-0 transition-all ${
                            checked
                              ? 'bg-[#14532d] border-[#14532d] text-white scale-110'
                              : 'border-slate-300 text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {p.sku || '-'} · Stok {formatNumber(p.stock)} {p.unit}
                          </div>
                        </div>
                        {off ? (
                          <span className="text-xs text-red-600 font-bold">Habis</span>
                        ) : (
                          <input
                            type="number"
                            min="0"
                            max={p.stock}
                            step="any"
                            placeholder="0"
                            value={qty || ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              let v = Number(e.target.value);
                              if (v > p.stock) {
                                v = p.stock;
                                onToast(
                                  `Stok ${p.name} hanya ${formatNumber(p.stock)}`,
                                  'warning'
                                );
                              }
                              setSelQty((prev) => {
                                const next = { ...prev };
                                if (v > 0) next[p.id] = v;
                                else delete next[p.id];
                                return next;
                              });
                            }}
                            className="w-20 p-2 border-[1.5px] border-slate-300 rounded-xl text-center text-sm font-bold tabular-nums focus:outline-none focus:border-[#14532d]"
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'send' && sendView === 'review' && (
            <div>
              <p className="text-xs text-slate-600 mb-3">
                Periksa kembali. Stok akan <b>langsung dikurangi</b> dan file transfer dibuat untuk
                Gudang.
              </p>
              <div className="divide-y divide-slate-100">
                {selectedItems.map(({ p, qty }) => (
                  <div key={p.id} className="flex justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        {p.sku || '-'} · stok {formatNumber(p.stock)} →{' '}
                        {formatNumber(p.stock - qty)}
                      </div>
                    </div>
                    <b className="whitespace-nowrap text-red-600 tabular-nums">
                      − {formatNumber(qty)} {p.unit}
                    </b>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'send' && sendView === 'done' && lastSend && (
            <div>
              <div className="text-center py-2">
                {okCheckSvg}
                <b className="text-slate-900">Transfer berhasil dibuat</b>
                <div className="text-xs text-slate-500 mt-1 mb-3">{lastSend.id}</div>
              </div>
              <div className="divide-y divide-slate-100 mb-3">
                {lastSend.items.map((i, k) => (
                  <div key={k} className="flex justify-between py-2 text-sm">
                    <span>{i.name}</span>
                    <b>
                      {formatNumber(i.qty)} {i.unit}
                    </b>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                Kirim file <b>{lastSend.name}</b> (CSV, bisa dibuka di Excel) ke Gudang, lalu
                terima lewat menu Transfer di sana.
              </p>
            </div>
          )}

          {/* TAB 2: TERIMA DARI GUDANG */}
          {tab === 'recv' &&
            (recvDone ? (
              <div className="text-center py-4">
                {okCheckSvg}
                <b className="text-slate-900">Transfer diterima</b>
                <div className="text-xs text-slate-500 mt-1">
                  {recvDone.id} · {recvDone.n} barang ditambahkan ke stok
                </div>
              </div>
            ) : (
              <div>
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={(e) => handleReadRecvFile(e.target.files?.[0])}
                  className="w-full px-3 py-2.5 border-[1.5px] border-slate-300 rounded-xl text-sm"
                />
                <div className="mt-3 text-sm">
                  {!recvParsed ? (
                    <p className="text-slate-400">
                      Pilih file transfer (.csv) dari Gudang.
                    </p>
                  ) : recvParsed.err ? (
                    <p className="text-red-600 font-semibold">{recvParsed.err}</p>
                  ) : (
                    <>
                      <p className="font-bold text-slate-900 mb-2">{recvParsed.id}</p>
                      <div className="divide-y divide-slate-100">
                        {recvParsed.ok?.map((o, idx) => (
                          <div key={idx} className="flex justify-between gap-2 py-2">
                            <div>
                              <div className="font-semibold">{o.p.name}</div>
                              <div className="text-xs text-slate-500">
                                stok {formatNumber(o.p.stock)} →{' '}
                                {formatNumber(o.p.stock + o.qty)}
                              </div>
                            </div>
                            <b className="text-[#14532d] whitespace-nowrap">
                              + {formatNumber(o.qty)} {o.p.unit}
                            </b>
                          </div>
                        ))}
                      </div>
                      {recvParsed.miss && recvParsed.miss.length > 0 && (
                        <div className="mt-3 text-amber-700 text-xs space-y-1">
                          <p className="font-bold">
                            Tidak ditemukan di aplikasi ini (dilewati). Sinkronkan barang lebih
                            dulu lewat tab Sinkron Barang:
                          </p>
                          {recvParsed.miss.map((m, idx) => (
                            <div key={idx}>
                              ⚠ [{m.sku}] {m.name} × {formatNumber(m.qty)}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

          {/* TAB 3: SINKRON BARANG */}
          {tab === 'cat' &&
            (catDone ? (
              <div className="text-center py-4">
                {okCheckSvg}
                <b className="text-slate-900">Sinkron barang selesai</b>
                <div className="text-xs text-slate-500 mt-1">
                  {catDone.sku
                    ? `${catDone.u} barang diberi SKU otomatis`
                    : `${catDone.n} barang baru ditambahkan (stok 0) · ${catDone.u} barang diperbarui`}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="border-[1.5px] border-slate-200 rounded-[14px] p-3.5">
                  <b className="text-sm text-slate-900">Kirim katalog ke Gudang</b>
                  <p className="text-xs text-slate-500 mt-1 mb-2.5">
                    Berisi SKU, nama, kategori, satuan, harga modal & jual, dan stok minimum.
                    Jumlah stok <b>tidak</b> ikut dikirim.
                  </p>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleExportCatalog}
                      className="w-full py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer"
                    >
                      Unduh Katalog CSV ({products.length} barang)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTemplate}
                      className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                    >
                      Unduh Template CSV (isi lewat Excel)
                    </button>
                  </div>
                </div>

                {noSkuProducts.length > 0 && (
                  <div className="border-[1.5px] border-slate-200 rounded-[14px] p-3.5">
                    <b className="text-sm text-slate-900">
                      {noSkuProducts.length} barang belum punya SKU
                    </b>
                    <p className="text-xs text-slate-500 mt-1 mb-2.5">
                      Isi otomatis sesuai kategori (contoh:{' '}
                      {AgroSku.next(
                        noSkuProducts[0].category,
                        products.map((x) => x.sku)
                      )}
                      ).
                    </p>
                    <button
                      type="button"
                      onClick={handleFillAutoSku}
                      className="w-full py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer"
                    >
                      Isi SKU Otomatis
                    </button>
                  </div>
                )}

                <div className="border-[1.5px] border-slate-200 rounded-[14px] p-3.5">
                  <b className="text-sm text-slate-900">Terima katalog dari Gudang</b>
                  <p className="text-xs text-slate-500 mt-1 mb-2.5">
                    Barang yang belum ada akan ditambahkan dengan stok 0. Barang yang sudah ada
                    bisa diperbarui datanya.
                  </p>
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    onChange={(e) => handleReadCatFile(e.target.files?.[0])}
                    className="w-full px-3 py-2 border-[1.5px] border-slate-300 rounded-xl text-sm"
                  />

                  {catParsed && (
                    <div className="mt-3 text-sm">
                      {catParsed.err ? (
                        <p className="text-red-600 font-semibold">{catParsed.err}</p>
                      ) : !catParsed.rows?.length ? (
                        <p className="text-slate-600">
                          ✅ Semua {catParsed.same} barang sudah sama. Tidak ada yang perlu
                          disinkronkan.
                        </p>
                      ) : (
                        <div>
                          <div className="flex flex-wrap gap-3 text-xs mb-2">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={optPrice}
                                onChange={(e) => setOptPrice(e.target.checked)}
                              />
                              Perbarui harga
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={optInfo}
                                onChange={(e) => setOptInfo(e.target.checked)}
                              />
                              Perbarui nama, kategori, satuan, stok min.
                            </label>
                          </div>

                          <label className="flex items-center gap-1.5 text-xs font-bold mb-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={catParsed.rows.every((_, idx) => catChk[idx])}
                              onChange={(e) => {
                                const next: Record<number, boolean> = {};
                                catParsed.rows?.forEach((_, idx) => {
                                  next[idx] = e.target.checked;
                                });
                                setCatChk(next);
                              }}
                            />
                            Pilih semua ({catParsed.rows.length})
                          </label>

                          <div className="space-y-2 max-h-[240px] overflow-y-auto">
                            {catParsed.rows.map((r, idx) => {
                              const uc = r.kind === 'chg' ? getFilteredChanges(r.ch) : [];
                              const checked = Boolean(catChk[idx]);
                              return (
                                <div
                                  key={idx}
                                  onClick={() =>
                                    setCatChk((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                  }
                                  className={`flex items-start gap-2.5 p-2.5 border-[1.5px] rounded-xl cursor-pointer transition-colors ${
                                    checked
                                      ? 'border-[#14532d] bg-[#f0fdf4]'
                                      : 'border-slate-200'
                                  } ${r.kind === 'chg' && uc.length === 0 ? 'opacity-45' : ''}`}
                                >
                                  <span
                                    className={`w-5 h-5 mt-0.5 rounded-full border-2 flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                      checked
                                        ? 'bg-[#14532d] border-[#14532d] text-white'
                                        : 'border-slate-300 text-transparent'
                                    }`}
                                  >
                                    ✓
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold text-slate-900">
                                      {r.it.name}
                                      <span
                                        className={`ml-1.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                                          r.kind === 'new'
                                            ? 'bg-[#dcfce7] text-[#166534]'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}
                                      >
                                        {r.kind === 'new' ? 'BARU' : 'BERUBAH'}
                                      </span>
                                    </div>
                                    <div className="text-xs text-slate-500">
                                      {r.it.sku || '-'}
                                      {r.it.autoSku && (
                                        <span className="text-amber-700"> (SKU otomatis)</span>
                                      )}
                                      {r.kind === 'new' &&
                                        ` · ${r.it.category} · modal ${formatNumber(
                                          r.it.cost || 0
                                        )} · jual ${formatNumber(r.it.price || 0)}`}
                                    </div>
                                    {r.kind === 'chg' &&
                                      (uc.length > 0 ? (
                                        uc.map((c, ci) => (
                                          <div key={ci} className="text-xs text-amber-800">
                                            {c.l}: {c.a} → <b>{c.b}</b>
                                          </div>
                                        ))
                                      ) : (
                                        <div className="text-xs text-slate-400">
                                          Dilewati sesuai pilihan di atas
                                        </div>
                                      ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
        </motion.div>
      </AnimatePresence>
    </SpringModal>
  );
};
