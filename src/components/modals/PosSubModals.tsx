import React, { useEffect, useState } from 'react';
import { BANK_CHIPS } from '../../data/agroConstants';
import type { Customer, Ingredient, Product, Wallet } from '../../types/pos';
import { formatRp, variantPrice } from '../../utils/format';
import { SelectSheet, SpringModal } from '../ui/MotionPrimitives';

/* 1. VARIANT & ADD-ON SELECTOR MODAL */
export const VariantModal: React.FC<{
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onConfirm: (finalName: string, finalPrice: number) => void;
}> = ({ open, product, onClose, onConfirm }) => {
  const [selectedVarIdx, setSelectedVarIdx] = useState(0);
  const [selectedAddons, setSelectedAddons] = useState<number[]>([]);

  useEffect(() => {
    if (open) {
      setSelectedVarIdx(0);
      setSelectedAddons([]);
    }
  }, [open, product]);

  if (!product) {
    return (
      <SpringModal open={false} onClose={onClose} title="">
        <div />
      </SpringModal>
    );
  }

  const handleConfirm = () => {
    let finalName = product.name;
    let finalPrice = Number(product.price);

    if (product.variants?.length > 0 && product.variants[selectedVarIdx]) {
      const v = product.variants[selectedVarIdx];
      finalName += ` (${v.name})`;
      finalPrice = variantPrice(v, product.price);
    }

    const addonNames: string[] = [];
    selectedAddons.forEach((idx) => {
      const a = product.addons?.[idx];
      if (a) {
        addonNames.push(a.name);
        finalPrice += Number(a.price || 0);
      }
    });
    if (addonNames.length > 0) finalName += ` + ${addonNames.join(', ')}`;

    onConfirm(finalName, finalPrice);
    onClose();
  };

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title={product.name}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Tambah ke Nota
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {product.variants?.length > 0 && (
          <div>
            <div className="text-[0.81rem] font-bold text-slate-700 mb-2">
              Pilih Kemasan / Ukuran:
            </div>
            <div className="space-y-2">
              {product.variants.map((v, idx) => (
                <label
                  key={idx}
                  className={`flex items-center justify-between px-3 py-2.5 border rounded-xl cursor-pointer transition-colors ${
                    selectedVarIdx === idx
                      ? 'border-[#14532d] bg-[#f0fdf4]'
                      : 'border-[#e4e8e6] hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-sm font-semibold">
                    <input
                      type="radio"
                      name="selectedVariant"
                      checked={selectedVarIdx === idx}
                      onChange={() => setSelectedVarIdx(idx)}
                      className="accent-[#14532d]"
                    />
                    <span>{v.name}</span>
                  </span>
                  <span className="font-bold text-[#14532d] text-sm tabular-nums">
                    {formatRp(variantPrice(v, product.price))}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {product.addons?.length > 0 && (
          <div>
            <div className="text-[0.81rem] font-bold text-slate-700 mb-2">
              Tambahan / Paket Pelengkap:
            </div>
            <div className="space-y-2">
              {product.addons.map((a, idx) => {
                const checked = selectedAddons.includes(idx);
                return (
                  <label
                    key={idx}
                    className={`flex items-center justify-between px-3 py-2.5 border rounded-xl cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#14532d] bg-[#f0fdf4]'
                        : 'border-[#e4e8e6] hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAddons((prev) =>
                            prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                          )
                        }
                        className="ios-switch"
                      />
                      <span>{a.name}</span>
                    </span>
                    <span className="font-bold text-[#0d9488] text-sm tabular-nums">
                      +{formatRp(a.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </SpringModal>
  );
};

/* 2. QUICK ITEM MODAL */
export const QuickItemModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string, price: number, qty: number) => void;
}> = ({ open, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');

  useEffect(() => {
    if (open) {
      setName('');
      setPrice('');
      setQty('1');
    }
  }, [open]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Tambah Item Cepat / Eceran"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="quickItemForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Masukkan Nota
          </button>
        </>
      }
    >
      <form
        id="quickItemForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(name.trim(), Number(price) || 0, Number(qty) || 1);
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Barang Eceran / Timbangan
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Pupuk Urea Ecer 2 Kg / Tali Ajir"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Harga Satuan (Rp)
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
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">Jumlah</label>
            <input
              type="number"
              step="any"
              min="0.1"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
        </div>
      </form>
    </SpringModal>
  );
};

/* 3. SAVE ORDER (BON) MODAL */
export const SaveOrderModal: React.FC<{
  open: boolean;
  onClose: () => void;
  defaultLabel: string;
  defaultNote: string;
  onSubmit: (label: string, note: string) => void;
}> = ({ open, onClose, defaultLabel, defaultNote, onSubmit }) => {
  const [label, setLabel] = useState(defaultLabel);
  const [note, setNote] = useState(defaultNote);

  useEffect(() => {
    if (open) {
      setLabel(defaultLabel);
      setNote(defaultNote);
    }
  }, [open, defaultLabel, defaultNote]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Simpan Bon / Bayar Nanti"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="saveOrderForm"
            className="px-4 py-2 rounded-xl bg-[#fffbeb] hover:bg-amber-100 text-[#d97706] border border-[#fde68a] font-bold text-sm cursor-pointer"
          >
            Simpan Bon
          </button>
        </>
      }
    >
      <form
        id="saveOrderForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(label.trim(), note.trim());
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Petani / Nomor Antrean
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Pak Slamet (Desa Sukamaju)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Keterangan / Jatuh Tempo (Opsional)
          </label>
          <input
            type="text"
            placeholder="Contoh: Bayar setelah panen cabai"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 4. RESTOCK MODAL */
export const RestockModal: React.FC<{
  open: boolean;
  onClose: () => void;
  products: Product[];
  onSubmit: (productId: string, qty: number, newCost: number, supplier: string) => void;
}> = ({ open, onClose, products, onSubmit }) => {
  const [prodId, setProdId] = useState('');
  const [qty, setQty] = useState('');
  const [newCost, setNewCost] = useState('0');
  const [supplier, setSupplier] = useState('');

  useEffect(() => {
    if (open && products.length > 0) {
      setProdId(products[0].id);
      setNewCost(String(products[0].cost || 0));
      setQty('');
      setSupplier('');
    }
  }, [open, products]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Catat Stok Masuk (Kulakan)"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="restockForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Simpan Stok Masuk
          </button>
        </>
      }
    >
      <form
        id="restockForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(prodId, Number(qty) || 0, Number(newCost) || 0, supplier.trim());
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Pilih Produk
          </label>
          <SelectSheet
            value={prodId}
            onChange={(val) => {
              setProdId(val);
              const found = products.find((p) => p.id === val);
              if (found) setNewCost(String(found.cost || 0));
            }}
            title="Pilih Produk"
            options={products.map((p) => ({
              value: p.id,
              label: `${p.name} (Stok: ${p.stock} ${p.unit})`,
            }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Jumlah Masuk
            </label>
            <input
              type="number"
              min="1"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              HPP / Harga Beli Baru (Rp)
            </label>
            <input
              type="number"
              min="0"
              required
              value={newCost}
              onChange={(e) => setNewCost(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Distributor / Supplier
          </label>
          <input
            type="text"
            placeholder="Contoh: PT Petrokimia / CV Tani Makmur"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 5. INGREDIENT MODAL */
export const IngredientModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingIngredient: Ingredient | null;
  onSave: (ing: Ingredient) => void;
}> = ({ open, onClose, editingIngredient, onSave }) => {
  const [name, setName] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('kg');
  const [cost, setCost] = useState('0');

  useEffect(() => {
    if (open) {
      if (editingIngredient) {
        setName(editingIngredient.name);
        setStock(String(editingIngredient.stock));
        setUnit(editingIngredient.unit);
        setCost(String(editingIngredient.cost || 0));
      } else {
        setName('');
        setStock('');
        setUnit('kg');
        setCost('0');
      }
    }
  }, [open, editingIngredient]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title={editingIngredient ? 'Edit Bahan Curah' : 'Tambah Bahan Curah'}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="ingredientForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Simpan Bahan
          </button>
        </>
      }
    >
      <form
        id="ingredientForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            id: editingIngredient?.id || 'ing_' + Date.now(),
            name: name.trim(),
            stock: Number(stock) || 0,
            unit: unit.trim(),
            cost: Number(cost) || 0,
          });
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Bahan Curah / Kemasan Besar
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Pupuk NPK Curah (Kg) / Benih Induk (Gram)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Stok Tersedia
            </label>
            <input
              type="number"
              step="any"
              required
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">Satuan</label>
            <input
              type="text"
              required
              placeholder="kg / gram / liter"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Harga Beli per Satuan (Rp)
          </label>
          <input
            type="number"
            min="0"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 6. WALLET MODAL */
export const WalletModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingWallet: Wallet | null;
  onSave: (wallet: Wallet) => void;
  onDelete: (wallet: Wallet) => void;
}> = ({ open, onClose, editingWallet, onSave, onDelete }) => {
  const [name, setName] = useState('');
  const [info, setInfo] = useState('');
  const [balance, setBalance] = useState('0');

  useEffect(() => {
    if (open) {
      setName(editingWallet?.name || '');
      setInfo(editingWallet?.info || '');
      setBalance(String(editingWallet?.balance ?? 0));
    }
  }, [open, editingWallet]);

  const pickChip = (chip: string) => {
    if (chip === 'QRIS') setName('QRIS Toko');
    else if (['DANA', 'OVO', 'GoPay', 'ShopeePay'].includes(chip)) setName(chip);
    else setName(`Transfer ${chip}`);
  };

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title={editingWallet ? 'Ubah Dompet / Rekening' : 'Tambah Dompet Keuangan'}
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          {editingWallet ? (
            <button
              type="button"
              onClick={() => onDelete(editingWallet)}
              className="px-3.5 py-2 rounded-xl bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-sm cursor-pointer"
            >
              Hapus
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="walletForm"
              className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </div>
      }
    >
      <form
        id="walletForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            id: editingWallet?.id || 'w_' + Date.now(),
            name: name.trim(),
            info: info.trim(),
            balance: Number(balance) || 0,
          });
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1.5">
            Pilih Cepat Bank / E-Wallet
          </label>
          <div className="flex flex-wrap gap-1.5">
            {BANK_CHIPS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => pickChip(b)}
                className="px-2.5 py-1 rounded-full border border-slate-300 bg-white hover:border-[#14532d] hover:text-[#14532d] hover:bg-[#f0fdf4] text-[0.76rem] font-bold text-slate-700 cursor-pointer transition-colors"
              >
                {b}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Dompet / Rekening (bebas diketik)
          </label>
          <input
            type="text"
            required
            maxLength={50}
            placeholder="Contoh: Transfer BCA / Kas Laci / QRIS"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Keterangan (No. Rekening / a.n., opsional)
          </label>
          <input
            type="text"
            maxLength={80}
            placeholder="Contoh: 1234567890 a.n. Toko Tani"
            value={info}
            onChange={(e) => setInfo(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            {editingWallet
              ? 'Saldo Saat Ini (Rp) — ubah hanya untuk koreksi'
              : 'Saldo Awal (Rp)'}
          </label>
          <input
            type="number"
            required
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 7. WALLET TRANSFER MODAL */
export const WalletTransferModal: React.FC<{
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  onSubmit: (fromId: string, toId: string, amount: number, note: string) => void;
}> = ({ open, onClose, wallets, onSubmit }) => {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && wallets.length >= 2) {
      setFromId(wallets[0].id);
      setToId(wallets[1].id);
      setAmount('');
      setNote('');
    }
  }, [open, wallets]);

  const options = wallets.map((w) => ({
    value: w.id,
    label: `${w.name} (${formatRp(w.balance)})`,
  }));

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Transfer Antardompet"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="walletTransferForm"
            className="px-4 py-2 rounded-xl bg-[#0d9488] hover:opacity-90 text-white font-bold text-sm cursor-pointer"
          >
            Proses Transfer
          </button>
        </>
      }
    >
      <form
        id="walletTransferForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(fromId, toId, Number(amount) || 0, note.trim());
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Dari Dompet
          </label>
          <SelectSheet value={fromId} onChange={setFromId} options={options} title="Dari Dompet" />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Ke Dompet Tujuan
          </label>
          <SelectSheet
            value={toId}
            onChange={setToId}
            options={options}
            title="Ke Dompet Tujuan"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nominal Transfer (Rp)
          </label>
          <input
            type="number"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">Catatan</label>
          <input
            type="text"
            placeholder="Contoh: Setoran tunai kasir ke bank"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 8. CASHFLOW MODAL */
export const CashflowModal: React.FC<{
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  onSubmit: (
    type: 'expense' | 'income',
    category: string,
    walletId: string,
    amount: number,
    note: string
  ) => void;
}> = ({ open, onClose, wallets, onSubmit }) => {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('');
  const [walletId, setWalletId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setType('expense');
      setCategory('');
      setWalletId(wallets[0]?.id || '');
      setAmount('');
      setNote('');
    }
  }, [open, wallets]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Catat Arus Kas Toko"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="cashflowForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Simpan Catatan
          </button>
        </>
      }
    >
      <form
        id="cashflowForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(type, category.trim(), walletId, Number(amount) || 0, note.trim());
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Jenis Transaksi
          </label>
          <SelectSheet
            value={type}
            onChange={(v) => setType(v as 'expense' | 'income')}
            title="Jenis Transaksi"
            options={[
              { value: 'expense', label: 'Pengeluaran Operasional (-)' },
              { value: 'income', label: 'Pemasukan Lain (+)' },
            ]}
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">Kategori</label>
          <input
            type="text"
            required
            placeholder="Kulakan Barang / Ongkir Ekspedisi / Plastik / Listrik"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Dompet Terkait
          </label>
          <SelectSheet
            value={walletId}
            onChange={setWalletId}
            title="Dompet Terkait"
            options={wallets.map((w) => ({ value: w.id, label: w.name }))}
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nominal (Rp)
          </label>
          <input
            type="number"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] tabular-nums focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Keterangan
          </label>
          <input
            type="text"
            placeholder="Detail transaksi..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 9. CUSTOMER MODAL */
export const CustomerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSave: (cust: Customer) => void;
}> = ({ open, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setPhone('');
      setAddress('');
    }
  }, [open]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title="Tambah Pelanggan / Petani"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="customerForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Simpan Pelanggan
          </button>
        </>
      }
    >
      <form
        id="customerForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            id: 'c_' + Date.now(),
            name: name.trim(),
            phone: phone.trim(),
            address: address.trim(),
          });
          onClose();
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nama Petani / Kios Pengecer *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Nomor WhatsApp
          </label>
          <input
            type="text"
            placeholder="08123456789"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
            Alamat / Desa / Kelompok Tani
          </label>
          <input
            type="text"
            placeholder="Contoh: Desa Sumber Makmur / Poktan Tani Jaya"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d]"
          />
        </div>
      </form>
    </SpringModal>
  );
};

/* 10. PROMPT VALUE MODAL (Diskon Nota, Diskon Item, Ongkir) */
export const PromptValueModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  defaultValue: number;
  showMode: boolean;
  onSubmit: (val: number, mode: 'rp' | 'pct') => void;
}> = ({ open, onClose, title, description, defaultValue, showMode, onSubmit }) => {
  const [val, setVal] = useState(String(defaultValue));
  const [mode, setMode] = useState<'rp' | 'pct'>('rp');

  useEffect(() => {
    if (open) {
      setVal(String(defaultValue));
      setMode('rp');
    }
  }, [open, defaultValue]);

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="promptValueForm"
            className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Terapkan
          </button>
        </>
      }
    >
      <form
        id="promptValueForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(Math.max(0, Number(val) || 0), mode);
          onClose();
        }}
        className="space-y-3"
      >
        <p className="text-[0.84rem] text-slate-500">{description}</p>
        {showMode && (
          <SelectSheet
            value={mode}
            onChange={(v) => setMode(v as 'rp' | 'pct')}
            title="Jenis Diskon"
            options={[
              { value: 'rp', label: 'Potongan Nominal (Rp)' },
              { value: 'pct', label: 'Potongan Persentase (%)' },
            ]}
          />
        )}
        <input
          type="number"
          min="0"
          step="any"
          required
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onFocus={(e) => e.target.select()}
          className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2.5 text-[0.95rem] font-bold tabular-nums focus:outline-none focus:border-[#14532d]"
        />
      </form>
    </SpringModal>
  );
};
