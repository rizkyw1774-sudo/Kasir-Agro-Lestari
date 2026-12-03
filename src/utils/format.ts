import type { ProductVariant } from '../types/pos';

export function formatRp(num: number | string | undefined | null): string {
  const n = Math.round(Number(num) || 0);
  return 'Rp ' + n.toLocaleString('id-ID');
}

export function formatNumber(num: number | string | undefined | null): string {
  return Number(num || 0).toLocaleString('id-ID', { maximumFractionDigits: 3 });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return (
    d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) +
    ' ' +
    d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    })
  );
}

export function variantPrice(v: ProductVariant, basePrice: number): number {
  if (v.price !== undefined && v.price !== null && String(v.price) !== '') {
    return Number(v.price) || 0;
  }
  return Number(basePrice || 0) + Number(v.priceDiff || 0);
}

export function compressImageToBase64(
  file: File,
  maxWidth = 360,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(e.target?.result || ''));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar'));
      img.src = String(e.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal memuat file gambar'));
    reader.readAsDataURL(file);
  });
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function hapticPulse(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported browsers
  }
}
