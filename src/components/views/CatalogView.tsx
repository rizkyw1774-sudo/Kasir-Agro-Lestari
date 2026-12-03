import React, { useMemo, useState } from 'react';
import type { CatalogTabId, Ingredient, Product, StockInRecord } from '../../types/pos';
import { formatDateTime, formatRp } from '../../utils/format';

interface CatalogViewProps {
  products: Product[];
  ingredients: Ingredient[];
  stockIn: StockInRecord[];
  onOpenProductModal: (product?: Product) => void;
  onDeleteProduct: (id: string) => void;
  onOpenRestockModal: () => void;
  onOpenTransferModal: (tab: 'send' | 'recv' | 'cat') => void;
  onImportProductsCsv: (file: File) => void;
  onExportProductsCsv: () => void;
  onOpenIngredientModal: (ing?: Ingredient) => void;
  onDeleteIngredient: (id: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  ingredients,
  stockIn,
  onOpenProductModal,
  onDeleteProduct,
  onOpenRestockModal,
  onOpenTransferModal,
  onImportProductsCsv,
  onExportProductsCsv,
  onOpenIngredientModal,
  onDeleteIngredient,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogTabId>('products');
  const [search, setSearch] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.activeIngredient && p.activeIngredient.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q))
    );
  }, [products, search]);

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#e4e8e6] mb-4 overflow-x-auto no-scrollbar">
        {[
          { id: 'products' as const, label: 'Katalog Sarana Pertanian' },
          { id: 'ingredients' as const, label: 'Stok Bahan Curah / Induk Repack' },
          { id: 'stockin' as const, label: 'Riwayat Kulakan / Stok Masuk' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 font-bold text-[0.88rem] whitespace-nowrap shrink-0 border-b-[2.5px] transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'text-[#14532d] border-[#14532d]'
                : 'text-slate-500 border-transparent hover:text-[#14532d]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRODUK */}
      {activeTab === 'products' && (
        <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama produk, bahan aktif, atau kode..."
              className="w-full sm:max-w-[300px] bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.88rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenRestockModal}
                className="px-3 py-2 rounded-xl bg-[#0d9488] hover:opacity-90 text-white font-bold text-[0.8rem] cursor-pointer"
              >
                + Stok Masuk (Kulakan)
              </button>
              <button
                type="button"
                onClick={() => onOpenTransferModal('recv')}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.8rem] cursor-pointer"
              >
                ⇄ Transfer / Sinkron
              </button>
              <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.8rem] cursor-pointer">
                Impor CSV
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportProductsCsv(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={onExportProductsCsv}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.8rem] cursor-pointer"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => onOpenProductModal()}
                className="px-3.5 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.8rem] shadow-xs cursor-pointer"
              >
                + Tambah Produk
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
            <table className="w-full border-collapse text-left text-[0.86rem] min-w-[740px]">
              <thead>
                <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
                  <th className="py-3 px-3.5 font-bold">Produk & Bahan Aktif</th>
                  <th className="py-3 px-3.5 font-bold">Kode</th>
                  <th className="py-3 px-3.5 font-bold">Kategori</th>
                  <th className="py-3 px-3.5 font-bold">Modal (HPP)</th>
                  <th className="py-3 px-3.5 font-bold">Harga Jual</th>
                  <th className="py-3 px-3.5 font-bold">Stok</th>
                  <th className="py-3 px-3.5 font-bold">Kemasan & Repack</th>
                  <th className="py-3 px-3.5 font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e8e6]">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-slate-500 py-8">
                      Belum ada produk pada katalog. Klik <b>+ Tambah Produk</b> atau impor CSV.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isLow = Number(p.stock) <= Number(p.minStock ?? 5);
                    const varCount = (p.variants || []).length;
                    const recCount = (p.recipe || []).length;
                    return (
                      <tr key={p.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-[0.75rem] text-slate-500">
                            {p.activeIngredient || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 font-mono-tabular text-[0.8rem]">
                          {p.sku || '-'}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] text-[0.73rem] font-bold">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 tabular-nums">{formatRp(p.cost)}</td>
                        <td className="py-3 px-3.5 font-bold text-[#14532d] tabular-nums">
                          {formatRp(p.price)}
                        </td>
                        <td className="py-3 px-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[0.73rem] font-bold ${
                              isLow
                                ? 'bg-[#fef2f2] text-red-600'
                                : 'bg-[#dcfce7] text-[#166534]'
                            }`}
                          >
                            {p.stock} {p.unit || 'Pcs'}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-[0.78rem] text-slate-500">
                          {varCount > 0 ? `${varCount} Varian ` : ''}
                          {recCount > 0 ? '• Repack Curah' : varCount === 0 ? '-' : ''}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenProductModal(p)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.78rem] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-[0.78rem] cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: BAHAN CURAH */}
      {activeTab === 'ingredients' && (
        <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <div>
              <h2 className="text-[1.02rem] font-extrabold text-slate-900">
                Stok Bahan Curah / Kemasan Induk (Untuk Produk Repack / Eceran)
              </h2>
              <p className="text-[0.82rem] text-slate-500">
                Contoh: Karung Pupuk NPK 50kg atau Kaleng Benih 500gr. Saat produk eceran/repack
                terjual, stok induk otomatis terpotong.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenIngredientModal()}
              className="px-3.5 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] cursor-pointer"
            >
              + Tambah Bahan Curah
            </button>
          </div>

          <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
            <table className="w-full border-collapse text-left text-[0.86rem] min-w-[600px]">
              <thead>
                <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
                  <th className="py-3 px-3.5 font-bold">Nama Bahan Curah / Kemasan Besar</th>
                  <th className="py-3 px-3.5 font-bold">Sisa Stok Curah</th>
                  <th className="py-3 px-3.5 font-bold">Satuan</th>
                  <th className="py-3 px-3.5 font-bold">Harga Beli / Satuan</th>
                  <th className="py-3 px-3.5 font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e8e6]">
                {ingredients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      Belum ada data bahan curah.
                    </td>
                  </tr>
                ) : (
                  ingredients.map((i) => (
                    <tr key={i.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                      <td className="py-3 px-3.5 font-semibold text-slate-900">{i.name}</td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[0.73rem] font-bold ${
                            i.stock <= 10
                              ? 'bg-[#fef2f2] text-red-600'
                              : 'bg-[#dcfce7] text-[#166534]'
                          }`}
                        >
                          {i.stock}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">{i.unit}</td>
                      <td className="py-3 px-3.5 tabular-nums">{formatRp(i.cost)}</td>
                      <td className="py-3 px-3.5">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenIngredientModal(i)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.78rem] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteIngredient(i.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-[0.78rem] cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RIWAYAT STOK MASUK */}
      {activeTab === 'stockin' && (
        <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <div>
              <h2 className="text-[1.02rem] font-extrabold text-slate-900">
                Riwayat Stok Masuk (Kulakan & Penerimaan Barang)
              </h2>
              <p className="text-[0.82rem] text-slate-500">
                Catatan penambahan stok barang beserta supplier dan pembaruan harga modal (HPP).
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRestockModal}
              className="px-3.5 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] cursor-pointer"
            >
              + Catat Stok Masuk
            </button>
          </div>

          <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
            <table className="w-full border-collapse text-left text-[0.86rem] min-w-[600px]">
              <thead>
                <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
                  <th className="py-3 px-3.5 font-bold">Tanggal</th>
                  <th className="py-3 px-3.5 font-bold">Produk</th>
                  <th className="py-3 px-3.5 font-bold">Jumlah Masuk</th>
                  <th className="py-3 px-3.5 font-bold">HPP Baru</th>
                  <th className="py-3 px-3.5 font-bold">Supplier / Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e8e6]">
                {stockIn.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-slate-500 py-8">
                      Belum ada riwayat stok masuk.
                    </td>
                  </tr>
                ) : (
                  stockIn.map((s) => (
                    <tr key={s.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {formatDateTime(s.createdAt)}
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-900">{s.productName}</td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] text-[0.73rem] font-bold">
                          +{s.qty}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 tabular-nums">{formatRp(s.newCost)}</td>
                      <td className="py-3 px-3.5 text-slate-600">{s.supplier}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
