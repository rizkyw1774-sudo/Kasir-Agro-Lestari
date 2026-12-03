import React from 'react';
import type { Customer, TransactionRecord } from '../../types/pos';
import { formatRp } from '../../utils/format';

interface CustomersViewProps {
  customers: Customer[];
  transactions: TransactionRecord[];
  onOpenCustomerModal: () => void;
  onDeleteCustomer: (id: string) => void;
  onImportCsv: (file: File) => void;
  onExportCsv: () => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  transactions,
  onOpenCustomerModal,
  onDeleteCustomer,
  onImportCsv,
  onExportCsv,
}) => {
  return (
    <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-[1.04rem] font-extrabold text-slate-900">
            Database Pelanggan, Petani & Kios Pengecer
          </h2>
          <p className="text-[0.82rem] text-slate-500">
            Simpan kontak WhatsApp dan kelompok tani/desa untuk pengiriman nota digital.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.82rem] cursor-pointer">
            Impor CSV
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportCsv(f);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={onExportCsv}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[0.82rem] cursor-pointer"
          >
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={onOpenCustomerModal}
            className="px-3.5 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] cursor-pointer"
          >
            + Tambah Pelanggan
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto border border-[#e4e8e6] rounded-[10px]">
        <table className="w-full border-collapse text-left text-[0.86rem] min-w-[620px]">
          <thead>
            <tr className="bg-[#f0fdf4] text-[#166534] border-b border-[#e4e8e6]">
              <th className="py-3 px-3.5 font-bold">Nama Pelanggan / Kios</th>
              <th className="py-3 px-3.5 font-bold">No. WhatsApp</th>
              <th className="py-3 px-3.5 font-bold">Alamat / Desa / Kelompok Tani</th>
              <th className="py-3 px-3.5 font-bold">Jumlah Nota</th>
              <th className="py-3 px-3.5 font-bold">Total Belanja</th>
              <th className="py-3 px-3.5 font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e8e6]">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-slate-500 py-8">
                  Belum ada data pelanggan.
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const custTxs = transactions.filter(
                  (t) => t.customerId === c.id && t.status !== 'returned'
                );
                const totalSpent = custTxs.reduce((s, t) => s + Number(t.total || 0), 0);
                return (
                  <tr key={c.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                    <td className="py-3 px-3.5 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-3.5 font-mono-tabular">{c.phone || '-'}</td>
                    <td className="py-3 px-3.5 text-slate-600">{c.address || '-'}</td>
                    <td className="py-3 px-3.5 tabular-nums">{custTxs.length} nota</td>
                    <td className="py-3 px-3.5 font-bold text-[#14532d] tabular-nums">
                      {formatRp(totalSpent)}
                    </td>
                    <td className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => onDeleteCustomer(c.id)}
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
  );
};
