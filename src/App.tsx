import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AGRO_CATEGORIES,
  DEFAULT_SETTINGS,
  SAMPLE_CUSTOMERS,
  SAMPLE_INGREDIENTS,
  SAMPLE_PRODUCTS,
} from './data/agroConstants';
import {
  dbClear,
  dbDelete,
  dbPut,
  initDB,
  loadAllStateFromDB,
  seedInitialDataIfEmpty,
  STORE_NAMES,
} from './db/indexedDb';
import type {
  CartItem,
  CashflowEntry,
  Customer,
  Ingredient,
  Product,
  ReceiptModalPayload,
  SavedOrder,
  StockInRecord,
  StoreSettings,
  ToastMessage,
  ToastType,
  TransactionRecord,
  ViewId,
  Wallet,
} from './types/pos';
import { downloadFile, formatDateTime, formatRp, hapticPulse } from './utils/format';
import {
  AgroLogoLeafIcon,
  ChevronDownIcon,
  HamburgerMenuIcon,
  NavCatalogIcon,
  NavCustomersIcon,
  NavFinanceIcon,
  NavHistoryIcon,
  NavPosIcon,
  NavReportsIcon,
  NavSavedIcon,
  NavSettingsIcon,
  TabbarCatalogIcon,
  TabbarHistoryIcon,
  TabbarMoreIcon,
  TabbarSavedIcon,
} from './components/AgroIcons';
import {
  ConfirmDialog,
  type ConfirmState,
  SpringPopover,
  TextPromptDialog,
  ToastStack,
} from './components/ui/MotionPrimitives';
import { PosView } from './components/views/PosView';
import { SavedOrdersView } from './components/views/SavedOrdersView';
import { HistoryView } from './components/views/HistoryView';
import { CatalogView } from './components/views/CatalogView';
import { FinanceView } from './components/views/FinanceView';
import { ReportsView } from './components/views/ReportsView';
import { CustomersView } from './components/views/CustomersView';
import { SettingsView } from './components/views/SettingsView';
import { CheckoutModal } from './components/modals/CheckoutModal';
import { ProductModal } from './components/modals/ProductModal';
import { ReceiptModal } from './components/modals/ReceiptModal';
import { TransferModal, type TransferTab } from './components/modals/TransferModal';
import {
  CashflowModal,
  CustomerModal,
  IngredientModal,
  PromptValueModal,
  QuickItemModal,
  RestockModal,
  SaveOrderModal,
  VariantModal,
  WalletModal,
  WalletTransferModal,
} from './components/modals/PosSubModals';

const VIEW_TITLES: Record<ViewId, string> = {
  pos: 'Kasir Pertanian',
  saved: 'Bon Petani & Pesanan Belum Lunas',
  history: 'Riwayat Nota Penjualan',
  catalog: 'Katalog Sarana Pertanian, Repack & Stok',
  finance: 'Dompet & Arus Kas Toko',
  reports: 'Laporan Penjualan & Laba Rugi',
  customers: 'Database Pelanggan & Petani',
  settings: 'Pengaturan Toko & Backup',
};

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('pos');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);

  // Database State
  const [products, setProducts] = useState<Product[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [stockIn, setStockIn] = useState<StockInRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [cashflow, setCashflow] = useState<CashflowEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  // POS Cart State
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [posSearch, setPosSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [cartNote, setCartNote] = useState('');
  const [cartDiscount, setCartDiscount] = useState(0);
  const [cartExtraFee, setCartExtraFee] = useState(0);
  const [useTax, setUseTax] = useState(false);
  const [activeSavedOrderId, setActiveSavedOrderId] = useState<string | null>(null);
  const [activeSavedOrderLabel, setActiveSavedOrderLabel] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  // Mobile FAB Visibility
  const cartPanelRef = useRef<HTMLDivElement | null>(null);
  const posSearchRef = useRef<HTMLInputElement | null>(null);
  const [cartPanelVisible, setCartPanelVisible] = useState(false);

  // Toasts & Confirm
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  // Modal States
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [quickItemOpen, setQuickItemOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [saveOrderOpen, setSaveOrderOpen] = useState(false);
  const [receiptPayload, setReceiptPayload] = useState<ReceiptModalPayload | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [restockOpen, setRestockOpen] = useState(false);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [walletTransferOpen, setWalletTransferOpen] = useState(false);
  const [cashflowModalOpen, setCashflowModalOpen] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTab, setTransferTab] = useState<TransferTab>('recv');

  const [promptConfig, setPromptConfig] = useState<{
    open: boolean;
    title: string;
    description: string;
    defaultValue: number;
    showMode: boolean;
    onSubmit: (val: number, mode: 'rp' | 'pct') => void;
  }>({
    open: false,
    title: '',
    description: '',
    defaultValue: 0,
    showMode: false,
    onSubmit: () => {},
  });

  const [textPromptConfig, setTextPromptConfig] = useState<{
    open: boolean;
    title: string;
    description: string;
    onSubmit: (val: string) => void;
  }>({
    open: false,
    title: '',
    description: '',
    onSubmit: () => {},
  });

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const askConfirm = useCallback(
    (title: string, message: string, okLabel: string, onConfirm: () => void) => {
      hapticPulse(12);
      setConfirmState({ open: true, title, message, okLabel, onConfirm });
    },
    []
  );

  const refreshDB = useCallback(async () => {
    const snap = await loadAllStateFromDB();
    setProducts(snap.products);
    setIngredients(snap.ingredients);
    setStockIn(snap.stockIn);
    setTransactions(snap.transactions);
    setSavedOrders(snap.savedOrders);
    setWallets(snap.wallets);
    setCashflow(snap.cashflow);
    setCustomers(snap.customers);
    setSettings(snap.settings);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await initDB();
        await seedInitialDataIfEmpty();
        await refreshDB();
      } catch (err) {
        showToast(
          'Gagal memuat database lokal: ' + (err instanceof Error ? err.message : String(err)),
          'error'
        );
      }
    })();
  }, [refreshDB, showToast]);

  // Topbar shadow on scroll, resize handler, pointer ripple & auto-select numeric input
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    const onResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false);
    };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion || e.button !== 0) return;
      const target = (e.target as HTMLElement | null)?.closest(
        'button:not([disabled])'
      ) as HTMLElement | null;
      if (!target || target.classList.contains('ios-switch')) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ripple = document.createElement('span');
      const size = Math.max(rect.width, rect.height) * 1.9;
      ripple.className = 'ag-rp';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);
    };
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLInputElement | null;
      if (el && el.tagName === 'INPUT' && el.type === 'number') {
        try {
          el.select();
        } catch {
          // ignore unselectable input types
        }
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  // Observe Cart Panel for mobile floating bar
  useEffect(() => {
    if (!cartPanelRef.current || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => setCartPanelVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.15 }
    );
    obs.observe(cartPanelRef.current);
    return () => obs.disconnect();
  }, [activeView]);

  // All Categories (default + custom + used)
  const allCategories = useMemo(() => {
    const custom = settings.customCategories || [];
    const used = products.map((p) => p.category).filter(Boolean);
    const base = AGRO_CATEGORIES.filter((c) => c !== 'Semua');
    return ['Semua', ...new Set([...base, ...custom, ...used])];
  }, [settings.customCategories, products]);

  // Cart Totals
  const totals = useMemo(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + Math.max(0, item.price * item.qty - (item.discount || 0)),
      0
    );
    const afterDiscount = Math.max(0, subtotal - cartDiscount);
    const tax = useTax ? Math.round((afterDiscount * Number(settings.taxRate || 0)) / 100) : 0;
    const grandTotal = afterDiscount + tax + cartExtraFee;
    return { subtotal, discount: cartDiscount, tax, extraFee: cartExtraFee, grandTotal };
  }, [cart, cartDiscount, useTax, settings.taxRate, cartExtraFee]);

  const switchView = useCallback((v: ViewId) => {
    setActiveView(v);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Cart Actions
  const addItemToCart = useCallback(
    (newItem: CartItem) => {
      if (!newItem.isQuickItem) {
        const prod = products.find((p) => p.id === newItem.productId);
        if (prod) {
          const inCart = cart
            .filter((i) => i.productId === prod.id)
            .reduce((a, i) => a + Number(i.qty), 0);
          if (Number(prod.stock || 0) <= 0) {
            showToast(`Stok ${prod.name} habis`, 'warning');
            return;
          }
          if (inCart + Number(newItem.qty) > Number(prod.stock)) {
            showToast(`Stok ${prod.name} hanya tersisa ${prod.stock} ${prod.unit || ''}`, 'warning');
            return;
          }
        }
      }

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.productId === newItem.productId &&
            i.name === newItem.name &&
            i.price === newItem.price
        );
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx ? { ...item, qty: Number((item.qty + newItem.qty).toFixed(2)) } : item
          );
        }
        return [...prev, { ...newItem }];
      });
    },
    [products, cart, showToast]
  );

  const handleProductClick = (prod: Product) => {
    const hasVariants = prod.variants && prod.variants.length > 0;
    const hasAddons = prod.addons && prod.addons.length > 0;
    if (hasVariants || hasAddons) {
      setVariantProduct(prod);
    } else {
      addItemToCart({
        productId: prod.id,
        name: prod.name,
        unit: prod.unit || 'Pcs',
        price: prod.price,
        cost: prod.cost || 0,
        qty: 1,
        discount: 0,
      });
    }
  };

  const updateCartItemQty = (index: number, delta: number) => {
    const target = cart[index];
    if (!target) return;
    if (delta > 0 && !target.isQuickItem) {
      const prod = products.find((p) => p.id === target.productId);
      const inCart = cart
        .filter((i) => i.productId === target.productId)
        .reduce((a, i) => a + Number(i.qty), 0);
      if (prod && inCart + delta > Number(prod.stock || 0)) {
        showToast(`Stok ${prod.name} hanya tersisa ${prod.stock} ${prod.unit || ''}`, 'warning');
        return;
      }
    }
    setCart((prev) =>
      prev
        .map((item, i) =>
          i === index ? { ...item, qty: Number((item.qty + delta).toFixed(2)) } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const clearCart = () => {
    setCart([]);
    setCartDiscount(0);
    setCartExtraFee(0);
    setActiveSavedOrderId(null);
    setActiveSavedOrderLabel('');
    setCartNote('');
    setUseTax(false);
  };

  const openPromptItemDiscount = (index: number) => {
    const item = cart[index];
    if (!item) return;
    setPromptConfig({
      open: true,
      title: `Diskon Item: ${item.name}`,
      description: 'Masukkan nominal potongan diskon untuk item ini (Rp):',
      defaultValue: item.discount || 0,
      showMode: false,
      onSubmit: (val) => {
        setCart((prev) =>
          prev.map((it, i) => (i === index ? { ...it, discount: Math.max(0, val) } : it))
        );
      },
    });
  };

  const openPromptCartDiscount = () => {
    setPromptConfig({
      open: true,
      title: 'Diskon Total Nota',
      description: 'Pilih jenis potongan diskon (Rp atau % dari subtotal):',
      defaultValue: cartDiscount,
      showMode: true,
      onSubmit: (val, mode) => {
        setCartDiscount(
          mode === 'pct' ? Math.round((totals.subtotal * Math.min(100, val)) / 100) : val
        );
      },
    });
  };

  const openPromptExtraFee = () => {
    setPromptConfig({
      open: true,
      title: 'Biaya Ongkir / Packing',
      description: 'Masukkan nominal ongkos kirim atau biaya packing (Rp):',
      defaultValue: cartExtraFee,
      showMode: false,
      onSubmit: (val) => setCartExtraFee(Math.max(0, val)),
    });
  };

  const openCheckoutModal = useCallback(() => {
    if (cart.length === 0) {
      showToast('Tambahkan item ke nota terlebih dahulu', 'warning');
      return;
    }
    setCheckoutOpen(true);
  }, [cart.length, showToast]);

  // Keyboard shortcuts (/ for search, F8 for checkout)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName || '';
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        switchView('pos');
        setTimeout(() => {
          posSearchRef.current?.focus();
          posSearchRef.current?.select();
        }, 60);
      }
      if (e.key === 'F8') {
        e.preventDefault();
        openCheckoutModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCheckoutModal, switchView]);

  // Show Receipt Helper
  const showReceiptForTx = (tx: TransactionRecord) => {
    const lines = [
      `*${settings.storeName}*`,
      settings.storeAddress,
      `No. Nota: ${tx.id}`,
      `Tanggal: ${formatDateTime(tx.createdAt)}`,
      `Pelanggan: ${tx.customerName}`,
      '------------------------------',
      ...tx.items.map(
        (i) =>
          `${i.qty} ${i.unit || ''} ${i.name} = ${formatRp(i.price * i.qty - (i.discount || 0))}`
      ),
      '------------------------------',
      `TOTAL: *${formatRp(tx.total)}*`,
      `Bayar (${tx.walletName}): ${formatRp(tx.paidAmount)}`,
      `Kembali: ${formatRp(tx.changeAmount)}`,
      '',
      settings.receiptFooter,
    ];

    setReceiptPayload({
      title: `Nota #${tx.id}`,
      paperSize: settings.paperSize || '80',
      receiptName: tx.id,
      receiptText: lines.join('\n'),
      customerPhone: tx.customerPhone || '',
      mode: 'receipt',
      tx,
    });
    setReceiptOpen(true);
  };

  const previewWarehouseSlip = () => {
    if (cart.length === 0) {
      showToast('Keranjang masih kosong', 'warning');
      return;
    }
    const text = [
      '*** SLIP GUDANG ***',
      settings.storeName,
      formatDateTime(new Date().toISOString()),
      '------------------------------',
      ...cart.map((i) => `[ ${i.qty} ${i.unit || 'Pcs'} ] ${i.name}`),
      '------------------------------',
      'Cek fisik & kemasan sebelum diserahkan',
    ].join('\n');

    setReceiptPayload({
      title: 'Slip Pengambilan Barang Gudang',
      paperSize: settings.paperSize || '80',
      receiptName: 'SLIP-GUDANG',
      receiptText: text,
      customerPhone: '',
      mode: 'warehouse_slip',
      slipItems: cart,
    });
    setReceiptOpen(true);
  };

  // Checkout Execution
  const handleCompleteCheckout = async (walletId: string, paidAmount: number) => {
    if (checkoutBusy || cart.length === 0) return;
    if (paidAmount < totals.grandTotal) {
      showToast('Nominal pembayaran kurang dari total tagihan', 'error');
      return;
    }

    setCheckoutBusy(true);
    try {
      const wallet = wallets.find((w) => w.id === walletId) || wallets[0];
      const customer = customers.find((c) => c.id === selectedCustomerId);

      const txRecord: TransactionRecord = {
        id: 'NOTA-' + Date.now().toString().slice(-7) + Math.floor(Math.random() * 90 + 10),
        createdAt: new Date().toISOString(),
        customerId: selectedCustomerId || '',
        customerName: customer ? customer.name : 'Pelanggan Umum',
        customerPhone: customer ? customer.phone : '',
        walletId: wallet ? wallet.id : '',
        walletName: wallet ? wallet.name : 'Kas Laci Toko',
        note: cartNote.trim(),
        items: JSON.parse(JSON.stringify(cart)),
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        extraFee: totals.extraFee,
        total: totals.grandTotal,
        paidAmount,
        changeAmount: paidAmount - totals.grandTotal,
        status: 'completed',
      };

      await dbPut('transactions', txRecord);

      for (const item of cart) {
        if (item.isQuickItem) continue;
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          const updatedProd = {
            ...prod,
            stock: Number(prod.stock || 0) - Number(item.qty),
          };
          await dbPut('products', updatedProd);

          if (prod.recipe && prod.recipe.length > 0) {
            for (const r of prod.recipe) {
              const ing = ingredients.find((i) => i.id === r.ingredientId);
              if (ing) {
                await dbPut('ingredients', {
                  ...ing,
                  stock: Number(ing.stock || 0) - Number(r.qty) * Number(item.qty),
                });
              }
            }
          }
        }
      }

      if (wallet) {
        await dbPut('wallets', {
          ...wallet,
          balance: Number(wallet.balance || 0) + totals.grandTotal,
        });
      }

      if (activeSavedOrderId) {
        await dbDelete('saved_orders', activeSavedOrderId);
      }

      await refreshDB();
      clearCart();
      setCheckoutOpen(false);
      showToast('Transaksi selesai! Stok otomatis terbarui.');
      showReceiptForTx(txRecord);
    } catch (err) {
      showToast(
        'Transaksi gagal disimpan: ' + (err instanceof Error ? err.message : String(err)),
        'error'
      );
    } finally {
      setCheckoutBusy(false);
    }
  };

  // Save Bon (Saved Order)
  const handleSaveOrder = async (label: string, note: string) => {
    await dbPut('saved_orders', {
      id: activeSavedOrderId || 'BON-' + Date.now().toString().slice(-6),
      label,
      note,
      updatedAt: new Date().toISOString(),
      customerId: selectedCustomerId,
      items: JSON.parse(JSON.stringify(cart)),
      discount: cartDiscount,
      extraFee: cartExtraFee,
      useTax,
      total: totals.grandTotal,
    });
    await refreshDB();
    clearCart();
    showToast(`Bon "${label}" berhasil disimpan`);
  };

  const handleResumeOrder = (ord: SavedOrder) => {
    setCart(JSON.parse(JSON.stringify(ord.items)));
    setCartDiscount(ord.discount || 0);
    setCartExtraFee(ord.extraFee || 0);
    setActiveSavedOrderId(ord.id);
    setActiveSavedOrderLabel(ord.label);
    setUseTax(Boolean(ord.useTax));
    setSelectedCustomerId(ord.customerId || '');
    setCartNote(ord.note || '');
    switchView('pos');
    showToast(`Bon "${ord.label}" siap dilunasi`);
  };

  // Return Transaction
  const handleReturnTransaction = async (tx: TransactionRecord) => {
    if (tx.status === 'returned') return;
    askConfirm(
      `Retur Nota ${tx.id}?`,
      'Stok barang akan dikembalikan dan saldo dompet akan dipotong sesuai total nota.',
      'Ya, Retur',
      async () => {
        for (const item of tx.items) {
          if (item.isQuickItem) continue;
          const prod = products.find((p) => p.id === item.productId);
          if (prod) {
            await dbPut('products', {
              ...prod,
              stock: Number(prod.stock || 0) + Number(item.qty),
            });
            if (prod.recipe && prod.recipe.length > 0) {
              for (const r of prod.recipe) {
                const ing = ingredients.find((i) => i.id === r.ingredientId);
                if (ing) {
                  await dbPut('ingredients', {
                    ...ing,
                    stock: Number(ing.stock || 0) + Number(r.qty) * Number(item.qty),
                  });
                }
              }
            }
          }
        }
        const wallet = wallets.find((w) => w.id === tx.walletId);
        if (wallet) {
          await dbPut('wallets', {
            ...wallet,
            balance: Number(wallet.balance || 0) - Number(tx.total || 0),
          });
        }
        await dbPut('transactions', { ...tx, status: 'returned' });
        await refreshDB();
        showToast(`Nota ${tx.id} diretur. Stok & saldo dompet disesuaikan.`);
      }
    );
  };

  // CSV Exports / Imports
  const exportTransactionsCsv = () => {
    const headers = [
      'No_Nota',
      'Waktu',
      'Pelanggan',
      'Dompet',
      'Subtotal',
      'Diskon',
      'PPN',
      'Total',
      'Status',
    ];
    const rows = transactions.map((t) => [
      t.id,
      `"${formatDateTime(t.createdAt)}"`,
      `"${t.customerName}"`,
      `"${t.walletName}"`,
      t.subtotal,
      t.discount,
      t.tax,
      t.total,
      t.status || 'completed',
    ]);
    downloadFile(
      'casheirs-agro-transaksi.csv',
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
      'text/csv;charset=utf-8;'
    );
    showToast('Laporan transaksi diekspor ke CSV');
  };

  const exportProductsCsv = () => {
    const headers = [
      'Nama',
      'Bahan_Aktif',
      'Kode',
      'Kategori',
      'Modal_HPP',
      'Harga_Jual',
      'Stok',
      'Satuan',
    ];
    const rows = products.map((p) => [
      `"${(p.name || '').replace(/"/g, '""')}"`,
      `"${(p.activeIngredient || '').replace(/"/g, '""')}"`,
      `"${p.sku || ''}"`,
      `"${p.category || 'Benih & Bibit'}"`,
      p.cost || 0,
      p.price || 0,
      p.stock || 0,
      `"${p.unit || 'Pcs'}"`,
    ]);
    downloadFile(
      'casheirs-agro-produk.csv',
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
      'text/csv;charset=utf-8;'
    );
    showToast('Katalog produk pertanian diekspor ke CSV');
  };

  const importProductsCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const lines = String(ev.target?.result || '')
        .split(/\r?\n/)
        .filter(Boolean);
      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (!cols[0]) continue;
        await dbPut('products', {
          id: `ag_csv_${Date.now()}_${i}`,
          name: cols[0],
          activeIngredient: cols[1] || '',
          sku: cols[2] || '',
          category: cols[3] || 'Benih & Bibit',
          cost: Number(cols[4]) || 0,
          price: Number(cols[5]) || 0,
          stock: Number(cols[6]) || 0,
          minStock: 5,
          unit: cols[7] || 'Pcs',
          variants: [],
          addons: [],
          recipe: [],
        });
        imported++;
      }
      await refreshDB();
      showToast(`${imported} produk pertanian berhasil diimpor`);
    };
    reader.readAsText(file);
  };

  const exportCustomersCsv = () => {
    const headers = ['Nama', 'No_WA', 'Alamat_Desa'];
    const rows = customers.map((c) => [`"${c.name}"`, `"${c.phone || ''}"`, `"${c.address || ''}"`]);
    downloadFile(
      'casheirs-agro-pelanggan.csv',
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
      'text/csv;charset=utf-8;'
    );
    showToast('Data pelanggan diekspor ke CSV');
  };

  const importCustomersCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const lines = String(ev.target?.result || '')
        .split(/\r?\n/)
        .filter(Boolean);
      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (!cols[0]) continue;
        await dbPut('customers', {
          id: `c_csv_${Date.now()}_${i}`,
          name: cols[0],
          phone: cols[1] || '',
          address: cols[2] || '',
        });
        imported++;
      }
      await refreshDB();
      showToast(`${imported} pelanggan berhasil diimpor`);
    };
    reader.readAsText(file);
  };

  const exportFullBackupJson = async () => {
    const snap = await loadAllStateFromDB();
    const dataObj = {
      products: snap.products,
      ingredients: snap.ingredients,
      stock_in: snap.stockIn,
      transactions: snap.transactions,
      saved_orders: snap.savedOrders,
      wallets: snap.wallets,
      cashflow: snap.cashflow,
      customers: snap.customers,
      settings: [snap.settings],
    };
    const backup = {
      app: 'Casheirs Agro POS',
      exportedAt: new Date().toISOString(),
      data: dataObj,
    };
    downloadFile(
      `casheirs-agro-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(backup, null, 2),
      'application/json'
    );
    showToast('Backup JSON berhasil diunduh');
  };

  const importFullBackupJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        if (!parsed.data) throw new Error('Format file backup tidak valid');
        for (const storeName of STORE_NAMES) {
          if (Array.isArray(parsed.data[storeName])) {
            await dbClear(storeName);
            for (const record of parsed.data[storeName]) {
              await dbPut(storeName, record);
            }
          }
        }
        await refreshDB();
        showToast('Database berhasil dipulihkan dari backup!');
      } catch (err) {
        showToast(
          'Gagal memulihkan backup: ' + (err instanceof Error ? err.message : String(err)),
          'error'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSampleData = async () => {
    for (const ing of SAMPLE_INGREDIENTS) await dbPut('ingredients', ing);
    for (const p of SAMPLE_PRODUCTS) await dbPut('products', p);
    for (const c of SAMPLE_CUSTOMERS) await dbPut('customers', c);
    await refreshDB();
    showToast('Contoh katalog & pelanggan toko pertanian dimuat');
  };

  const navItems: {
    id: ViewId;
    label: string;
    shortLabel?: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'pos', label: 'Kasir Pertanian', shortLabel: 'Kasir', icon: <NavPosIcon size={18} /> },
    {
      id: 'saved',
      label: 'Bon / Bayar Nanti',
      shortLabel: 'Bon',
      icon: <NavSavedIcon size={18} />,
      badge: savedOrders.length,
    },
    { id: 'history', label: 'Riwayat Nota', shortLabel: 'Riwayat', icon: <NavHistoryIcon size={18} /> },
    { id: 'catalog', label: 'Produk, Repack & Stok', shortLabel: 'Produk', icon: <NavCatalogIcon size={18} /> },
    { id: 'finance', label: 'Dompet & Arus Kas', icon: <NavFinanceIcon size={18} /> },
    { id: 'reports', label: 'Laporan & Laba Rugi', icon: <NavReportsIcon size={18} /> },
    { id: 'customers', label: 'Pelanggan & Petani', icon: <NavCustomersIcon size={18} /> },
    { id: 'settings', label: 'Pengaturan & Backup', icon: <NavSettingsIcon size={18} /> },
  ];

  const totalCartQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const showMobileFab = activeView === 'pos' && totalCartQty > 0 && !cartPanelVisible;

  return (
    <div className="flex min-h-screen min-h-dvh w-full bg-[#f6f8f7] text-[#0f172a]">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[3px] z-70 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* SIDEBAR NAVIGASI */}
      <aside
        className={`fixed md:sticky top-0 left-0 h-dvh z-80 md:z-40 bg-white/88 backdrop-blur-xl border-r border-[#e4e8e6] flex flex-col py-4 px-2.5 min-[1180px]:px-3.5 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0 w-[264px] md:w-[76px] min-[1180px]:w-[254px] ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center md:justify-center min-[1180px]:justify-start gap-3 px-1.5 pb-4 border-b border-[#e4e8e6] mb-3.5">
          <div className="w-11 h-11 rounded-[13px] bg-gradient-to-br from-[#22c55e] to-[#15803d] flex items-center justify-center text-white font-extrabold shrink-0 shadow-[0_6px_14px_rgba(21,128,61,0.24)] overflow-hidden">
            {settings.logoBase64 ? (
              <img src={settings.logoBase64} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <AgroLogoLeafIcon size={24} />
            )}
          </div>
          <div className="md:hidden min-[1180px]:block min-w-0">
            <div className="brand-title font-extrabold text-[1.03rem] text-slate-900 truncate">
              {settings.storeName || 'Agro Sarana Tani'}
            </div>
            <div className="text-[0.73rem] text-[#14532d] font-bold flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] inline-block" />
              <span>Casheirs Agro</span>
            </div>
          </div>
        </div>

        {/* Navigation Buttons */}
        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto overscroll-contain">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  hapticPulse(5);
                  switchView(item.id);
                }}
                className={`relative flex items-center md:justify-center min-[1180px]:justify-start gap-3 px-3 py-2.5 rounded-[11px] font-semibold text-[0.9rem] w-full text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#14532d] text-white font-bold shadow-xs'
                    : 'text-slate-600 hover:bg-[#f0fdf4] hover:text-[#14532d] min-[1180px]:hover:translate-x-[3px]'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="md:hidden min-[1180px]:inline truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`ml-auto md:absolute md:top-1 md:right-1.5 min-[1180px]:static min-[1180px]:ml-auto text-[0.68rem] px-1.5 py-0.5 rounded-full font-bold border ${
                      active
                        ? 'bg-white/20 text-white border-white/20'
                        : 'bg-[#fffbeb] text-[#d97706] border-[#fde68a]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#e4e8e6] pt-3 text-[0.75rem] text-slate-500 md:hidden min-[1180px]:block">
          <div className="font-bold text-slate-900">Penyimpanan Perangkat</div>
          <div className="text-[#14532d] font-semibold mt-0.5">CasheirsAgroDB • Aktif</div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(68px+env(safe-area-inset-bottom,0px))] md:pb-0">
        {/* TOPBAR */}
        <header
          className={`sticky top-0 z-30 bg-white/88 backdrop-blur-xl border-b border-[#e4e8e6] px-3.5 sm:px-5 py-3 pt-[calc(0.65rem+env(safe-area-inset-top,0px))] md:pt-3 flex items-center justify-between gap-3 transition-shadow ${
            scrolled ? 'shadow-[0_6px_20px_rgba(15,23,42,0.08)]' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka Menu"
              className="md:hidden p-2 rounded-[10px] border border-[#e4e8e6] bg-white text-slate-700 cursor-pointer shrink-0"
            >
              <HamburgerMenuIcon size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="page-title text-[1.06rem] sm:text-[1.18rem] font-extrabold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
              <div className="hidden min-[1180px]:block text-[0.75rem] text-slate-500 truncate">
                {settings.storeTagline}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickItemOpen(true)}
              className="hidden md:inline-flex items-center gap-1 px-3 py-1.5 rounded-[12px] bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#334155] font-bold text-[0.8rem] transition-colors cursor-pointer"
            >
              + Item Cepat
            </button>

            <SpringPopover
              open={quickMenuOpen}
              onClose={() => setQuickMenuOpen(false)}
              trigger={
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setQuickMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#14532d] hover:bg-[#166534] text-white font-bold text-[0.82rem] shadow-[0_2px_8px_rgba(20,83,45,0.25)] transition-colors cursor-pointer"
                >
                  <span>Menu Cepat</span>
                  <ChevronDownIcon size={15} />
                </motion.button>
              }
              items={[
                {
                  label: 'Tambah Item Eceran',
                  badge: 'POS',
                  badgeTone: 'green',
                  onClick: () => setQuickItemOpen(true),
                },
                {
                  label: 'Cetak Slip Gudang',
                  badge: 'Gudang',
                  badgeTone: 'slate',
                  onClick: previewWarehouseSlip,
                },
                {
                  label: 'Transfer & Sinkron Gudang',
                  badge: 'Stok',
                  badgeTone: 'blue',
                  onClick: () => {
                    setTransferTab('recv');
                    setTransferModalOpen(true);
                  },
                },
                {
                  label: 'Catat Stok Masuk',
                  badge: 'Stok',
                  badgeTone: 'blue',
                  onClick: () => {
                    switchView('catalog');
                    if (products.length > 0) setRestockOpen(true);
                    else showToast('Tambahkan produk terlebih dahulu', 'warning');
                  },
                },
                {
                  label: 'Catat Pengeluaran / Kas',
                  badge: 'Kas',
                  badgeTone: 'amber',
                  onClick: () => {
                    switchView('finance');
                    setCashflowModalOpen(true);
                  },
                },
                {
                  label: 'Lihat Daftar Bon Petani',
                  badge: savedOrders.length,
                  badgeTone: 'amber',
                  dividerBefore: true,
                  onClick: () => switchView('saved'),
                },
                {
                  label: 'Laporan & Laba Rugi',
                  badge: 'Rekap',
                  badgeTone: 'green',
                  onClick: () => switchView('reports'),
                },
              ]}
            />
          </div>
        </header>

        {/* ACTIVE VIEW CONTENT */}
        <main className="p-3 sm:p-5 flex-1 relative z-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            >
              {activeView === 'pos' && (
                <PosView
                  products={products}
                  categories={allCategories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  searchQuery={posSearch}
                  onSearchChange={setPosSearch}
                  searchInputRef={posSearchRef}
                  onProductClick={handleProductClick}
                  onOpenQuickItem={() => setQuickItemOpen(true)}
                  onLoadSampleData={handleLoadSampleData}
                  cart={cart}
                  customers={customers}
                  selectedCustomerId={selectedCustomerId}
                  onSelectCustomer={setSelectedCustomerId}
                  onOpenNewCustomer={() => setCustomerModalOpen(true)}
                  cartNote={cartNote}
                  onCartNoteChange={setCartNote}
                  activeSavedOrderLabel={activeSavedOrderLabel}
                  cartDiscount={cartDiscount}
                  cartExtraFee={cartExtraFee}
                  useTax={useTax}
                  onToggleTax={setUseTax}
                  settings={settings}
                  totals={totals}
                  onUpdateCartQty={updateCartItemQty}
                  onPromptItemDiscount={openPromptItemDiscount}
                  onPromptCartDiscount={openPromptCartDiscount}
                  onPromptExtraFee={openPromptExtraFee}
                  onPreviewWarehouseSlip={previewWarehouseSlip}
                  onConfirmClearCart={() =>
                    askConfirm(
                      'Kosongkan nota?',
                      'Semua item di keranjang akan dihapus.',
                      'Kosongkan',
                      clearCart
                    )
                  }
                  onOpenSaveOrder={() => {
                    if (cart.length === 0) {
                      showToast('Keranjang masih kosong', 'warning');
                      return;
                    }
                    setSaveOrderOpen(true);
                  }}
                  onOpenCheckout={openCheckoutModal}
                  cartPanelRef={cartPanelRef}
                />
              )}

              {activeView === 'saved' && (
                <SavedOrdersView
                  savedOrders={savedOrders}
                  onResumeOrder={handleResumeOrder}
                  onDeleteOrder={(id) =>
                    askConfirm(
                      'Hapus bon ini?',
                      'Tindakan ini tidak bisa dibatalkan.',
                      'Hapus',
                      async () => {
                        await dbDelete('saved_orders', id);
                        await refreshDB();
                        showToast('Bon dihapus');
                      }
                    )
                  }
                  onGoToPos={() => switchView('pos')}
                />
              )}

              {activeView === 'history' && (
                <HistoryView
                  transactions={transactions}
                  onShowReceipt={showReceiptForTx}
                  onReturnTransaction={handleReturnTransaction}
                  onExportCsv={exportTransactionsCsv}
                />
              )}

              {activeView === 'catalog' && (
                <CatalogView
                  products={products}
                  ingredients={ingredients}
                  stockIn={stockIn}
                  onOpenProductModal={(p) => {
                    setEditingProduct(p || null);
                    setProductModalOpen(true);
                  }}
                  onDeleteProduct={(id) =>
                    askConfirm(
                      'Hapus produk ini?',
                      'Tindakan ini tidak bisa dibatalkan.',
                      'Hapus',
                      async () => {
                        await dbDelete('products', id);
                        await refreshDB();
                        showToast('Produk dihapus');
                      }
                    )
                  }
                  onOpenRestockModal={() => {
                    if (products.length === 0) {
                      showToast('Belum ada produk di katalog', 'warning');
                      return;
                    }
                    setRestockOpen(true);
                  }}
                  onOpenTransferModal={(t) => {
                    setTransferTab(t);
                    setTransferModalOpen(true);
                  }}
                  onImportProductsCsv={importProductsCsv}
                  onExportProductsCsv={exportProductsCsv}
                  onOpenIngredientModal={(ing) => {
                    setEditingIngredient(ing || null);
                    setIngredientModalOpen(true);
                  }}
                  onDeleteIngredient={(id) =>
                    askConfirm(
                      'Hapus bahan ini?',
                      'Tindakan ini tidak bisa dibatalkan.',
                      'Hapus',
                      async () => {
                        await dbDelete('ingredients', id);
                        await refreshDB();
                        showToast('Bahan curah dihapus');
                      }
                    )
                  }
                />
              )}

              {activeView === 'finance' && (
                <FinanceView
                  wallets={wallets}
                  cashflow={cashflow}
                  onOpenWalletModal={(w) => {
                    setEditingWallet(w || null);
                    setWalletModalOpen(true);
                  }}
                  onOpenWalletTransfer={() => {
                    if (wallets.length < 2) {
                      showToast('Minimal butuh 2 dompet untuk transfer', 'warning');
                      return;
                    }
                    setWalletTransferOpen(true);
                  }}
                  onOpenCashflowModal={() => setCashflowModalOpen(true)}
                  onDeleteCashflow={(id) =>
                    askConfirm(
                      'Hapus catatan kas ini?',
                      'Tindakan ini tidak bisa dibatalkan.',
                      'Hapus',
                      async () => {
                        await dbDelete('cashflow', id);
                        await refreshDB();
                        showToast('Catatan dihapus');
                      }
                    )
                  }
                />
              )}

              {activeView === 'reports' && (
                <ReportsView
                  transactions={transactions}
                  cashflow={cashflow}
                  products={products}
                  onExportCsv={exportTransactionsCsv}
                  onPrintSummary={(summary) => {
                    setReceiptPayload({
                      title: 'Laporan Laba Rugi Toko',
                      paperSize: '80',
                      receiptName: 'LAPORAN-LABA-RUGI',
                      receiptText: `LAPORAN LABA RUGI - ${settings.storeName}\nOmzet: ${summary.revenue}\nLaba Kotor: ${summary.grossProfit}\nBiaya: ${summary.expense}\nLaba Bersih: ${summary.netProfit}`,
                      customerPhone: '',
                      mode: 'report_summary',
                      reportSummary: summary,
                    });
                    setReceiptOpen(true);
                  }}
                />
              )}

              {activeView === 'customers' && (
                <CustomersView
                  customers={customers}
                  transactions={transactions}
                  onOpenCustomerModal={() => setCustomerModalOpen(true)}
                  onDeleteCustomer={(id) =>
                    askConfirm(
                      'Hapus data pelanggan ini?',
                      'Tindakan ini tidak bisa dibatalkan.',
                      'Hapus',
                      async () => {
                        await dbDelete('customers', id);
                        await refreshDB();
                        showToast('Data pelanggan dihapus');
                      }
                    )
                  }
                  onImportCsv={importCustomersCsv}
                  onExportCsv={exportCustomersCsv}
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  settings={settings}
                  onSaveSettings={async (updated) => {
                    await dbPut('settings', updated);
                    await refreshDB();
                    showToast('Pengaturan toko pertanian disimpan');
                  }}
                  onExportBackupJson={exportFullBackupJson}
                  onImportBackupJson={importFullBackupJson}
                  onLoadSampleData={handleLoadSampleData}
                  onToast={showToast}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* MOBILE FLOATING CART BAR */}
      <AnimatePresence>
        {showMobileFab && (
          <motion.button
            type="button"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            whileTap={{ scale: 0.98 }}
            onClick={() =>
              cartPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="md:hidden fixed left-3 right-3 bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-55 flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#14532d] text-white font-bold shadow-[0_10px_28px_rgba(20,83,45,0.4)] cursor-pointer"
          >
            <span className="text-left leading-tight">
              <small className="block text-[0.7rem] font-medium opacity-85">
                {totalCartQty} item
              </small>
              <span>Lihat Nota</span>
            </span>
            <span className="tabular-nums">{formatRp(totals.grandTotal)}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* MOBILE BOTTOM TAB BAR */}
      <nav className="md:hidden fixed left-0 right-0 bottom-0 z-60 flex bg-white/90 backdrop-blur-xl border-t border-[#e4e8e6] px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))]">
        {[
          { id: 'pos' as const, label: 'Kasir', icon: <NavPosIcon size={22} /> },
          { id: 'saved' as const, label: 'Bon', icon: <TabbarSavedIcon size={22} /> },
          { id: 'history' as const, label: 'Riwayat', icon: <TabbarHistoryIcon size={22} /> },
          { id: 'catalog' as const, label: 'Produk', icon: <TabbarCatalogIcon size={22} /> },
        ].map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                hapticPulse(5);
                switchView(tab.id);
              }}
              className={`flex-1 flex flex-col items-center gap-0.5 text-[0.66rem] font-bold py-1 transition-colors cursor-pointer ${
                active ? 'text-[#14532d]' : 'text-slate-400'
              }`}
            >
              <span className={active ? '-translate-y-0.5 scale-110 transition-transform' : ''}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            hapticPulse(5);
            setSidebarOpen(true);
          }}
          className="flex-1 flex flex-col items-center gap-0.5 text-[0.66rem] font-bold py-1 text-slate-400 cursor-pointer"
        >
          <TabbarMoreIcon size={22} />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* ====================================================================
          ALL MODALS & OVERLAYS (ANIMATED VIA SPRING)
          ==================================================================== */}
      <VariantModal
        open={Boolean(variantProduct)}
        product={variantProduct}
        onClose={() => setVariantProduct(null)}
        onConfirm={(finalName, finalPrice) => {
          if (!variantProduct) return;
          addItemToCart({
            productId: variantProduct.id,
            name: finalName,
            unit: variantProduct.unit || 'Pcs',
            price: finalPrice,
            cost: variantProduct.cost || 0,
            qty: 1,
            discount: 0,
          });
        }}
      />

      <QuickItemModal
        open={quickItemOpen}
        onClose={() => setQuickItemOpen(false)}
        onSubmit={(name, price, qty) => {
          addItemToCart({
            productId: 'quick_' + Date.now(),
            name,
            unit: 'Ecer',
            price,
            cost: 0,
            qty,
            discount: 0,
            isQuickItem: true,
          });
          showToast(`Item eceran "${name}" ditambahkan`);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        grandTotal={totals.grandTotal}
        wallets={wallets}
        busy={checkoutBusy}
        onConfirm={handleCompleteCheckout}
      />

      <SaveOrderModal
        open={saveOrderOpen}
        onClose={() => setSaveOrderOpen(false)}
        defaultLabel={
          activeSavedOrderLabel ||
          customers.find((c) => c.id === selectedCustomerId)?.name ||
          ''
        }
        defaultNote={cartNote}
        onSubmit={handleSaveOrder}
      />

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        payload={receiptPayload}
        settings={settings}
        onToast={showToast}
      />

      <ProductModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        editingProduct={editingProduct}
        categories={allCategories}
        existingSkus={products.map((p) => p.sku)}
        ingredients={ingredients}
        onRequestNewCategory={(cb) => {
          setTextPromptConfig({
            open: true,
            title: 'Kategori Baru',
            description: 'Tulis nama kategori produk (contoh: Bibit Ikan, Pupuk Kandang):',
            onSubmit: async (rawName) => {
              const clean = rawName.trim().replace(/\s+/g, ' ');
              if (!clean) return;
              const exists = allCategories.find(
                (c) => c !== 'Semua' && c.toLowerCase() === clean.toLowerCase()
              );
              if (!exists) {
                const updated: StoreSettings = {
                  ...settings,
                  customCategories: [...(settings.customCategories || []), clean],
                };
                await dbPut('settings', updated);
                await refreshDB();
              }
              cb(exists || clean);
              showToast(
                exists ? 'Kategori sudah ada, dipilih' : `Kategori "${clean}" ditambahkan`
              );
            },
          });
        }}
        onSave={async (prod) => {
          await dbPut('products', prod);
          await refreshDB();
          showToast('Produk pertanian berhasil disimpan');
        }}
        onToast={showToast}
      />

      <RestockModal
        open={restockOpen}
        onClose={() => setRestockOpen(false)}
        products={products}
        onSubmit={async (productId, qty, newCost, supplier) => {
          const prod = products.find((p) => p.id === productId);
          if (!prod) return;
          await dbPut('products', {
            ...prod,
            stock: Number(prod.stock || 0) + qty,
            cost: newCost > 0 ? newCost : prod.cost,
          });
          await dbPut('stock_in', {
            id: 'si_' + Date.now(),
            createdAt: new Date().toISOString(),
            productId: prod.id,
            productName: prod.name,
            qty,
            newCost,
            supplier: supplier || 'Kulakan Umum',
          });
          await refreshDB();
          showToast(`Stok ${prod.name} bertambah +${qty}`);
        }}
      />

      <IngredientModal
        open={ingredientModalOpen}
        onClose={() => setIngredientModalOpen(false)}
        editingIngredient={editingIngredient}
        onSave={async (ing) => {
          await dbPut('ingredients', ing);
          await refreshDB();
          showToast('Bahan curah berhasil disimpan');
        }}
      />

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        editingWallet={editingWallet}
        onSave={async (wallet) => {
          await dbPut('wallets', wallet);
          await refreshDB();
          showToast(
            editingWallet ? 'Dompet berhasil diperbarui' : 'Dompet baru berhasil ditambahkan'
          );
        }}
        onDelete={(wallet) => {
          if (wallets.length <= 1) {
            showToast('Minimal harus ada satu dompet', 'warning');
            return;
          }
          askConfirm(
            `Hapus "${wallet.name}"?`,
            'Riwayat transaksi lama tetap tersimpan. Pindahkan saldo dulu jika masih ada.',
            'Hapus',
            async () => {
              await dbDelete('wallets', wallet.id);
              await refreshDB();
              setWalletModalOpen(false);
              showToast('Dompet dihapus');
            }
          );
        }}
      />

      <WalletTransferModal
        open={walletTransferOpen}
        onClose={() => setWalletTransferOpen(false)}
        wallets={wallets}
        onSubmit={async (fromId, toId, amount, note) => {
          if (fromId === toId) {
            showToast('Dompet asal dan tujuan harus berbeda', 'error');
            return;
          }
          if (!(amount > 0)) {
            showToast('Nominal transfer harus lebih dari 0', 'error');
            return;
          }
          const wFrom = wallets.find((w) => w.id === fromId);
          const wTo = wallets.find((w) => w.id === toId);
          if (!wFrom || !wTo) return;
          if (amount > Number(wFrom.balance || 0)) {
            showToast('Saldo dompet asal tidak cukup', 'error');
            return;
          }
          await dbPut('wallets', { ...wFrom, balance: wFrom.balance - amount });
          await dbPut('wallets', { ...wTo, balance: wTo.balance + amount });
          await dbPut('cashflow', {
            id: 'cf_' + Date.now(),
            createdAt: new Date().toISOString(),
            type: 'transfer',
            category: 'Transfer Dompet',
            walletId: fromId,
            walletName: `${wFrom.name} → ${wTo.name}`,
            amount,
            note: note || 'Pemindahan saldo antardompet',
          });
          await refreshDB();
          setWalletTransferOpen(false);
          showToast('Transfer saldo berhasil');
        }}
      />

      <CashflowModal
        open={cashflowModalOpen}
        onClose={() => setCashflowModalOpen(false)}
        wallets={wallets}
        onSubmit={async (type, category, walletId, amount, note) => {
          const wallet = wallets.find((w) => w.id === walletId);
          if (wallet) {
            await dbPut('wallets', {
              ...wallet,
              balance: wallet.balance + (type === 'income' ? amount : -amount),
            });
          }
          await dbPut('cashflow', {
            id: 'cf_' + Date.now(),
            createdAt: new Date().toISOString(),
            type,
            category,
            walletId,
            walletName: wallet ? wallet.name : '-',
            amount,
            note,
          });
          await refreshDB();
          showToast('Catatan arus kas disimpan');
        }}
      />

      <CustomerModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        onSave={async (cust) => {
          await dbPut('customers', cust);
          await refreshDB();
          setSelectedCustomerId(cust.id);
          showToast('Data pelanggan/petani disimpan');
        }}
      />

      <TransferModal
        open={transferModalOpen}
        initialTab={transferTab}
        onClose={() => setTransferModalOpen(false)}
        products={products}
        stockIn={stockIn}
        onApplyStockDelta={async (productId, delta, note) => {
          const pr = products.find((x) => x.id === productId);
          if (!pr) return;
          await dbPut('products', { ...pr, stock: (Number(pr.stock) || 0) + delta });
          await dbPut('stock_in', {
            id: `si_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: new Date().toISOString(),
            productId: pr.id,
            productName: pr.name,
            qty: delta,
            newCost: 0,
            supplier: note,
          });
        }}
        onUpsertProductFromSync={async (productId, data) => {
          if (productId) {
            const pr = products.find((x) => x.id === productId);
            if (pr) await dbPut('products', { ...pr, ...data });
          } else {
            await dbPut('products', {
              id: `ag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: data.name || 'Produk Baru',
              activeIngredient: '',
              category: data.category || 'Lainnya',
              sku: data.sku || '',
              unit: data.unit || 'Pcs',
              cost: data.cost || 0,
              price: data.price || 0,
              stock: 0,
              minStock: data.minStock || 5,
              imageBase64: '',
              variants: [],
              addons: [],
              recipe: [],
            });
          }
        }}
        onCompleteRefresh={refreshDB}
        onToast={showToast}
      />

      <PromptValueModal
        open={promptConfig.open}
        onClose={() => setPromptConfig((prev) => ({ ...prev, open: false }))}
        title={promptConfig.title}
        description={promptConfig.description}
        defaultValue={promptConfig.defaultValue}
        showMode={promptConfig.showMode}
        onSubmit={promptConfig.onSubmit}
      />

      <TextPromptDialog
        open={textPromptConfig.open}
        title={textPromptConfig.title}
        description={textPromptConfig.description}
        onClose={() => setTextPromptConfig((prev) => ({ ...prev, open: false }))}
        onSubmit={textPromptConfig.onSubmit}
      />

      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
