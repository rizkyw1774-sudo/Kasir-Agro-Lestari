import type { BluetoothTransportMode, ReceiptModalPayload, StoreSettings } from '../types/pos';
import { formatDateTime, formatRp } from './format';

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standar BLE Thermal Printer (RPP02N/MPT/Gprinter/Zjiang)
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star/Epson/Generic BLE Thermal
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC Transparent UART
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / JDY / SPP-over-BLE
  '0000ff00-0000-1000-8000-00805f9b34fb', // Chinese Thermal 58mm/80mm BLE
  '0000fee7-0000-1000-8000-00805f9b34fb', // Generic WeChat/POS BLE
  '0000ae30-0000-1000-8000-00805f9b34fb', // AE30 Thermal BLE
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service (NUS)
  '00001101-0000-1000-8000-00805f9b34fb', // SPP UUID hint
];

const KNOWN_ANDROID_BRIDGES = [
  'AndroidPrinter',
  'BluetoothPrinter',
  'BTPrinter',
  'PosPrinter',
  'ThermalPrinter',
  'thermalPrinter',
  'Android',
  'AndroidFunction',
  'WebAppInterface',
  'JSInterface',
  'AppInterface',
  'NativeBridge',
  'printer',
];

let activeBleDevice: BluetoothDevice | null = null;
let activeBleChar: BluetoothRemoteGATTCharacteristic | null = null;

function sanitizeAscii(input: string): string {
  return String(input || '')
    .replace(/[•·]/g, '*')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/×/g, 'x')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function encodeAsciiBytes(text: string): Uint8Array {
  const clean = sanitizeAscii(text);
  const out = new Uint8Array(clean.length);
  for (let i = 0; i < clean.length; i++) {
    out[i] = clean.charCodeAt(i) & 0x7f;
  }
  return out;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function wrapLine(text: string, width: number): string[] {
  const clean = sanitizeAscii(text).trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > width) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatTwoCols(left: string, right: string, width: number): string[] {
  const l = sanitizeAscii(left).trim();
  const r = sanitizeAscii(right).trim();
  if (l.length + r.length + 1 <= width) {
    const spaces = Math.max(1, width - l.length - r.length);
    return [l + ' '.repeat(spaces) + r];
  }
  if (r.length <= Math.floor(width * 0.55)) {
    const leftLines = wrapLine(l, Math.max(8, width - r.length - 1));
    return leftLines.map((ln, idx) => {
      if (idx === 0) {
        const sp = Math.max(1, width - ln.length - r.length);
        return ln + ' '.repeat(sp) + r;
      }
      return ln;
    });
  }
  return [...wrapLine(l, width), ...wrapLine(r, width).map((ln) => ln.padStart(width))];
}

function formatMetaRow(label: string, value: string, width: number): string[] {
  const l = sanitizeAscii(label).trim();
  const v = sanitizeAscii(value).trim();
  if (l.length + v.length + 1 <= width) {
    const sp = Math.max(1, width - l.length - v.length);
    return [l + ' '.repeat(sp) + v];
  }
  const avail = Math.max(10, width - l.length - 1);
  const valLines = wrapLine(v, avail);
  return valLines.map((ln, idx) => {
    if (idx === 0) {
      const sp = Math.max(1, width - l.length - ln.length);
      return l + ' '.repeat(sp) + ln;
    }
    return ln.padStart(width);
  });
}

async function imageBase64ToEscPosRaster(
  base64: string,
  maxWidthPx: number
): Promise<Uint8Array | null> {
  if (!base64 || typeof document === 'undefined') return null;
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = base64;
    });
    if (!img || !img.width || !img.height) return null;

    const targetW = Math.min(maxWidthPx, 240);
    const alignedW = Math.max(8, Math.floor(targetW / 8) * 8);
    const scale = alignedW / img.width;
    const h = Math.max(8, Math.min(140, Math.round(img.height * scale)));

    const canvas = document.createElement('canvas');
    canvas.width = alignedW;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, alignedW, h);
    ctx.drawImage(img, 0, 0, alignedW, h);
    const data = ctx.getImageData(0, 0, alignedW, h).data;

    const widthBytes = alignedW / 8;
    const header = new Uint8Array([
      0x1d,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      h & 0xff,
      (h >> 8) & 0xff,
    ]);
    const bitmap = new Uint8Array(widthBytes * h);

    for (let y = 0; y < h; y++) {
      for (let bx = 0; bx < widthBytes; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          const idx = (y * alignedW + x) * 4;
          const alpha = data[idx + 3];
          const lum =
            alpha < 128
              ? 255
              : 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          if (lum < 150) {
            byte |= 1 << (7 - bit);
          }
        }
        bitmap[y * widthBytes + bx] = byte;
      }
    }
    return concatBytes([header, bitmap, new Uint8Array([0x0a])]);
  } catch {
    return null;
  }
}

export function getCharWidth(settings: StoreSettings): 32 | 42 | 48 {
  if (settings.btCharWidth === 42 || settings.btCharWidth === 48 || settings.btCharWidth === 32) {
    return settings.btCharWidth;
  }
  return settings.paperSize === '58' ? 32 : 42;
}

export async function buildEscPosPayload(
  payload: ReceiptModalPayload,
  settings: StoreSettings
): Promise<{ bytes: Uint8Array; plainText: string }> {
  const width = getCharWidth(settings);
  const sep = '-'.repeat(width);
  const chunks: Uint8Array[] = [];
  const textLines: string[] = [];

  const ESC_INIT = new Uint8Array([0x1b, 0x40]);
  const ALIGN_LEFT = new Uint8Array([0x1b, 0x61, 0x00]);
  const ALIGN_CENTER = new Uint8Array([0x1b, 0x61, 0x01]);
  const BOLD_ON = new Uint8Array([0x1b, 0x45, 0x01]);
  const BOLD_OFF = new Uint8Array([0x1b, 0x45, 0x00]);
  const SIZE_NORMAL = new Uint8Array([0x1d, 0x21, 0x00]);
  const SIZE_TALL = new Uint8Array([0x1d, 0x21, 0x01]);

  const pushLine = (line: string) => {
    const clean = sanitizeAscii(line);
    textLines.push(clean);
    chunks.push(encodeAsciiBytes(clean + '\n'));
  };

  chunks.push(ESC_INIT);

  if (settings.btPrintLogo && settings.logoBase64 && payload.mode === 'receipt') {
    chunks.push(ALIGN_CENTER);
    const raster = await imageBase64ToEscPosRaster(
      settings.logoBase64,
      settings.paperSize === '58' ? 200 : 280
    );
    if (raster) chunks.push(raster);
  }

  if (payload.mode === 'receipt' && payload.tx) {
    const tx = payload.tx;
    chunks.push(ALIGN_CENTER, BOLD_ON, SIZE_TALL);
    wrapLine(settings.storeName, width).forEach(pushLine);
    chunks.push(SIZE_NORMAL, BOLD_OFF);
    wrapLine(settings.storeAddress, width).forEach(pushLine);
    if (settings.storePhone) wrapLine(`Telp/WA: ${settings.storePhone}`, width).forEach(pushLine);
    chunks.push(ALIGN_LEFT);
    pushLine(sep);

    formatMetaRow('Nota:', tx.id, width).forEach(pushLine);
    formatMetaRow('Tgl :', formatDateTime(tx.createdAt), width).forEach(pushLine);
    formatMetaRow('Plg :', tx.customerName, width).forEach(pushLine);
    formatMetaRow('Bayar:', tx.walletName, width).forEach(pushLine);
    if (tx.note) wrapLine(`Ket : ${tx.note}`, width).forEach(pushLine);
    pushLine(sep);

    for (const item of tx.items) {
      const lineTotal = Math.max(0, item.price * item.qty - (item.discount || 0));
      chunks.push(BOLD_ON);
      wrapLine(item.name, width).forEach(pushLine);
      chunks.push(BOLD_OFF);
      formatTwoCols(
        `${item.qty} ${item.unit || ''} x ${formatRp(item.price)}`,
        formatRp(lineTotal),
        width
      ).forEach(pushLine);
      if (item.discount > 0) {
        formatTwoCols('  Diskon Item', `-${formatRp(item.discount)}`, width).forEach(pushLine);
      }
    }

    pushLine(sep);
    formatTwoCols('Subtotal', formatRp(tx.subtotal), width).forEach(pushLine);
    if (tx.discount > 0) formatTwoCols('Diskon', `-${formatRp(tx.discount)}`, width).forEach(pushLine);
    if (tx.tax > 0) formatTwoCols('PPN', formatRp(tx.tax), width).forEach(pushLine);
    if (tx.extraFee > 0) {
      formatTwoCols('Ongkir/Packing', formatRp(tx.extraFee), width).forEach(pushLine);
    }
    chunks.push(BOLD_ON);
    formatTwoCols('TOTAL', formatRp(tx.total), width).forEach(pushLine);
    chunks.push(BOLD_OFF);
    formatTwoCols('Diterima', formatRp(tx.paidAmount), width).forEach(pushLine);
    formatTwoCols('Kembali', formatRp(tx.changeAmount), width).forEach(pushLine);
    pushLine(sep);

    chunks.push(ALIGN_CENTER);
    wrapLine(settings.receiptFooter, width).forEach(pushLine);
    pushLine('Casheirs POS * Toko Pertanian');
  } else if (payload.mode === 'warehouse_slip' && payload.slipItems) {
    chunks.push(ALIGN_CENTER, BOLD_ON, SIZE_TALL);
    pushLine('*** SLIP GUDANG ***');
    chunks.push(SIZE_NORMAL, BOLD_OFF);
    wrapLine(settings.storeName, width).forEach(pushLine);
    pushLine(formatDateTime(new Date().toISOString()));
    chunks.push(ALIGN_LEFT);
    pushLine(sep);
    payload.slipItems.forEach((item) => {
      chunks.push(BOLD_ON);
      wrapLine(`[${item.qty} ${item.unit || 'Pcs'}] ${item.name}`, width).forEach(pushLine);
      chunks.push(BOLD_OFF);
    });
    pushLine(sep);
    chunks.push(ALIGN_CENTER);
    wrapLine('Cek fisik & kemasan sebelum diserahkan', width).forEach(pushLine);
  } else if (payload.mode === 'report_summary' && payload.reportSummary) {
    chunks.push(ALIGN_CENTER, BOLD_ON, SIZE_TALL);
    pushLine('LAPORAN LABA RUGI');
    chunks.push(SIZE_NORMAL, BOLD_OFF);
    wrapLine(settings.storeName, width).forEach(pushLine);
    pushLine(`Dicetak: ${formatDateTime(new Date().toISOString())}`);
    chunks.push(ALIGN_LEFT);
    pushLine(sep);
    formatTwoCols('Total Omzet', payload.reportSummary.revenue, width).forEach(pushLine);
    formatTwoCols('Laba Kotor', payload.reportSummary.grossProfit, width).forEach(pushLine);
    formatTwoCols('Biaya Ops', payload.reportSummary.expense, width).forEach(pushLine);
    pushLine(sep);
    chunks.push(BOLD_ON);
    formatTwoCols('LABA BERSIH', payload.reportSummary.netProfit, width).forEach(pushLine);
    chunks.push(BOLD_OFF);
  } else {
    (payload.receiptText || '').split('\n').forEach((line) => {
      wrapLine(line, width).forEach(pushLine);
    });
  }

  // Feed 3 baris agar teks tidak terpotong oleh cutter / sobekan kertas
  chunks.push(ALIGN_LEFT, new Uint8Array([0x1b, 0x64, 0x03]));
  if (settings.btAutoCut !== false) {
    chunks.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00]));
  }

  return {
    bytes: concatBytes(chunks),
    plainText: textLines.join('\n'),
  };
}

export async function buildEscPosTestPrint(
  settings: StoreSettings
): Promise<{ bytes: Uint8Array; plainText: string }> {
  const width = getCharWidth(settings);
  const sep = '='.repeat(width);
  const chunks: Uint8Array[] = [];
  const lines: string[] = [];

  const add = (txt: string) => {
    const clean = sanitizeAscii(txt);
    lines.push(clean);
    chunks.push(encodeAsciiBytes(clean + '\n'));
  };

  chunks.push(new Uint8Array([0x1b, 0x40, 0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01]));
  add('TEST PRINTER BLUETOOTH');
  chunks.push(new Uint8Array([0x1b, 0x45, 0x00]));
  wrapLine(settings.storeName || 'Casheirs Toko Pertanian', width).forEach(add);
  chunks.push(new Uint8Array([0x1b, 0x61, 0x00]));
  add(sep);
  formatTwoCols('Lebar Karakter:', `${width} kolom`, width).forEach(add);
  formatTwoCols('Kertas:', settings.paperSize === '58' ? '58mm' : '80mm', width).forEach(add);
  formatTwoCols('Waktu:', formatDateTime(new Date().toISOString()), width).forEach(add);
  add(sep);
  chunks.push(new Uint8Array([0x1b, 0x61, 0x01]));
  add('Koneksi Printer Bluetooth Berhasil!');
  chunks.push(new Uint8Array([0x1b, 0x61, 0x00, 0x1b, 0x64, 0x03]));
  if (settings.btAutoCut !== false) {
    chunks.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00]));
  }

  return {
    bytes: concatBytes(chunks),
    plainText: lines.join('\n'),
  };
}

export function buildBluetoothPrintJsonUrl(
  payload: ReceiptModalPayload,
  settings: StoreSettings
): string {
  const items: Array<{
    type: number;
    content: string;
    bold?: number;
    align?: number;
    format?: number;
  }> = [];

  const pushRow = (content: string, opts?: { bold?: number; align?: number; format?: number }) => {
    items.push({
      type: 0,
      content: sanitizeAscii(content),
      bold: opts?.bold ?? 0,
      align: opts?.align ?? 0,
      format: opts?.format ?? 0,
    });
  };

  const width = getCharWidth(settings);
  const sep = '-'.repeat(width);

  if (payload.mode === 'receipt' && payload.tx) {
    const tx = payload.tx;
    pushRow(settings.storeName, { bold: 1, align: 1, format: 1 });
    pushRow(settings.storeAddress, { align: 1 });
    if (settings.storePhone) pushRow(`Telp/WA: ${settings.storePhone}`, { align: 1 });
    pushRow(sep);
    formatMetaRow('Nota:', tx.id, width).forEach((l) => pushRow(l));
    formatMetaRow('Tgl :', formatDateTime(tx.createdAt), width).forEach((l) => pushRow(l));
    formatMetaRow('Plg :', tx.customerName, width).forEach((l) => pushRow(l));
    formatMetaRow('Bayar:', tx.walletName, width).forEach((l) => pushRow(l));
    if (tx.note) pushRow(`Ket : ${tx.note}`);
    pushRow(sep);
    tx.items.forEach((item) => {
      const lineTotal = Math.max(0, item.price * item.qty - (item.discount || 0));
      pushRow(item.name, { bold: 1 });
      formatTwoCols(
        `${item.qty} ${item.unit || ''} x ${formatRp(item.price)}`,
        formatRp(lineTotal),
        width
      ).forEach((l) => pushRow(l));
    });
    pushRow(sep);
    formatTwoCols('Subtotal', formatRp(tx.subtotal), width).forEach((l) => pushRow(l));
    if (tx.discount > 0) formatTwoCols('Diskon', `-${formatRp(tx.discount)}`, width).forEach((l) => pushRow(l));
    if (tx.tax > 0) formatTwoCols('PPN', formatRp(tx.tax), width).forEach((l) => pushRow(l));
    if (tx.extraFee > 0) {
      formatTwoCols('Ongkir/Packing', formatRp(tx.extraFee), width).forEach((l) => pushRow(l));
    }
    formatTwoCols('TOTAL', formatRp(tx.total), width).forEach((l) => pushRow(l, { bold: 1 }));
    formatTwoCols('Diterima', formatRp(tx.paidAmount), width).forEach((l) => pushRow(l));
    formatTwoCols('Kembali', formatRp(tx.changeAmount), width).forEach((l) => pushRow(l));
    pushRow(sep);
    pushRow(settings.receiptFooter, { align: 1 });
    pushRow(' ');
    pushRow(' ');
  } else {
    (payload.receiptText || '').split('\n').forEach((line) => pushRow(line));
    pushRow(' ');
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(items));
  return `my.bluetoothprint.scheme://${uint8ToBase64(jsonBytes)}`;
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function isAndroidEnvironment(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

export function getConnectedBluetoothDeviceName(): string {
  if (activeBleDevice?.gatt?.connected && activeBleChar) {
    return activeBleDevice.name || 'Printer Bluetooth';
  }
  return '';
}

export function detectAndroidPrintBridges(customName?: string): string[] {
  if (typeof window === 'undefined') return [];
  const win = window as unknown as Record<string, unknown>;
  const candidates = Array.from(
    new Set([...(customName?.trim() ? [customName.trim()] : []), ...KNOWN_ANDROID_BRIDGES])
  );
  const found: string[] = [];

  for (const name of candidates) {
    const obj = win[name];
    if (obj && (typeof obj === 'object' || typeof obj === 'function')) {
      found.push(name);
    }
  }
  if (win.AppInventor && typeof (win.AppInventor as { setWebViewString?: unknown }).setWebViewString === 'function') {
    found.push('AppInventor');
  }
  if (win.bluetoothSerial) {
    found.push('Cordova BluetoothSerial');
  }
  if (win.Capacitor) {
    found.push('Capacitor');
  }
  return found;
}

async function resolveWritableCharacteristic(
  server: BluetoothRemoteGATTServer
): Promise<BluetoothRemoteGATTCharacteristic | null> {
  try {
    const services = await server.getPrimaryServices();
    for (const svc of services) {
      try {
        const chars = await svc.getCharacteristics();
        for (const c of chars) {
          if (c.properties.writeWithoutResponse || c.properties.write) {
            return c;
          }
        }
      } catch {
        // Lanjut periksa service berikutnya
      }
    }
  } catch {
    // Fallback query per UUID jika getPrimaryServices() tidak diizinkan
    for (const uuid of BLE_PRINTER_SERVICES) {
      try {
        const svc = await server.getPrimaryService(uuid);
        const chars = await svc.getCharacteristics();
        for (const c of chars) {
          if (c.properties.writeWithoutResponse || c.properties.write) {
            return c;
          }
        }
      } catch {
        // Lewati UUID yang tidak ada pada perangkat ini
      }
    }
  }
  return null;
}

export async function connectWebBluetoothPrinter(): Promise<string> {
  if (!isWebBluetoothSupported() || !navigator.bluetooth) {
    throw new Error(
      'Web Bluetooth tidak aktif di browser ini. Gunakan mode Bridge APK atau RawBT Print Service di Android.'
    );
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_PRINTER_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth yang dipilih tidak mendukung GATT.');
  }

  const server = await device.gatt.connect();
  const char = await resolveWritableCharacteristic(server);
  if (!char) {
    throw new Error(
      'Karakteristik tulis (Write) tidak ditemukan. Pastikan printer mendukung BLE atau gunakan RawBT.'
    );
  }

  device.addEventListener('gattserverdisconnected', () => {
    if (activeBleDevice?.id === device.id) {
      activeBleChar = null;
    }
  });

  activeBleDevice = device;
  activeBleChar = char;
  return device.name || 'Printer Bluetooth';
}

export function disconnectWebBluetoothPrinter(): void {
  try {
    if (activeBleDevice?.gatt?.connected) {
      activeBleDevice.gatt.disconnect();
    }
  } catch {
    // Abaikan error disconnect
  }
  activeBleDevice = null;
  activeBleChar = null;
}

async function ensureActiveBleCharacteristic(): Promise<BluetoothRemoteGATTCharacteristic | null> {
  if (activeBleDevice?.gatt?.connected && activeBleChar) {
    return activeBleChar;
  }

  if (activeBleDevice?.gatt) {
    try {
      const server = await activeBleDevice.gatt.connect();
      const char = await resolveWritableCharacteristic(server);
      if (char) {
        activeBleChar = char;
        return char;
      }
    } catch {
      // Lanjut cek getDevices
    }
  }

  if (isWebBluetoothSupported() && typeof navigator.bluetooth?.getDevices === 'function') {
    try {
      const permitted = await navigator.bluetooth.getDevices();
      for (const dev of permitted) {
        if (!dev.gatt) continue;
        try {
          const server = await dev.gatt.connect();
          const char = await resolveWritableCharacteristic(server);
          if (char) {
            activeBleDevice = dev;
            activeBleChar = char;
            return char;
          }
        } catch {
          // Perangkat mungkin sedang mati/di luar jangkauan
        }
      }
    } catch {
      // Abaikan jika getDevices tidak didukung
    }
  }

  return null;
}

async function writeEscPosOverBle(
  char: BluetoothRemoteGATTCharacteristic,
  bytes: Uint8Array
): Promise<void> {
  const chunkSize = 20;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const packet = new Uint8Array(bytes.subarray(i, i + chunkSize));
    if (char.properties.writeWithoutResponse && typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(packet);
    } else if (typeof char.writeValueWithResponse === 'function') {
      await char.writeValueWithResponse(packet);
    } else {
      await char.writeValue(packet);
    }
    await new Promise((r) => setTimeout(r, 18));
  }
}

function tryAndroidApkBridge(
  bytes: Uint8Array,
  plainText: string,
  customBridgeName?: string
): { handled: boolean; via: string } {
  if (typeof window === 'undefined') return { handled: false, via: '' };
  const win = window as unknown as Record<string, unknown>;
  const b64 = uint8ToBase64(bytes);

  const candidates = Array.from(
    new Set([...(customBridgeName?.trim() ? [customBridgeName.trim()] : []), ...KNOWN_ANDROID_BRIDGES])
  );

  for (const name of candidates) {
    const bridge = win[name] as Record<string, ((...args: unknown[]) => unknown) | undefined> | undefined;
    if (!bridge || typeof bridge !== 'object') continue;

    const base64Methods = [
      'printBase64',
      'printEscPosBase64',
      'printESC',
      'printRawBase64',
      'sendRawBase64',
      'writeBase64',
      'printBytesBase64',
      'sendBytesBase64',
    ];
    for (const fn of base64Methods) {
      if (typeof bridge[fn] === 'function') {
        bridge[fn]!(b64);
        return { handled: true, via: `${name}.${fn}()` };
      }
    }

    const textMethods = [
      'printText',
      'printReceipt',
      'printThermal',
      'printString',
      'print',
      'sendData',
      'writeText',
      'send',
    ];
    for (const fn of textMethods) {
      if (typeof bridge[fn] === 'function') {
        bridge[fn]!(plainText);
        return { handled: true, via: `${name}.${fn}()` };
      }
    }
  }

  // MIT App Inventor / Kodular / Niotron HTML Wrapper
  const appInventor = win.AppInventor as { setWebViewString?: (v: string) => void } | undefined;
  if (appInventor && typeof appInventor.setWebViewString === 'function') {
    appInventor.setWebViewString(
      JSON.stringify({
        type: 'CASHEIRS_BLUETOOTH_PRINT',
        base64: b64,
        text: plainText,
      })
    );
    return { handled: true, via: 'AppInventor.setWebViewString' };
  }

  // Cordova cordova-plugin-bluetooth-serial
  const btSerial = win.bluetoothSerial as
    | { write?: (data: Uint8Array | string, ok?: () => void, err?: (e: unknown) => void) => void }
    | undefined;
  if (btSerial && typeof btSerial.write === 'function') {
    btSerial.write(bytes);
    return { handled: true, via: 'Cordova bluetoothSerial.write()' };
  }

  // Cordova BTPrinter
  const btPrinter = win.BTPrinter as
    | {
        printPOSCommand?: (ok: () => void, err: (e: unknown) => void, b64: string) => void;
        printText?: (ok: () => void, err: (e: unknown) => void, txt: string) => void;
      }
    | undefined;
  if (btPrinter) {
    if (typeof btPrinter.printPOSCommand === 'function') {
      btPrinter.printPOSCommand(() => undefined, () => undefined, b64);
      return { handled: true, via: 'Cordova BTPrinter.printPOSCommand()' };
    }
    if (typeof btPrinter.printText === 'function') {
      btPrinter.printText(() => undefined, () => undefined, plainText);
      return { handled: true, via: 'Cordova BTPrinter.printText()' };
    }
  }

  return { handled: false, via: '' };
}

function triggerUriLaunch(uri: string): void {
  const a = document.createElement('a');
  a.href = uri;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function launchRawBtScheme(bytes: Uint8Array): void {
  const b64 = uint8ToBase64(bytes);
  triggerUriLaunch(`rawbt:base64,${b64}`);
}

export interface BluetoothPrintResult {
  via: string;
  deviceName?: string;
}

export async function printViaBluetoothTransport(
  bytes: Uint8Array,
  plainText: string,
  settings: StoreSettings,
  payloadForScheme?: ReceiptModalPayload
): Promise<BluetoothPrintResult> {
  const mode: BluetoothTransportMode = settings.btMode || 'auto';

  if (mode === 'apk_bridge') {
    const res = tryAndroidApkBridge(bytes, plainText, settings.btBridgeName);
    if (res.handled) return { via: res.via };
    throw new Error(
      'Bridge printer Android APK belum terdeteksi. Pastikan fitur Bluetooth Printer di builder HTML-to-APK aktif, atau ganti mode ke RawBT / Otomatis.'
    );
  }

  if (mode === 'rawbt') {
    launchRawBtScheme(bytes);
    return { via: 'RawBT Android Print Service' };
  }

  if (mode === 'btprint_app') {
    if (payloadForScheme) {
      triggerUriLaunch(buildBluetoothPrintJsonUrl(payloadForScheme, settings));
    } else {
      const items = plainText
        .split('\n')
        .map((line) => ({ type: 0, content: line, bold: 0, align: 0, format: 0 }));
      const b64 = uint8ToBase64(new TextEncoder().encode(JSON.stringify(items)));
      triggerUriLaunch(`my.bluetoothprint.scheme://${b64}`);
    }
    return { via: 'Aplikasi Bluetooth Print (Android)' };
  }

  if (mode === 'web_bluetooth') {
    let char = await ensureActiveBleCharacteristic();
    if (!char) {
      await connectWebBluetoothPrinter();
      char = activeBleChar;
    }
    if (!char) throw new Error('Gagal terhubung ke printer Bluetooth BLE.');
    await writeEscPosOverBle(char, bytes);
    return {
      via: `Web Bluetooth (${activeBleDevice?.name || 'BLE Printer'})`,
      deviceName: activeBleDevice?.name || 'BLE Printer',
    };
  }

  // MODE OTOMATIS:
  // 1. Jika sudah ada koneksi BLE aktif, langsung cetak tanpa dialog
  const existingBle = await ensureActiveBleCharacteristic();
  if (existingBle) {
    await writeEscPosOverBle(existingBle, bytes);
    return {
      via: `Web Bluetooth (${activeBleDevice?.name || 'BLE Printer'})`,
      deviceName: activeBleDevice?.name || 'BLE Printer',
    };
  }

  // 2. Cek Bridge bawaan APK Android (Website 2 APK, Cordova, AppInventor, dll.)
  const bridgeRes = tryAndroidApkBridge(bytes, plainText, settings.btBridgeName);
  if (bridgeRes.handled) {
    return { via: bridgeRes.via };
  }

  // 3. Jika Web Bluetooth tersedia, minta pilih printer BLE
  if (isWebBluetoothSupported()) {
    try {
      const name = await connectWebBluetoothPrinter();
      if (activeBleChar) {
        await writeEscPosOverBle(activeBleChar, bytes);
        return { via: `Web Bluetooth (${name})`, deviceName: name };
      }
    } catch (err) {
      // Jika di Android WebView Web Bluetooth diblokir/dibatalkan, jatuhkan ke RawBT
      if (!isAndroidEnvironment()) {
        throw err;
      }
    }
  }

  // 4. Fallback Android HTML-to-APK: RawBT Print Service
  if (isAndroidEnvironment()) {
    launchRawBtScheme(bytes);
    return { via: 'RawBT / Intent Bluetooth Android' };
  }

  throw new Error(
    'Perangkat ini tidak mendukung Web Bluetooth. Gunakan Chrome/Android dengan RawBT atau builder APK yang mengaktifkan Bridge Bluetooth.'
  );
}
