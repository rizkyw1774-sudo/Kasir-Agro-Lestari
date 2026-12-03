import React from 'react';
import { motion } from 'motion/react';
import type { CashflowEntry, Wallet } from '../../types/pos';
import { formatDateTime, formatRp } from '../../utils/format';

interface FinanceViewProps {
  wallets: Wallet[];
  cashflow: CashflowEntry[];
  onOpenWalletModal: (wallet?: Wallet) => void;
  onOpenWalletTransfer: () => void;
  onOpenCashflowModal: () => void;
  onDeleteCashflow: (id: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  wallets,
  cashflow,
  onOpenWalletModal,
  onOpenWalletTransfer,
  onOpenCashflowModal,
  onDeleteCashflow,
}) => {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3.5">
        <div>
          <h2 className="text-[1.08rem] font-extrabold text-slate-900">Dompet Keuangan Toko</h2>
          <p className="text-[0.82rem] text-slate-500">
            Pemisahan saldo Kas Laci Toko, Rekening Bank, dan QRIS secara otomatis.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenWalletModal()}
            className="px-3.5 py-2 rounded-[12px] bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#334155] font-bold text-[0.8rem] cursor-pointer"
          >
            + Dompet Baru
          </button>
          <button
            type="button"
            onClick={onOpenWalletTransfer}
            className="px-3.5 py-2 rounded-[12px] bg-[#0d9488] hover:opacity-90 text-white font-bold text-[0.8rem] cursor-pointer"
          >
            Transfer Antardompet
          </button>
          <button
            type="button"
            onClick={onOpenCashflowModal}
            className="px-3.5 py-2 rounded-[12px] bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.8rem] shadow-xs cursor-pointer"
          >
            + Catat Pengeluaran / Pemasukan
          </button>
        </div>
      </div>

      {/* Wallets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-5">
        {wallets.map((w, idx) => (
          <motion.div
            key={w.id}
            role="button"
            tabIndex={0}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.2 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => onOpenWalletModal(w)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenWalletModal(w);
              }
            }}
            className="bg-white border border-[#e4e8e6] border-l-4 border-l-[#14532d] hover:border-[#86efac] rounded-[14px] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_24px_rgba(20,83,45,0.1)] cursor-pointer transition-all"
          >
            <div className="flex justify-between items-center gap-2 text-[0.81rem] text-slate-500 font-semibold">
              <span className="truncate">{w.name}</span>
              <span className="text-[#14532d] font-bold shrink-0">✎ Ubah</span>
            </div>
            {w.info && <div className="text-[0.72rem] text-slate-500 mt-0.5 truncate">{w.info}</div>}
            <div className="text-[1.42rem] font-extrabold text-slate-900 mt-2 tabular-nums">
              {formatRp(w.balance)}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Cashflow Table */}
      <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
        <h3 className="text-[1.02rem] font-extrabold text-slate-900 mb-3.5">
          Buku Kas: Pengeluaran Operasional & Pemasukan Lain
        </h3>
        <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
          <table className="w-full border-collapse text-left text-[0.86rem] min-w-[650px]">
            <thead>
              <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
                <th className="py-3 px-3.5 font-bold">Tanggal</th>
                <th className="py-3 px-3.5 font-bold">Jenis</th>
                <th className="py-3 px-3.5 font-bold">Kategori</th>
                <th className="py-3 px-3.5 font-bold">Keterangan</th>
                <th className="py-3 px-3.5 font-bold">Dompet</th>
                <th className="py-3 px-3.5 font-bold">Nominal</th>
                <th className="py-3 px-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e8e6]">
              {cashflow.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-slate-500 py-8">
                    Belum ada catatan pengeluaran atau pemasukan lain.
                  </td>
                </tr>
              ) : (
                cashflow.map((cf) => {
                  const isExp = cf.type === 'expense';
                  return (
                    <tr key={cf.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {formatDateTime(cf.createdAt)}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[0.73rem] font-bold ${
                            isExp
                              ? 'bg-[#fef2f2] text-red-600'
                              : cf.type === 'transfer'
                              ? 'bg-[#f0fdfa] text-[#0d9488]'
                              : 'bg-[#dcfce7] text-[#166534]'
                          }`}
                        >
                          {isExp ? 'Pengeluaran' : cf.type === 'transfer' ? 'Transfer' : 'Pemasukan'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-900">{cf.category}</td>
                      <td className="py-3 px-3.5 text-slate-600">{cf.note || '-'}</td>
                      <td className="py-3 px-3.5">{cf.walletName}</td>
                      <td
                        className={`py-3 px-3.5 font-bold tabular-nums ${
                          isExp ? 'text-red-600' : 'text-[#14532d]'
                        }`}
                      >
                        {isExp ? '-' : '+'} {formatRp(cf.amount)}
                      </td>
                      <td className="py-3 px-3.5">
                        <button
                          type="button"
                          onClick={() => onDeleteCashflow(cf.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-[0.78rem] cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
