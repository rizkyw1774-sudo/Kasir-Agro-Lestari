import React, { useMemo, useState } from 'react';
import type { TransactionRecord } from '../../types/pos';
import { formatDateTime, formatRp } from '../../utils/format';
import { DatePickerSheet } from '../ui/MotionPrimitives';

interface HistoryViewProps {
  transactions: TransactionRecord[];
  onShowReceipt: (tx: TransactionRecord) => void;
  onReturnTransaction: (tx: TransactionRecord) => void;
  onExportCsv: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  onShowReceipt,
  onReturnTransaction,
  onExportCsv,
}) => {
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchQ =
        !q ||
        t.id.toLowerCase().includes(q) ||
        (t.customerName && t.customerName.toLowerCase().includes(q));
      const matchDate = !dateFilter || t.createdAt.slice(0, 10) === dateFilter;
      return matchQ && matchDate;
    });
  }, [transactions, search, dateFilter]);

  return (
    <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-[1.04rem] font-extrabold text-slate-900">
            Riwayat Transaksi Penjualan
          </h2>
          <p className="text-[0.82rem] text-slate-500">
            Cetak ulang struk thermal, kirim WhatsApp, atau batalkan/retur transaksi.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <DatePickerSheet value={dateFilter} onChange={setDateFilter} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari No. Nota / Pelanggan..."
            className="w-[210px] bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.88rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
          />
          <button
            type="button"
            onClick={onExportCsv}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.82rem] cursor-pointer"
          >
            Ekspor CSV
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
        <table className="w-full border-collapse text-left text-[0.86rem] min-w-[680px]">
          <thead>
            <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">No. Nota</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Waktu</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Pelanggan</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Rincian</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Dompet</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Total</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Status</th>
              <th className="py-3 px-3.5 font-bold whitespace-nowrap">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e8e6]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-slate-500 py-8">
                  Tidak ada data transaksi pada filter ini.
                </td>
              </tr>
            ) : (
              filtered.map((tx) => {
                const isReturned = tx.status === 'returned';
                return (
                  <tr
                    key={tx.id}
                    className={`hover:bg-[#f0fdf4]/50 transition-colors ${
                      isReturned ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-3 px-3.5 font-mono-tabular font-bold text-slate-900">
                      {tx.id}
                    </td>
                    <td className="py-3 px-3.5 text-slate-600 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3 px-3.5 font-medium">{tx.customerName}</td>
                    <td className="py-3 px-3.5 text-slate-600">{tx.items.length} jenis barang</td>
                    <td className="py-3 px-3.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f0fdfa] text-[#0d9488] text-[0.73rem] font-bold">
                        {tx.walletName}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-bold text-[#14532d] tabular-nums">
                      {formatRp(tx.total)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[0.73rem] font-bold ${
                          isReturned
                            ? 'bg-[#fef2f2] text-red-600'
                            : 'bg-[#dcfce7] text-[#166534]'
                        }`}
                      >
                        {isReturned ? 'Diretur / Batal' : 'Lunas'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onShowReceipt(tx)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.78rem] cursor-pointer"
                        >
                          Struk
                        </button>
                        {!isReturned && (
                          <button
                            type="button"
                            onClick={() => onReturnTransaction(tx)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-[0.78rem] cursor-pointer"
                          >
                            Retur
                          </button>
                        )}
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
  );
};
