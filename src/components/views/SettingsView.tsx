import React, { useEffect, useState } from 'react';
import { Bluetooth, Download, Printer, Sparkles } from 'lucide-react';
import type { BluetoothTransportMode, StoreSettings } from '../../types/pos';
import {
  buildEscPosTestPrint,
  connectWebBluetoothPrinter,
  disconnectWebBluetoothPrinter,
  getConnectedBluetoothDeviceName,
  printViaBluetoothTransport,
} from '../../utils/bluetoothPrinter';
import { compressImageToBase64 } from '../../utils/format';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { SelectSheet, SpringModal } from '../ui/MotionPrimitives';

interface SettingsViewProps {
  settings: StoreSettings;
  onSaveSettings: (updated: StoreSettings) => void;
  onExportBackupJson: () => void;
  onImportBackupJson: (file: File) => void;
  onLoadSampleData: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onExportBackupJson,
  onImportBackupJson,
  onLoadSampleData,
  onToast,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [btBusy, setBtBusy] = useState(false);
  const [connectedBtName, setConnectedBtName] = useState(() => getConnectedBluetoothDeviceName());

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleConnectBle = async () => {
    setBtBusy(true);
    try {
      const name = await connectWebBluetoothPrinter();
      setConnectedBtName(name);
      const updated = { ...form, id: 'store_profile', btDeviceName: name };
      setForm(updated);
      onSaveSettings(updated);
      onToast(`Printer Bluetooth "${name}" terhubung`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghubungkan printer Bluetooth', 'error');
    } finally {
      setBtBusy(false);
    }
  };

  const handleDisconnectBle = () => {
    disconnectWebBluetoothPrinter();
    setConnectedBtName('');
    onToast('Koneksi Bluetooth diputus');
  };

  const handleTestBluetoothPrint = async () => {
    setBtBusy(true);
    try {
      const { bytes, plainText } = await buildEscPosTestPrint(form);
      const res = await printViaBluetoothTransport(bytes, plainText, form);
      setConnectedBtName(getConnectedBluetoothDeviceName());
      onToast(`Test print dikirim via ${res.via}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Test print Bluetooth gagal', 'error');
    } finally {
      setBtBusy(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file, 260, 0.8);
      setForm((prev) => ({ ...prev, logoBase64: compressed }));
      onToast('Logo toko siap disimpan');
    } catch {
      onToast('Gagal membaca file logo', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5">
        <h2 className="text-[1.02rem] font-extrabold text-slate-900 mb-4">
          Identitas Toko Pertanian & Struk
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSettings({ ...form, id: 'store_profile' });
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Nama Toko Pertanian
            </label>
            <input
              type="text"
              required
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Tagline / Subjudul Toko
            </label>
            <input
              type="text"
              value={form.storeTagline}
              onChange={(e) => setForm({ ...form, storeTagline: e.target.value })}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Alamat Lengkap Toko
            </label>
            <input
              type="text"
              value={form.storeAddress}
              onChange={(e) => setForm({ ...form, storeAddress: e.target.value })}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Nomor Telepon / WhatsApp Toko
            </label>
            <input
              type="text"
              value={form.storePhone}
              onChange={(e) => setForm({ ...form, storePhone: e.target.value })}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
                Tarif PPN Default (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) || 0 })}
                className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
              />
            </div>

            <div>
              <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
                Ukuran Kertas Thermal
              </label>
              <SelectSheet
                value={form.paperSize || '80'}
                onChange={(v) => setForm({ ...form, paperSize: v as '58' | '80' | 'a5' })}
                title="Ukuran Kertas Thermal"
                options={[
                  { value: '58', label: '58mm (Printer Bluetooth Kecil)' },
                  { value: '80', label: '80mm (Printer Kasir Meja)' },
                  { value: 'a5', label: 'A5 / A4 (Printer Biasa)' },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Lebar Area Cetak (mm) — opsional
            </label>
            <input
              type="number"
              min="30"
              max="210"
              placeholder="Kosong = otomatis (58mm→48, 80mm→72)"
              value={form.printWidth || ''}
              onChange={(e) =>
                setForm({ ...form, printWidth: Number(e.target.value) || 0 })
              }
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
            <div className="text-[0.72rem] text-slate-500 mt-1">
              Jika struk masih terpotong di sisi kanan, kecilkan angkanya (mis. 46 atau 70).
            </div>
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Ucapan Footer Struk
            </label>
            <input
              type="text"
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.9rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
            />
          </div>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Logo Toko (Otomatis Dikompresi ke IndexedDB)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.86rem]"
            />
            {form.logoBase64 && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={form.logoBase64}
                  alt="Logo Toko"
                  className="max-h-[60px] rounded-lg border border-[#e4e8e6]"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoBase64: '' })}
                  className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                >
                  Hapus Logo
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            Simpan Pengaturan Toko
          </button>
        </form>
      </div>

      {/* Backup & Restore */}
      <div className="bg-white border border-[#e4e8e6] rounded-[14px] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 h-fit">
        <h2 className="text-[1.02rem] font-extrabold text-slate-900 mb-3">
          Backup & Pemulihan Data
        </h2>
        <p className="text-[0.86rem] text-slate-500 mb-4 leading-relaxed">
          Seluruh data transaksi, katalog benih/pupuk/pestisida, stok, dan keuangan tersimpan
          langsung di <b>CasheirsAgroDB</b> pada perangkat ini. Unduh file backup JSON secara
          berkala untuk keamanan arsip toko.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onExportBackupJson}
            className="w-full py-2.5 px-4 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer"
          >
            Unduh Backup Lengkap (.JSON)
          </button>

          <label className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm text-center cursor-pointer">
            Pulihkan Data dari File Backup (.JSON)
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportBackupJson(f);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={onLoadSampleData}
            className="w-full py-2.5 px-4 rounded-xl bg-[#f0fdf4] hover:bg-[#dcfce7] text-[#14532d] border border-[#86efac] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer mt-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Isi Contoh Produk & Pelanggan Pertanian</span>
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer mt-1"
            >
              <Download className="w-4 h-4" />
              <span>Pasang Aplikasi Offline ke Perangkat</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-[#cbd5d0] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer mt-1"
            >
              <Download className="w-4 h-4" />
              <span>Cara Pasang di iPhone / iPad (Offline)</span>
            </button>
          )}
        </div>

        {/* Pengaturan Printer Bluetooth Thermal (APK Android / Web) */}
        <div className="mt-6 pt-5 border-t border-[#e4e8e6] space-y-3.5">
          <div className="flex items-center gap-2">
            <Bluetooth className="w-4 h-4 text-[#14532d]" />
            <h3 className="text-[0.98rem] font-extrabold text-slate-900">
              Printer Thermal Bluetooth & Android APK
            </h3>
          </div>
          <p className="text-[0.82rem] text-slate-500 leading-relaxed">
            Mendukung cetak langsung via Web Bluetooth (BLE), Bridge JS aplikasi HTML-to-APK
            Android, Cordova/AppInventor, RawBT Print Service, maupun aplikasi Bluetooth Print.
          </p>

          <div>
            <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
              Metode Koneksi Bluetooth
            </label>
            <SelectSheet
              value={form.btMode || 'auto'}
              onChange={(v) => {
                const updated = { ...form, btMode: v as BluetoothTransportMode };
                setForm(updated);
                onSaveSettings(updated);
              }}
              title="Metode Koneksi Bluetooth"
              options={[
                { value: 'auto', label: 'Otomatis (Bridge APK → Web Bluetooth → RawBT)' },
                { value: 'web_bluetooth', label: 'Web Bluetooth BLE Langsung' },
                { value: 'apk_bridge', label: 'Bridge Bawaan HTML-to-APK / Cordova' },
                { value: 'rawbt', label: 'RawBT Print Service (Android)' },
                { value: 'btprint_app', label: 'Aplikasi Bluetooth Print (Android)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
                Lebar Karakter Kertas
              </label>
              <SelectSheet
                value={String(form.btCharWidth || (form.paperSize === '58' ? 32 : 42))}
                onChange={(v) => {
                  const updated = { ...form, btCharWidth: Number(v) as 32 | 42 | 48 };
                  setForm(updated);
                  onSaveSettings(updated);
                }}
                title="Lebar Karakter Struk"
                options={[
                  { value: '32', label: '32 Kolom (58mm)' },
                  { value: '42', label: '42 Kolom (80mm Standar)' },
                  { value: '48', label: '48 Kolom (80mm Lebar)' },
                ]}
              />
            </div>

            <div>
              <label className="block text-[0.81rem] font-bold text-slate-700 mb-1">
                Nama Objek Bridge APK (Opsional)
              </label>
              <input
                type="text"
                placeholder="Mis. Android / Printer"
                value={form.btBridgeName || ''}
                onChange={(e) => setForm({ ...form, btBridgeName: e.target.value })}
                className="w-full bg-white border border-[#cbd5d0] rounded-[10px] px-3 py-2 text-[0.88rem] focus:outline-none focus:border-[#14532d] focus:ring-3 focus:ring-[#14532d]/15"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between gap-3 text-[0.84rem] font-semibold text-slate-700 cursor-pointer">
              <span>Potong Kertas Otomatis (Auto-Cut ESC/POS)</span>
              <input
                type="checkbox"
                checked={form.btAutoCut !== false}
                onChange={(e) => {
                  const updated = { ...form, btAutoCut: e.target.checked };
                  setForm(updated);
                  onSaveSettings(updated);
                }}
                className="ios-switch"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-[0.84rem] font-semibold text-slate-700 cursor-pointer">
              <span>Cetak Logo Toko ke Printer Bluetooth</span>
              <input
                type="checkbox"
                checked={Boolean(form.btPrintLogo)}
                onChange={(e) => {
                  const updated = { ...form, btPrintLogo: e.target.checked };
                  setForm(updated);
                  onSaveSettings(updated);
                }}
                className="ios-switch"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {connectedBtName ? (
              <button
                type="button"
                onClick={handleDisconnectBle}
                className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bluetooth className="w-4 h-4 text-[#14532d]" />
                <span>Putuskan ({connectedBtName})</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={btBusy}
                onClick={() => void handleConnectBle()}
                className="py-2.5 px-3 rounded-xl bg-[#0d9488] hover:opacity-90 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bluetooth className="w-4 h-4" />
                <span>{btBusy ? 'Menghubungkan…' : 'Hubungkan Printer BLE'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={btBusy}
              onClick={() => void handleTestBluetoothPrint()}
              className="py-2.5 px-3 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Test Print Bluetooth</span>
            </button>
          </div>
        </div>
      </div>

      <SpringModal
        open={showIOSGuide}
        onClose={() => setShowIOSGuide(false)}
        title="Pasang ke Layar Utama (iOS)"
        size="sm"
      >
        <div className="p-4 sm:p-5 space-y-3 text-sm text-slate-600">
          <p className="leading-relaxed">
            Agar aplikasi kasir bisa dibuka langsung seperti aplikasi native meski tanpa internet:
          </p>
          <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 font-medium">
            <li>Ketuk ikon <b>Bagikan (Share)</b> di bilah bawah Safari.</li>
            <li>Pilih <b>Tambahkan ke Layar Utama (Add to Home Screen)</b>.</li>
            <li>Ketuk <b>Tambah (Add)</b> di pojok kanan atas.</li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full py-2.5 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer mt-2"
          >
            Mengerti
          </button>
        </div>
      </SpringModal>
    </div>
  );
};
