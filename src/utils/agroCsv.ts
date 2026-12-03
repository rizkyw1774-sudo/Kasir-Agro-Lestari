const BOM = '\uFEFF';
const DELIM = ';';

function cell(v: unknown): string {
  const s = v == null ? '' : String(v);
  return /[;"\r\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildAgroCsv(rows: unknown[][]): string {
  return BOM + rows.map((r) => r.map(cell).join(DELIM)).join('\r\n') + '\r\n';
}

export function parseCsvRows(text: string): string[][] {
  let clean = String(text).replace(/^\uFEFF/, '');
  const lines0 = clean.split(/\r?\n/);
  if (/^sep=.$/i.test(lines0[0] || '')) {
    clean = lines0.slice(1).join('\n');
  }
  const first = clean.split(/\r?\n/).find((l) => l.trim()) || '';
  const cnt = (c: string) => first.split(c).length - 1;
  const counts: Record<string, number> = { ';': cnt(';'), ',': cnt(','), '\t': cnt('\t') };
  const d = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuote = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuote) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuote = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuote = true;
    } else if (ch === d) {
      row.push(cur.trim());
      cur = '';
    } else if (ch === '\n') {
      row.push(cur.trim());
      rows.push(row);
      row = [];
      cur = '';
    } else if (ch !== '\r') {
      cur += ch;
    }
  }
  row.push(cur.trim());
  rows.push(row);
  return rows;
}

function parseLocaleNumber(raw: unknown): number {
  let s = String(raw == null ? '' : raw)
    .trim()
    .replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+,\d+$/.test(s)) {
    s = s.replace(',', '.');
  } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    s = s.replace(/,/g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

const ALIAS: Record<string, string[]> = {
  sku: ['sku', 'kode', 'kode barang', 'kode sku'],
  name: ['nama barang', 'nama', 'nama produk', 'barang', 'produk', 'name'],
  unit: ['satuan', 'unit'],
  qty: ['jumlah', 'qty', 'kuantitas', 'jml'],
  category: ['kategori', 'category'],
  cost: ['harga modal', 'modal', 'hpp', 'harga beli', 'cost'],
  price: ['harga jual', 'jual', 'harga', 'price'],
  minStock: ['stok minimum', 'stok min', 'min stok', 'minimum', 'min stock', 'minstok'],
};

const normalizeHeader = (h: string) =>
  String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const simpleHash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16).toUpperCase();
};

export interface ParsedTransferPayload {
  format: 'agro-transfer-v1';
  id: string;
  from: string;
  items: { sku: string; name: string; unit: string; qty: number }[];
}

export interface ParsedCatalogPayload {
  format: 'agro-catalog-v1';
  from: string;
  items: {
    sku: string;
    name: string;
    category: string;
    unit: string;
    cost?: number;
    price?: number;
    minStock?: number;
  }[];
}

export function parseTransferOrCatalogFile(
  text: string
): ParsedTransferPayload | ParsedCatalogPayload | null {
  const trimmed = String(text).replace(/^\uFEFF/, '').trim();
  if (trimmed[0] === '{' || trimmed[0] === '[') {
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  const rows = parseCsvRows(text).filter((r) => r.some((c) => c !== ''));
  let meta: { type: string; id: string; from: string } | null = null;
  if (rows.length && /^#AGRO-/i.test(rows[0][0])) {
    meta = {
      type: rows[0][0].toUpperCase().replace('#AGRO-', ''),
      id: rows[0][1] || '',
      from: (rows[0][2] || '').toLowerCase(),
    };
    rows.shift();
  }

  const header = rows.shift();
  if (!header) return null;

  const map: Record<string, number> = {};
  header.forEach((h, i) => {
    const n = normalizeHeader(h);
    for (const k in ALIAS) {
      if (map[k] == null && ALIAS[k].includes(n)) map[k] = i;
    }
  });

  if (map.name == null) return null;
  const get = (r: string[], k: string) => (map[k] == null ? '' : r[map[k]] || '');
  const body = rows.filter((r) => get(r, 'name') && !/^\(contoh/i.test(get(r, 'name')));
  const isTransfer = meta
    ? meta.type === 'TRANSFER'
    : map.qty != null && map.price == null && map.category == null;
  const from = meta?.from || 'external';

  if (isTransfer) {
    if (map.qty == null) return null;
    return {
      format: 'agro-transfer-v1',
      id: meta?.id || 'CSV-' + simpleHash(trimmed),
      from,
      items: body.map((r) => ({
        sku: get(r, 'sku'),
        name: get(r, 'name'),
        unit: get(r, 'unit'),
        qty: parseLocaleNumber(get(r, 'qty')),
      })),
    };
  }

  const optNum = (r: string[], k: string) =>
    map[k] == null ? undefined : parseLocaleNumber(get(r, 'cost' === k ? 'cost' : k));

  return {
    format: 'agro-catalog-v1',
    from,
    items: body.map((r) => ({
      sku: get(r, 'sku'),
      name: get(r, 'name'),
      category: get(r, 'category'),
      unit: get(r, 'unit'),
      cost: optNum(r, 'cost'),
      price: optNum(r, 'price'),
      minStock: optNum(r, 'minStock'),
    })),
  };
}

const KNOWN_PREFIXES: [string, string][] = [
  ['pupuk', 'PPK'],
  ['alat', 'ALT'],
  ['benih', 'BNH'],
  ['bibit', 'BNH'],
  ['insektisida', 'INS'],
  ['fungisida', 'FNG'],
  ['herbisida', 'HRB'],
  ['pestisida', 'PST'],
  ['obat', 'OBT'],
  ['nutrisi', 'NTR'],
  ['pakan', 'PKN'],
];

export const AgroSku = {
  prefix(cat: string): string {
    const c = String(cat || '').toLowerCase();
    for (const [k, p] of KNOWN_PREFIXES) {
      if (c.includes(k)) return p;
    }
    const s = String(cat || '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
    if (!s) return 'BRG';
    let out = s[0];
    for (const ch of s.slice(1)) {
      if (out.length < 3 && !'AIUEO'.includes(ch)) out += ch;
    }
    for (const ch of s.slice(1)) {
      if (out.length < 3 && !out.includes(ch)) out += ch;
    }
    return (out + 'XX').slice(0, 3);
  },
  next(cat: string, existingSkus: (string | undefined)[]): string {
    const p = AgroSku.prefix(cat);
    const re = new RegExp(`^${p}-(\\d+)$`, 'i');
    const used = new Set(existingSkus.map((s) => String(s || '').trim().toUpperCase()));
    let max = 0;
    let width = 2;
    used.forEach((s) => {
      const m = re.exec(s);
      if (m) {
        max = Math.max(max, parseInt(m[1], 10));
        width = Math.max(width, m[1].length);
      }
    });
    let n = max + 1;
    let sku = '';
    do {
      sku = `${p}-${String(n++).padStart(width, '0')}`;
    } while (used.has(sku));
    return sku;
  },
};
