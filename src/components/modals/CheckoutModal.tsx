import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { Wallet } from '../../types/pos';
import { formatRp } from '../../utils/format';
import { SelectSheet, SpringModal } from '../ui/MotionPrimitives';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  grandTotal: number;
  wallets: Wallet[];
  busy: boolean;
  onConfirm: (walletId: string, paidAmount: number) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  grandTotal,
  wallets,
  busy,
  onConfirm,
}) => {
  const [walletId, setWalletId] = useState('');
  const [paidInput, setPaidInput] = useState('');

  useEffect(() => {
    if (open) {
      setWalletId(wallets[0]?.id || '');
      setPaidInput(String(grandTotal));
    }
  }, [open, grandTotal, wallets]);

  const paidAmount = Number(paidInput) || 0;
  const change = paidAmount - grandTotal;

  const quickAmounts = useMemo(() => {
    const candidates = [grandTotal, 50000, 100000, 200000, 500000];
    return [...new Set(candidates.filter((a) => a >= grandTotal))].slice(0, 4);
  }, [grandTotal]);

  const walletOptions = useMemo(
    () =>
      wallets.map((w) => ({
        value: w.id,
        label: `${w.name} (Saldo: ${formatRp(w.balance)})`,
      })),
    [wallets]
  );

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      title="Pembayaran Nota Penjualan"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Batal
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={busy}
            onClick={() => onConfirm(walletId, paidAmount)}
            className="px-5 py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-50 text-white font-bold text-[0.95rem] shadow-[0_3px_10px_rgba(20,83,45,0.25)] cursor-pointer"
          >
            {busy ? 'Memproses...' : 'Selesaikan & Cetak Struk'}
          </motion.button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="bg-[#f0fdf4] border border-[#86efac] rounded-[14px] p-4 text-center">
          <div className="text-[0.78rem] text-[#166534] font-bold">TOTAL TAGIHAN</div>
          <div className="text-[1.85rem] font-extrabold text-[#14532d] tabular-nums mt-0.5">
            {formatRp(grandTotal)}
          </div>
        </div>

        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1.5">
            Metode Pembayaran / Dompet Tujuan
          </label>
          <SelectSheet
            value={walletId}
            onChange={setWalletId}
            options={walletOptions}
            title="Metode Pembayaran / Dompet"
          />
        </div>

        <div>
          <label className="block text-[0.81rem] font-bold text-slate-700 mb-1.5">
            Uang Diterima (Rp)
          </label>
          <input
            type="number"
            value={paidInput}
            onChange={(e) => setPaidInput(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2.5 text-[1rem] font-bold tabular-nums focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {quickAmounts.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setPaidInput(String(amt))}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#dcfce7] hover:text-[#14532d] text-slate-700 font-bold text-[0.78rem] cursor-pointer transition-colors"
              >
                {amt === grandTotal ? 'Uang Pas' : formatRp(amt)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 bg-[#f6f8f7] rounded-xl border border-[#e4e8e6]">
          <span className="font-semibold text-slate-700">Kembalian</span>
          <span
            className={`text-[1.2rem] font-extrabold tabular-nums ${
              change >= 0 ? 'text-[#14532d]' : 'text-red-600'
            }`}
          >
            {change >= 0 ? formatRp(change) : `Kurang ${formatRp(Math.abs(change))}`}
          </span>
        </div>
      </div>
    </SpringModal>
  );
};
