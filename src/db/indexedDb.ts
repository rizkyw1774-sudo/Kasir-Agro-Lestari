import type {
  CashflowEntry,
  Customer,
  Ingredient,
  Product,
  SavedOrder,
  StockInRecord,
  StoreSettings,
  TransactionRecord,
  Wallet,
} from '../types/pos';
import { DEFAULT_SETTINGS, DEFAULT_WALLETS } from '../data/agroConstants';

const DB_NAME = 'CasheirsAgroDB';
const DB_VERSION = 1;
const LS_FALLBACK_KEY = 'CasheirsAgroFallbackStore_v1';

export const STORE_NAMES = [
  'products',
  'ingredients',
  'stock_in',
  'transactions',
  'saved_orders',
  'wallets',
  'cashflow',
  'customers',
  'settings',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;
let useFallbackStorage = false;
const memoryFallback = new Map<StoreName, Map<string, unknown>>();

function getFallbackStore(storeName: StoreName): Map<string, unknown> {
  if (memoryFallback.size === 0 && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
        STORE_NAMES.forEach((s) => {
          const map = new Map<string, unknown>();
          const entries = parsed[s] || {};
          Object.entries(entries).forEach(([k, v]) => map.set(k, v));
          memoryFallback.set(s, map);
        });
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }
  let store = memoryFallback.get(storeName);
  if (!store) {
    store = new Map<string, unknown>();
    memoryFallback.set(storeName, store);
  }
  return store;
}

function persistFallbackStore(): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized: Record<string, Record<string, unknown>> = {};
    STORE_NAMES.forEach((s) => {
      const map = memoryFallback.get(s);
      serialized[s] = map ? Object.fromEntries(map.entries()) : {};
    });
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(serialized));
  } catch {
    // Abaikan jika localStorage diblokir
  }
}

export function initDB(): Promise<IDBDatabase> {
  if (useFallbackStorage) {
    return Promise.reject(new Error('Fallback storage active'));
  }
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    useFallbackStorage = true;
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  dbPromise = new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const database = (e.target as IDBOpenDBRequest).result;
        STORE_NAMES.forEach((storeName) => {
          if (!database.objectStoreNames.contains(storeName)) {
            database.createObjectStore(storeName, { keyPath: 'id' });
          }
        });
      };

      request.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
      request.onerror = (e) => {
        useFallbackStorage = true;
        reject((e.target as IDBOpenDBRequest).error);
      };
    } catch (err) {
      useFallbackStorage = true;
      reject(err);
    }
  });
  return dbPromise;
}

export async function dbGetAll<T>(storeName: StoreName): Promise<T[]> {
  try {
    const db = await initDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return Array.from(getFallbackStore(storeName).values()) as T[];
  }
}

export async function dbPut<T>(storeName: StoreName, item: T): Promise<T> {
  try {
    const db = await initDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const rec = item as { id?: string };
    const key = String(rec.id || Date.now());
    getFallbackStore(storeName).set(key, item);
    persistFallbackStore();
    return item;
  }
}

export async function dbDelete(storeName: StoreName, id: string): Promise<void> {
  try {
    const db = await initDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    getFallbackStore(storeName).delete(id);
    persistFallbackStore();
  }
}

export async function dbClear(storeName: StoreName): Promise<void> {
  try {
    const db = await initDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    getFallbackStore(storeName).clear();
    persistFallbackStore();
  }
}

export async function seedInitialDataIfEmpty(): Promise<void> {
  const [existingProducts, existingWallets, existingSettings] = await Promise.all([
    dbGetAll<Product>('products'),
    dbGetAll<Wallet>('wallets'),
    dbGetAll<StoreSettings>('settings'),
  ]);

  if (existingWallets.length === 0 && existingProducts.length === 0) {
    for (const wallet of DEFAULT_WALLETS) {
      await dbPut('wallets', wallet);
    }
  }

  if (existingSettings.length === 0) {
    await dbPut('settings', DEFAULT_SETTINGS);
  }
}

export interface FullDbSnapshot {
  products: Product[];
  ingredients: Ingredient[];
  stockIn: StockInRecord[];
  transactions: TransactionRecord[];
  savedOrders: SavedOrder[];
  wallets: Wallet[];
  cashflow: CashflowEntry[];
  customers: Customer[];
  settings: StoreSettings;
}

export async function loadAllStateFromDB(): Promise<FullDbSnapshot> {
  const [
    products,
    ingredients,
    stockInRaw,
    txRaw,
    savedOrders,
    wallets,
    cashflowRaw,
    customers,
    settingsList,
  ] = await Promise.all([
    dbGetAll<Product>('products'),
    dbGetAll<Ingredient>('ingredients'),
    dbGetAll<StockInRecord>('stock_in'),
    dbGetAll<TransactionRecord>('transactions'),
    dbGetAll<SavedOrder>('saved_orders'),
    dbGetAll<Wallet>('wallets'),
    dbGetAll<CashflowEntry>('cashflow'),
    dbGetAll<Customer>('customers'),
    dbGetAll<StoreSettings>('settings'),
  ]);

  const stockIn = [...stockInRaw].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const transactions = [...txRaw].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const cashflow = [...cashflowRaw].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const settings: StoreSettings =
    settingsList.length > 0 ? { ...DEFAULT_SETTINGS, ...settingsList[0] } : DEFAULT_SETTINGS;

  return {
    products,
    ingredients,
    stockIn,
    transactions,
    savedOrders,
    wallets,
    cashflow,
    customers,
    settings,
  };
}
