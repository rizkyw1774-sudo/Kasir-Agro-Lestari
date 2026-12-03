import React from 'react';
import { motion } from 'motion/react';
import type { SavedOrder } from '../../types/pos';
import { formatDateTime, formatRp } from '../../utils/format';

interface SavedOrdersViewProps {
  savedOrders: SavedOrder[];
  onResumeOrder: (order: SavedOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  onGoToPos: () => void;
}

export const SavedOrdersView: React.FC<SavedOrdersViewProps> = ({
  savedOrders,
  onResumeOrder,
  onDeleteOrder,
  onGoToPos,
}) => {
  return (
    <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-[1.04rem] font-extrabold text-slate-900">
            Daftar Bon Petani & Pesanan Belum Lunas
          </h2>
          <p className="text-[0.82rem] text-slate-500">
            Kelola antrean pengambilan barang atau bon petani yang dibayar saat panen/tempo.
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onGoToPos}
          className="px-3.5 py-2 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] shadow-xs cursor-pointer"
        >
          + Buat Nota Baru
        </motion.button>
      </div>

      {savedOrders.length === 0 ? (
        <div className="text-center text-slate-500 py-10 text-sm">
          Tidak ada bon petani atau pesanan yang tertunda saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {savedOrders.map((ord, idx) => (
            <motion.div
              key={ord.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03, duration: 0.2 }}
              className="bg-[#f6f8f7] border border-[#e4e8e6] rounded-[14px] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-extrabold text-[0.98rem] text-slate-900 truncate">
                    {ord.label}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#d97706] border border-[#fde68a] text-[0.72rem] font-bold shrink-0">
                    Belum Lunas
                  </span>
                </div>
                <div className="text-[0.75rem] text-slate-500 mb-2.5">
                  {formatDateTime(ord.updatedAt)}
                </div>

                {ord.note && (
                  <div className="text-[0.79rem] bg-[#fffbeb] border border-[#fde68a] px-2.5 py-1.5 rounded-lg mb-2.5 text-amber-900">
                    Catatan: {ord.note}
                  </div>
                )}

                <div className="text-[0.83rem] text-slate-700 space-y-1 mb-3">
                  {ord.items.map((item, i) => (
                    <div key={`${item.productId}-${i}`}>
                      • {item.qty} {item.unit || ''} {item.name}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-extrabold text-[1.05rem] text-[#14532d] mb-2.5 tabular-nums">
                  Total Tagihan: {formatRp(ord.total)}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onResumeOrder(ord)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] cursor-pointer"
                  >
                    Lunasi Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteOrder(ord.id)}
                    className="py-2 px-3 rounded-xl bg-[#fef2f2] hover:bg-red-100 text-red-600 border border-red-200 font-bold text-[0.82rem] cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
