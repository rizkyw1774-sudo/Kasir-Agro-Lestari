export type ViewId =
  | 'pos'
  | 'saved'
  | 'history'
  | 'catalog'
  | 'finance'
  | 'reports'
  | 'customers'
  | 'settings';

export type CatalogTabId = 'products' | 'ingredients' | 'stockin';

export interface ProductVariant {
  name: string;
  price?: number;
  priceDiff?: number;
}

export interface ProductAddon {
  name: string;
  price: number;
}

export interface ProductRecipeItem {
  ingredientId: string;
  qty: number;
}

export interface Product {
  id: string;
  name: string;
  activeIngredient?: string;
  category: string;
  sku?: string;
  unit: string;
  cost: number;
  price: number;
  stock: number;
  minStock: number;
  imageBase64?: string;
  variants: ProductVariant[];
  addons: ProductAddon[];
  recipe: ProductRecipeItem[];
}

export interface Ingredient {
  id: string;
  name: string;
  stock: number;
  unit: string;
  cost: number;
}

export interface StockInRecord {
  id: string;
  createdAt: string;
  productId: string;
  productName: string;
  qty: number;
  newCost: number;
  supplier: string;
}

export interface CartItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  cost: number;
  qty: number;
  discount: number;
  isQuickItem?: boolean;
}

export interface TransactionRecord {
  id: string;
  createdAt: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  walletId: string;
  walletName: string;
  note: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  extraFee: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  status: 'completed' | 'returned';
}

export interface SavedOrder {
  id: string;
  label: string;
  note: string;
  updatedAt: string;
  customerId: string;
  items: CartItem[];
  discount: number;
  extraFee: number;
  useTax: boolean;
  total: number;
}

export interface Wallet {
  id: string;
  name: string;
  info?: string;
  balance: number;
}

export interface CashflowEntry {
  id: string;
  createdAt: string;
  type: 'expense' | 'income' | 'transfer';
  category: string;
  walletId: string;
  walletName: string;
  amount: number;
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
}

export type BluetoothTransportMode =
  | 'auto'
  | 'web_bluetooth'
  | 'apk_bridge'
  | 'rawbt'
  | 'btprint_app';

export interface StoreSettings {
  id: string;
  storeName: string;
  storeTagline: string;
  storeAddress: string;
  storePhone: string;
  taxRate: number;
  paperSize: '58' | '80' | 'a5';
  printWidth?: number;
  receiptFooter: string;
  logoBase64: string;
  customCategories?: string[];
  btMode?: BluetoothTransportMode;
  btDeviceName?: string;
  btCharWidth?: 32 | 42 | 48;
  btAutoCut?: boolean;
  btPrintLogo?: boolean;
  btBridgeName?: string;
}

export type ToastType = 'success' | 'error' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

export interface ReceiptModalPayload {
  title: string;
  paperSize: '58' | '80' | 'a5';
  receiptName: string;
  receiptText: string;
  customerPhone: string;
  mode: 'receipt' | 'warehouse_slip' | 'report_summary';
  tx?: TransactionRecord;
  slipItems?: CartItem[];
  reportSummary?: {
    revenue: string;
    grossProfit: string;
    expense: string;
    netProfit: string;
  };
}
