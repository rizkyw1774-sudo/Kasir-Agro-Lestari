import React, { useRef, useState } from 'react';
import { Bluetooth, Printer } from 'lucide-react';
import type { ReceiptModalPayload, StoreSettings } from '../../types/pos';
import {
  buildEscPosPayload,
  getConnectedBluetoothDeviceName,
  printViaBluetoothTransport,
} from '../../utils/bluetoothPrinter';
import { formatDateTime, formatRp } from '../../utils/format';
import { renderReceiptToCanvas } from '../../utils/receiptCanvas';
import { SpringModal } from '../ui/MotionPrimitives';

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  payload: ReceiptModalPayload | null;
  settings: StoreSettings;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  open,
  onClose,
  payload,
  settings,
  onToast,
}) => {
  const paperRef = useRef<HTMLDivElement>(null);
  const [btPrinting, setBtPrinting] = useState(false);

  if (!payload) {
    return (
      <SpringModal open={false} onClose={onClose} title="">
        <div />
      </SpringModal>
    );
  }

  const copyReceiptText = async () => {
    const text = payload.receiptText || paperRef.current?.innerText || '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    onToast('Nota disalin ke clipboard');
  };

  const shareWhatsApp = () => {
    const text = payload.receiptText || paperRef.current?.innerText || '';
    const cleanPhone = (payload.customerPhone || '').replace(/[^0-9]/g, '');
    const waPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    const encoded = encodeURIComponent(text);
    const a = document.createElement('a');
    a.href = waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleBluetoothPrint = async () => {
    if (btPrinting) return;
    setBtPrinting(true);
    try {
      const { bytes, plainText } = await buildEscPosPayload(payload, settings);
      const res = await printViaBluetoothTransport(bytes, plainText, settings, payload);
      onToast(`Struk dikirim ke ${res.via}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mencetak ke printer Bluetooth', 'error');
    } finally {
      setBtPrinting(false);
    }
  };

  const saveImage = async (type: 'png' | 'jpeg') => {
    if (!paperRef.current) return;
    try {
      const cv = await renderReceiptToCanvas(paperRef.current, payload.paperSize, 2);
      const mime = type === 'jpeg' ? 'image/jpeg' : 'image/png';
      cv.toBlob(
        (blob) => {
          if (!blob) return onToast('Gagal membuat gambar struk', 'error');
          const a = document.createElement('a');
          const url = URL.createObjectURL(blob);
          a.href = url;
          a.download = `${payload.receiptName ? `Struk-${payload.receiptName}` : 'Struk'}.${
            type === 'jpeg' ? 'jpg' : 'png'
          }`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          onToast(`Struk disimpan sebagai ${type === 'jpeg' ? 'JPG' : 'PNG'}`);
        },
        mime,
        0.92
      );
    } catch (err) {
      onToast('Gagal menyimpan struk: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  };

  const printReceipt = () => {
    const z = payload.paperSize || '80';
    const custom = Number(settings.printWidth) || 0;
    const w = custom >= 30 && custom <= 210 ? custom : z === '58' ? 48 : z === 'a5' ? 130 : 72;

    let styleEl = document.getElementById('ag-print-page') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ag-print-page';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `${
      z === 'a5' ? '@page{size:A5 portrait;margin:6mm}' : '@page{margin:0}'
    }@media print{#printArea{width:${w}mm!important}.receipt-paper{padding-left:${
      z === 'a5' ? '0' : '1mm'
    }!important;padding-right:${z === 'a5' ? '0' : '1mm'}!important}}`;

    const prevTitle = document.title;
    if (payload.receiptName) document.title = `Nota-${payload.receiptName}`;
    const restoreTitle = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    window.addEventListener('afterprint', restoreTitle);
    setTimeout(() => {
      window.print();
      setTimeout(restoreTitle, 400);
    }, 60);
  };

  return (
    <SpringModal
      open={open}
      onClose={onClose}
      size={payload.paperSize === 'a5' ? 'md' : 'sm'}
      title={payload.title}
      bodyClassName="bg-slate-100 !p-3 sm:!p-5"
      footer={
        <div className="flex flex-wrap gap-1.5 w-full justify-end">
          <button
            type="button"
            onClick={copyReceiptText}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
          >
            Salin Nota
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            className="px-3 py-1.5 rounded-lg bg-[#0d9488] hover:opacity-90 text-white font-bold text-xs cursor-pointer"
          >
            Kirim WA
          </button>
          <button
            type="button"
            onClick={() => saveImage('png')}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
          >
            Simpan PNG
          </button>
          <button
            type="button"
            onClick={() => saveImage('jpeg')}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
          >
            Simpan JPG
          </button>
          <button
            type="button"
            disabled={btPrinting}
            onClick={() => void handleBluetoothPrint()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0d9488] hover:opacity-90 disabled:opacity-60 text-white font-bold text-xs cursor-pointer"
          >
            <Bluetooth className="w-3.5 h-3.5" />
            <span>
              {btPrinting
                ? 'Mengirim…'
                : getConnectedBluetoothDeviceName()
                ? `Cetak BT (${getConnectedBluetoothDeviceName()})`
                : 'Cetak Bluetooth'}
            </span>
          </button>
          <button
            type="button"
            onClick={printReceipt}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white font-bold text-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Struk</span>
          </button>
        </div>
      }
    >
      <div id="printArea">
        <div ref={paperRef} className={`receipt-paper size-${payload.paperSize || '80'}`}>
          {payload.mode === 'receipt' && payload.tx && (
            <>
              <div className="receipt-center text-center">
                {settings.logoBase64 && (
                  <img
                    src={settings.logoBase64}
                    alt="Logo"
                    className="max-h-[48px] mx-auto mb-1"
                  />
                )}
                <div className="font-extrabold text-[14px]">{settings.storeName}</div>
                <div>{settings.storeAddress}</div>
                <div>Telp/WA: {settings.storePhone}</div>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row receipt-row-meta">
                <span>Nota:</span>
                <span>{payload.tx.id}</span>
              </div>
              <div className="receipt-row receipt-row-meta">
                <span>Tgl :</span>
                <span>{formatDateTime(payload.tx.createdAt)}</span>
              </div>
              <div className="receipt-row receipt-row-meta">
                <span>Plg :</span>
                <span>{payload.tx.customerName}</span>
              </div>
              <div className="receipt-row receipt-row-meta">
                <span>Bayar:</span>
                <span>{payload.tx.walletName}</span>
              </div>
              {payload.tx.note && <div className="break-words mt-0.5">Ket : {payload.tx.note}</div>}
              <div className="receipt-divider" />
              <div className="space-y-1.5">
                {payload.tx.items.map((item, idx) => {
                  const lineTotal = Math.max(0, item.price * item.qty - (item.discount || 0));
                  return (
                    <div key={idx}>
                      <div className="font-semibold break-words leading-snug">{item.name}</div>
                      <div className="receipt-row text-slate-700">
                        <span>
                          {item.qty} {item.unit || ''} x {formatRp(item.price)}
                        </span>
                        <span>{formatRp(lineTotal)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row">
                <span>Subtotal</span>
                <span>{formatRp(payload.tx.subtotal)}</span>
              </div>
              {payload.tx.discount > 0 && (
                <div className="receipt-row">
                  <span>Diskon</span>
                  <span>-{formatRp(payload.tx.discount)}</span>
                </div>
              )}
              {payload.tx.tax > 0 && (
                <div className="receipt-row">
                  <span>PPN</span>
                  <span>{formatRp(payload.tx.tax)}</span>
                </div>
              )}
              {payload.tx.extraFee > 0 && (
                <div className="receipt-row">
                  <span>Ongkir/Packing</span>
                  <span>{formatRp(payload.tx.extraFee)}</span>
                </div>
              )}
              <div className="receipt-row font-extrabold text-[13px] mt-1">
                <span>TOTAL</span>
                <span>{formatRp(payload.tx.total)}</span>
              </div>
              <div className="receipt-row">
                <span>Diterima</span>
                <span>{formatRp(payload.tx.paidAmount)}</span>
              </div>
              <div className="receipt-row">
                <span>Kembali</span>
                <span>{formatRp(payload.tx.changeAmount)}</span>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-center text-center mt-1.5">
                <div>{settings.receiptFooter}</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Casheirs POS • Toko Pertanian
                </div>
              </div>
            </>
          )}

          {payload.mode === 'warehouse_slip' && payload.slipItems && (
            <>
              <div className="receipt-center text-center">
                <div className="font-extrabold text-[14px]">*** SLIP GUDANG ***</div>
                <div>{settings.storeName}</div>
                <div>{formatDateTime(new Date().toISOString())}</div>
              </div>
              <div className="receipt-divider" />
              {payload.slipItems.map((i, idx) => (
                <div key={idx} className="text-[13px] font-bold mb-1.5">
                  [ {i.qty} {i.unit || 'Pcs'} ] {i.name}
                </div>
              ))}
              <div className="receipt-divider" />
              <div className="receipt-center text-center">
                Cek fisik & kemasan sebelum diserahkan
              </div>
            </>
          )}

          {payload.mode === 'report_summary' && payload.reportSummary && (
            <>
              <div className="receipt-center text-center">
                <div className="font-extrabold text-[14px]">LAPORAN LABA RUGI</div>
                <div>{settings.storeName}</div>
                <div>Dicetak: {formatDateTime(new Date().toISOString())}</div>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row">
                <span>Total Omzet:</span>
                <span>{payload.reportSummary.revenue}</span>
              </div>
              <div className="receipt-row">
                <span>Laba Kotor:</span>
                <span>{payload.reportSummary.grossProfit}</span>
              </div>
              <div className="receipt-row">
                <span>Biaya Operasional:</span>
                <span>{payload.reportSummary.expense}</span>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-row font-extrabold">
                <span>LABA BERSIH:</span>
                <span>{payload.reportSummary.netProfit}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </SpringModal>
  );
};
