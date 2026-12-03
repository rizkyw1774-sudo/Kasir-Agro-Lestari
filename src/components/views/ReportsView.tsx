import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { CashflowEntry, Product, TransactionRecord } from '../../types/pos';
import { formatRp } from '../../utils/format';
import { SelectSheet } from '../ui/MotionPrimitives';

type ReportPeriod = 'today' | '7days' | 'month' | 'all';

interface ReportsViewProps {
  transactions: TransactionRecord[];
  cashflow: CashflowEntry[];
  products: Product[];
  onExportCsv: () => void;
  onPrintSummary: (summary: {
    revenue: string;
    grossProfit: string;
    expense: string;
    netProfit: string;
  }) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  cashflow,
  products,
  onExportCsv,
  onPrintSummary,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('7days');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const { filteredTxs, filteredCfs } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const inPeriod = (iso: string) => {
      const d = new Date(iso);
      if (period === 'today') return d >= startOfToday;
      if (period === '7days') {
        const past = new Date(startOfToday);
        past.setDate(past.getDate() - 6);
        return d >= past;
      }
      if (period === 'month') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      return true;
    };

    return {
      filteredTxs: transactions.filter((t) => t.status !== 'returned' && inPeriod(t.createdAt)),
      filteredCfs: cashflow.filter((c) => inPeriod(c.createdAt)),
    };
  }, [transactions, cashflow, period]);

  const metrics = useMemo(() => {
    let revenue = 0;
    let cogs = 0;
    const productSalesMap: Record<string, number> = {};

    filteredTxs.forEach((tx) => {
      revenue += Number(tx.total || 0);
      tx.items.forEach((item) => {
        cogs += Number(item.cost || 0) * Number(item.qty || 1);
        productSalesMap[item.name] = (productSalesMap[item.name] || 0) + Number(item.qty || 1);
      });
    });

    let expense = 0;
    let otherIncome = 0;
    filteredCfs.forEach((c) => {
      if (c.type === 'expense') expense += Number(c.amount || 0);
      if (c.type === 'income') otherIncome += Number(c.amount || 0);
    });

    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - expense + otherIncome;
    const topProducts = Object.entries(productSalesMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return { revenue, cogs, expense, otherIncome, grossProfit, netProfit, topProducts };
  }, [filteredTxs, filteredCfs]);

  const chartDays = useMemo(() => {
    const days: { key: string; label: string; total: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        total: 0,
        count: 0,
      });
    }
    filteredTxs.forEach((tx) => {
      const found = days.find((d) => d.key === tx.createdAt.slice(0, 10));
      if (found) {
        found.total += Number(tx.total || 0);
        found.count += 1;
      }
    });
    return days;
  }, [filteredTxs]);

  const maxChartVal = Math.max(...chartDays.map((d) => d.total), 100000);
  const lowItems = useMemo(
    () => products.filter((p) => Number(p.stock) <= Number(p.minStock ?? 5)),
    [products]
  );

  return (
    <div className="space-y-4">
      {/* Filter Header */}
      <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-bold text-sm text-slate-800">Periode Laporan:</span>
          <div className="w-[180px]">
            <SelectSheet
              value={period}
              onChange={(v) => setPeriod(v as ReportPeriod)}
              title="Periode Laporan"
              options={[
                { value: 'today', label: 'Hari Ini' },
                { value: '7days', label: '7 Hari Terakhir' },
                { value: 'month', label: 'Bulan Ini' },
                { value: 'all', label: 'Semua Waktu' },
              ]}
            />
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={onExportCsv}
            className="px-3.5 py-2 rounded-[12px] bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#334155] font-bold text-[0.82rem] cursor-pointer"
          >
            Ekspor CSV (Excel)
          </button>
          <button
            type="button"
            onClick={() =>
              onPrintSummary({
                revenue: formatRp(metrics.revenue),
                grossProfit: formatRp(metrics.grossProfit),
                expense: formatRp(metrics.expense),
                netProfit: formatRp(metrics.netProfit),
              })
            }
            className="px-3.5 py-2 rounded-[12px] bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] cursor-pointer"
          >
            Cetak Laporan PDF
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Omzet',
            val: formatRp(metrics.revenue),
            sub: `${filteredTxs.length} nota lunas`,
            tone: 'text-[#14532d]',
            bg: 'bg-white border-[#e4e8e6]',
          },
          {
            label: 'Laba Kotor (Omzet - HPP)',
            val: formatRp(metrics.grossProfit),
            sub: `Total HPP: ${formatRp(metrics.cogs)}`,
            tone: 'text-slate-900',
            bg: 'bg-white border-[#e4e8e6]',
          },
          {
            label: 'Biaya Operasional',
            val: formatRp(metrics.expense),
            sub: `Pemasukan lain: ${formatRp(metrics.otherIncome)}`,
            tone: 'text-red-600',
            bg: 'bg-white border-[#e4e8e6]',
          },
          {
            label: 'Laba Bersih',
            val: formatRp(metrics.netProfit),
            sub: 'Keuntungan bersih periode ini',
            tone: 'text-[#14532d]',
            bg: 'bg-[#f0fdf4] border-[#86efac]',
          },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, duration: 0.24 }}
            className={`border rounded-[14px] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(20,83,45,0.12)] hover:border-[#86efac] ${kpi.bg}`}
          >
            <div className="text-[0.76rem] text-slate-500 font-bold">{kpi.label}</div>
            <div className={`text-[1.28rem] sm:text-[1.38rem] font-extrabold mt-1 tabular-nums ${kpi.tone}`}>
              {kpi.val}
            </div>
            <div className="text-[0.75rem] text-slate-500 mt-1 tabular-nums">{kpi.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Chart + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-[1.02rem] font-extrabold text-slate-900">
              Grafik Penjualan Harian (7 Hari Terakhir)
            </h3>
            {hoveredDayIdx !== null && chartDays[hoveredDayIdx] && (
              <span className="text-xs font-bold text-[#14532d] bg-[#f0fdf4] px-2.5 py-1 rounded-lg border border-[#86efac]">
                {chartDays[hoveredDayIdx].label}: {formatRp(chartDays[hoveredDayIdx].total)} (
                {chartDays[hoveredDayIdx].count} nota)
              </span>
            )}
          </div>

          <div className="h-[225px] flex items-end justify-between gap-2 pt-7 pb-2 border-b border-slate-200 px-1">
            {chartDays.map((day, idx) => {
              const pct = Math.max(3, Math.round((day.total / maxChartVal) * 100));
              const shortVal =
                day.total >= 1000000
                  ? `${(day.total / 1000000).toFixed(1)}jt`
                  : day.total >= 1000
                  ? `${Math.round(day.total / 1000)}k`
                  : day.total > 0
                  ? String(day.total)
                  : '';

              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  onClick={() => setHoveredDayIdx(hoveredDayIdx === idx ? null : idx)}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                >
                  <div className="text-[10px] font-bold text-slate-800 h-4 tabular-nums">
                    {shortVal}
                  </div>
                  <div className="w-full max-w-[42px] flex-1 flex items-end justify-center">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24, delay: idx * 0.04 }}
                      className={`w-full rounded-t-lg transition-colors ${
                        day.total > 0
                          ? hoveredDayIdx === idx
                            ? 'bg-[#14532d]'
                            : 'bg-[#16a34a]'
                          : 'bg-slate-200'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 pt-2 px-1">
            {chartDays.map((day) => (
              <div
                key={day.key}
                className="flex-1 text-center text-[11px] font-medium text-slate-500 truncate"
              >
                {day.label}
              </div>
            ))}
          </div>
        </div>

        {/* Produk Terlaris */}
        <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <h3 className="text-[1.02rem] font-extrabold text-slate-900 mb-4">
            Sarana Pertanian Terlaris
          </h3>
          {metrics.topProducts.length === 0 ? (
            <div className="text-slate-500 text-center py-10 text-sm">
              Belum ada data penjualan pada periode ini.
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.topProducts.map(([name, qty]) => {
                const maxQty = metrics.topProducts[0][1] || 1;
                const widthPct = Math.round((qty / maxQty) * 100);
                return (
                  <div key={name}>
                    <div className="flex justify-between text-[0.84rem] font-semibold mb-1 gap-2">
                      <span className="truncate text-slate-800">{name}</span>
                      <span className="text-[#14532d] font-bold shrink-0 tabular-nums">
                        {qty} terjual
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full bg-[#16a34a] rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Peringatan Stok Menipis */}
      <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
        <h3 className="text-[1.02rem] font-extrabold text-[#d97706] mb-3">
          Peringatan Stok Menipis (Perlu Kulakan)
        </h3>
        {lowItems.length === 0 ? (
          <div className="text-[#14532d] font-semibold text-[0.86rem]">
            Semua stok sarana pertanian dalam kondisi aman.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {lowItems.map((p) => (
              <div
                key={p.id}
                className="bg-[#fffbeb] border border-[#fde68a] px-3 py-1.5 rounded-lg text-[0.82rem] text-slate-800"
              >
                <b>{p.name}</b> — Sisa:{' '}
                <span className="text-red-600 font-extrabold tabular-nums">
                  {p.stock} {p.unit}
                </span>{' '}
                (Min: {p.minStock ?? 5})
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
