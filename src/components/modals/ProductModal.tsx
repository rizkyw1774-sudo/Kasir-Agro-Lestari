import React, { useEffect, useMemo, useState } from 'react';
import type { Ingredient, Product, ProductRecipeItem } from '../../types/pos';
import { AgroSku } from '../../utils/agroCsv';
import { compressImageToBase64, variantPrice } from '../../utils/format';
import { SelectSheet, SpringModal } from '../ui/MotionPrimitives';

interface ProductModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: Product | null;
  categories: string[];
  existingSkus: (string | undefined)[];
  ingredients: Ingredient[];
  onRequestNewCategory: (cb: (newCat: string) => void) => void;
  onSave: (product: Product) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  open,
  onClose,
  editingProduct,
  categories,
  existingSkus,
  ingredients,
  onRequestNewCategory,
  onSave,
  onToast,
}) => {
  const [name, setName] = useState('');
  const [activeIngredient, setActiveIngredient] = useState('');
  const [category, setCategory] = useState('Benih & Bibit');
  const [sku, setSku] = useState('');
  const [skuAuto, setSkuAuto] = useState(false);
  const [unit, setUnit] = useState('Btl');
  const [cost, setCost] = useState('0');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('20');
  const [minStock, setMinStock] = useState('5');
  const [imageBase64, setImageBase64] = useState('');
  const [variantsStr, setVariantsStr] = useState('');
  const [addonsStr, setAddonsStr] = useState('');
  const [recipe, setRecipe] = useState<ProductRecipeItem[]>([]);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setActiveIngredient(editingProduct.activeIngredient || '');
      setCategory(editingProduct.category || 'Benih & Bibit');
      setSku(editingProduct.sku || '');
      setSkuAuto(false);
      setUnit(editingProduct.unit || 'Pcs');
      setCost(String(editingProduct.cost || 0));
      setPrice(String(editingProduct.price || 0));
      setStock(String(editingProduct.stock ?? 0));
      setMinStock(String(editingProduct.minStock ?? 5));
      setImageBase64(editingProduct.imageBase64 || '');
      setVariantsStr(
        (editingProduct.variants || [])
          .map((v) => `${v.name}:${variantPrice(v, editingProduct.price)}`)
          .join(', ')
      );
      setAddonsStr(
        (editingProduct.addons || []).map((a) => `${a.name}:${a.price}`).join(', ')
      );
      setRecipe(editingProduct.recipe ? [...editingProduct.recipe] : []);
    } else {
      const defCat = 'Benih & Bibit';
      setName('');
      setActiveIngredient('');
      setCategory(defCat);
      setSku(AgroSku.next(defCat, existingSkus));
      setSkuAuto(true);
      setUnit('Btl');
      setCost('0');
      setPrice('');
      setStock('20');
      setMinStock('5');
      setImageBase64('');
      setVariantsStr('');
      setAddonsStr('');
      setRecipe([]);
    }
  }, [open, editingProduct, existingSkus]);

  const categoryOptions = useMemo(() => {
    const base = categories.filter((c) => c !== 'Semua');
    if (category && !base.includes(category)) base.push(category);
    return [
      ...base.map((c) => ({ value: c, label: c })),
      { value: '__new__', label: '＋ Tambah kategori baru…' },
    ];
  }, [categories, category]);

  const handleCategoryChange = (val: string) => {
    if (val === '__new__') {
      onRequestNewCategory((created) => {
        setCategory(created);
        if ((!editingProduct || !sku.trim()) && (skuAuto || !sku.trim())) {
          setSku(AgroSku.next(created, existingSkus));
          setSkuAuto(true);
        }
      });
      return;
    }
    setCategory(val);
    if ((!editingProduct || !sku.trim()) && (skuAuto || !sku.trim())) {
      setSku(AgroSku.next(val, existingSkus));
      setSkuAuto(true);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file, 360, 0.72);
      setImageBase64(compressed);
      onToast('Foto produk dikompresi & siap disimpan');
    } catch {
      onToast('Gagal membaca foto produk', 'error');
    }
  };

  const addRecipeRow = () => {
    if (ingredients.length === 0) {
      onToast('Tambahkan bahan curah terlebih dahulu di tab Stok Bahan Curah', 'warning');
      return;
    }
    setRecipe((prev) => [...prev, { ingredientId: ingredients[0].id, qty: 1 }]);
  };

  const parsePairs = (str: string) => {
    if (!str.trim()) return [];
    const basePriceNum = Number(price) || 0;
    return str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((part) => {
        const [itemName, val] = part.split(':');
        const trimmedVal = (val || '').trim();
        return {
          name: (itemName || '').trim(),
          price: trimmedVal === '' ? basePriceNum : Number(trimmedVal) || 0,
        };
      });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const product: Product = {
      id: editingProduct?.id || 'ag_' + Date.now(),
      name: name.trim(),
      activeIngredient: activeIngredient.trim(),
      category,
      sku: sku.trim(),
      unit: unit.trim() || 'Pcs',
      cost: Number(cost) || 0,
      price: Number(price) || 0,
      stock: Number(stock) || 0,
      minStock: Number(minStock) || 5,
      imageBase64,
      variants: parsePairs(variantsStr),
      addons: parsePairs(addonsStr),
      recipe: recipe.filter((r) => r.ingredientId && r.qty > 0),
    };
    onSave(product);
    onClose();
  };

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingProduct ? 'Edit Produk Pertanian' : 'Tambah Produk Pertanian'}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="productForm"
            className="px-5 py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            Simpan Produk
          </button>
        </>
      }
    >
      <form id="productForm" onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Nama Produk Pertanian *
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Insektisida Decis 25 EC"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Bahan Aktif / Spesifikasi
            </label>
            <input
              type="text"
              placeholder="Contoh: Deltametrin 25 g/l / NPK 16-16-16"
              value={activeIngredient}
              onChange={(e) => setActiveIngredient(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Kategori Pertanian
            </label>
            <SelectSheet
              value={category}
              onChange={handleCategoryChange}
              options={categoryOptions}
              title="Kategori Pertanian"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Kode / SKU
            </label>
            <input
              type="text"
              placeholder="Otomatis sesuai kategori"
              value={sku}
              onChange={(e) => {
                setSku(e.target.value);
                setSkuAuto(false);
              }}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] font-mono-tabular focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
            {skuAuto && (
              <div className="text-[0.72rem] text-slate-500 mt-1">
                SKU terisi otomatis sesuai kategori. Boleh diubah manual.
              </div>
            )}
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Satuan Kemasan
            </label>
            <input
              type="text"
              placeholder="Bks / Btl / Krg / Pcs / Liter"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Harga Modal / HPP (Rp)
            </label>
            <input
              type="number"
              min="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Harga Jual (Rp) *
            </label>
            <input
              type="number"
              min="0"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Stok Saat Ini
            </label>
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Stok Minimum (Alert)
            </label>
            <input
              type="number"
              min="0"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Foto Produk (Otomatis dikompresi ringan)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.85rem]"
          />
          {imageBase64 && (
            <div className="mt-2 flex items-center gap-3">
              <img
                src={imageBase64}
                alt="Preview produk"
                className="h-14 w-14 object-cover rounded-lg border border-[#e4e8e6]"
              />
              <button
                type="button"
                onClick={() => setImageBase64('')}
                className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
              >
                Hapus Foto
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Varian Kemasan (Nama:Harga Jual, pisah koma)
            </label>
            <input
              type="text"
              placeholder="Contoh: 100ml:25000, 250ml:60000, 500ml:110000"
              value={variantsStr}
              onChange={(e) => setVariantsStr(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.88rem] focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Add-on / Paket Tambahan (Nama:Harga)
            </label>
            <input
              type="text"
              placeholder="Contoh: Perekat Perata:15000, Bubble Wrap:2000"
              value={addonsStr}
              onChange={(e) => setAddonsStr(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.88rem] focus:outline-none focus:border-[#14532d]"
            />
          </div>
        </div>

        <div className="bg-[#f0fdf4] p-3.5 rounded-xl border border-[#86efac]">
          <div className="flex justify-between items-center gap-2 mb-2">
            <span className="text-[0.8rem] font-bold text-[#166534]">
              Relasi Bahan Curah / Induk Repack (Otomatis potong stok curah saat terjual)
            </span>
            <button
              type="button"
              onClick={addRecipeRow}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#cbd5d0] hover:border-[#14532d] text-slate-700 font-bold text-xs shrink-0 cursor-pointer"
            >
              + Bahan Curah
            </button>
          </div>
          <div className="space-y-2">
            {recipe.map((row, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <div className="flex-2 min-w-0">
                  <SelectSheet
                    value={row.ingredientId}
                    onChange={(val) =>
                      setRecipe((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, ingredientId: val } : item))
                      )
                    }
                    title="Pilih Bahan Curah"
                    options={ingredients.map((i) => ({
                      value: i.id,
                      label: `${i.name} (${i.unit})`,
                    }))}
                  />
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={row.qty}
                  onChange={(e) =>
                    setRecipe((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, qty: Number(e.target.value) || 0 } : item
                      )
                    )
                  }
                  placeholder="Takaran"
                  className="w-24 bg-white border border-[#cbd5d0] rounded-[10px] px-2.5 py-2 text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setRecipe((prev) => prev.filter((_, i) => i !== idx))}
                  className="px-2.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </SpringModal>
  );
};
