import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Loader2,
  Mic,
  MicOff,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  CartItem,
  Ingredient,
  MenuCategory,
  MenuItem,
  OrderType,
  PosPaymentMethod,
  Transaction,
} from '../types';
import {
  computeMaxServings,
  computeMenuCogs,
  formatRp,
  makeId,
  toDateStr,
} from '../lib/format';
import {
  AnimatedNumber,
  MaskReveal,
  ScrollReveal,
  SegmentedTabs,
  SPRING_SNAPPY,
  SpotlightCard,
  SpringButton,
  SpringModal,
  TiltButton,
} from './MotionPrimitives';
import { parseNaturalOrderSmart, type ParsedOrderResult } from '../lib/naturalOrderParser';
import {
  formatDateByLang,
  formatTimeByLang,
  labelMenuCategory,
  labelOrderType,
  labelPosPayment,
  useLanguage,
} from '../lib/i18n';

const VOICE_SAMPLES = [
  'kopsus aren loro less ice bungkus bayar gocap',
  'amano 1, coklat susu siji meja 4',
  'paket kopi roti 1 + roti bakar 1 makan sini',
];

const CATEGORIES: Array<'Semua' | MenuCategory> = ['Semua', 'Kopi', 'Non-kopi', 'Makanan', 'Paket'];

export function PosPage({
  menus,
  ingredients,
  cart,
  setCart,
  cashierUid,
  cashierName,
  isOffline = false,
  pendingSyncCount = 0,
  onSyncNow,
  onCompleteTransaction,
  onShowReceipt,
  onToast,
}: {
  menus: MenuItem[];
  ingredients: Ingredient[];
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  cashierUid: string;
  cashierName: string;
  isOffline?: boolean;
  pendingSyncCount?: number;
  onSyncNow?: () => void;
  onCompleteTransaction: (
    tx: Transaction,
    deductions: Array<{ ingredient: Ingredient; usedStockUnits: number }>
  ) => Promise<void>;
  onShowReceipt: (tx: Transaction) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const { lang, t } = useLanguage();
  const [category, setCategory] = useState<'Semua' | MenuCategory>('Semua');
  const [orderType, setOrderType] = useState<OrderType>('Makan di tempat');
  const [tableNo, setTableNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PosPaymentMethod>('Tunai');
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [refNo, setRefNo] = useState('');
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [parsingOrder, setParsingOrder] = useState(false);
  const [listening, setListening] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<{ result: ParsedOrderResult; fallbackReason?: string } | null>(null);
  const [lastOrderSource, setLastOrderSource] = useState<Transaction['orderSource']>('manual');
  const recognitionRef = React.useRef<{ stop: () => void } | null>(null);

  const menuById = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const ingById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const filteredMenus = useMemo(
    () => (category === 'Semua' ? menus : menus.filter((m) => m.category === category)),
    [menus, category]
  );

  // Combined ingredient usage across the entire cart
  const stockCheck = useMemo(() => {
    const needed = new Map<string, number>();
    for (const item of cart) {
      const menu = menuById.get(item.menuId);
      if (!menu) continue;
      for (const r of menu.recipe) {
        needed.set(r.ingredientId, (needed.get(r.ingredientId) || 0) + r.qty * item.qty);
      }
    }
    const shortages: Array<{ ingredient: Ingredient; neededRecipe: number; availableRecipe: number }> = [];
    const deductions: Array<{ ingredient: Ingredient; usedStockUnits: number }> = [];

    for (const [ingId, qtyRecipe] of needed.entries()) {
      const ing = ingById.get(ingId);
      if (!ing) continue;
      const availableRecipe = ing.stock * ing.conversionFactor;
      if (qtyRecipe > availableRecipe + 0.0001) {
        shortages.push({ ingredient: ing, neededRecipe: qtyRecipe, availableRecipe });
      }
      deductions.push({
        ingredient: ing,
        usedStockUnits: ing.conversionFactor > 0 ? qtyRecipe / ing.conversionFactor : 0,
      });
    }
    return { shortages, deductions, ok: shortages.length === 0 };
  }, [cart, menuById, ingById]);

  const subtotal = useMemo(() => cart.reduce((s, it) => s + it.price * it.qty, 0), [cart]);
  const discount = Math.max(0, Math.min(subtotal, Math.round(Number(discountInput) || 0)));
  const total = Math.max(0, subtotal - discount);
  const cashReceived = Math.max(0, Math.round(Number(cashReceivedInput) || 0));
  const changeAmount = cashReceived - total;

  const quickCashOptions = useMemo(() => {
    if (total <= 0) return [];
    const presets = [total, Math.ceil((total + 1) / 5000) * 5000, 20000, 50000, 100000, 150000];
    return Array.from(new Set(presets.filter((v) => v >= total))).slice(0, 5);
  }, [total]);

  const addToCart = (menu: MenuItem) => {
    const maxServ = computeMaxServings(menu, ingredients);
    if (maxServ <= 0) {
      onToast(
        t(`Stok bahan untuk ${menu.name} tidak cukup.`, `Not enough ingredients for ${menu.name}.`),
        'error'
      );
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.menuId === menu.id);
      if (existing) {
        return prev.map((i) => (i.menuId === menu.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { menuId: menu.id, name: menu.name, price: menu.price, image: menu.image, qty: 1, note: '' }];
    });
  };

  const updateQty = (menuId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.menuId === menuId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const handleParseNaturalOrder = async (rawText?: string, viaVoice = false) => {
    const query = (rawText ?? voiceInput).trim();
    if (!query) return;
    setParsingOrder(true);
    setParsedPreview(null);
    try {
      const outcome = await parseNaturalOrderSmart(query, menus, isOffline);
      setParsedPreview(outcome);
      if (viaVoice) setLastOrderSource('voice');
      else setLastOrderSource(outcome.result.source === 'ai' ? 'natural_ai' : 'natural_local');
      if (outcome.result.items.length === 0) {
        onToast(
          t(
            'Belum ada menu yang cocok. Coba sebutkan nama menu atau singkatannya.',
            'No matching menu found. Try saying the menu name or a short nickname.'
          ),
          'info'
        );
      }
    } finally {
      setParsingOrder(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast(
        t(
          'Browser ini belum mendukung suara. Silakan ketik pesanan di kolom di bawah.',
          'Voice input is not supported in this browser. Please type the order below.'
        ),
        'info'
      );
      return;
    }
    const rec = new SpeechRec();
    rec.lang = lang === 'en' ? 'en-US' : 'id-ID';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setVoiceInput(transcript);
        void handleParseNaturalOrder(transcript, true);
      }
    };
    rec.onerror = () => {
      setListening(false);
      onToast(
        t(
          'Mikrofon gagal menangkap suara. Coba ulangi atau ketik manual.',
          'Microphone could not capture voice. Try again or type manually.'
        ),
        'error'
      );
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const applyParsedOrderToCart = () => {
    if (!parsedPreview) return;
    const { result } = parsedPreview;
    if (result.items.length === 0) return;

    setCart((prev) => {
      const next = [...prev];
      for (const line of result.items) {
        const menu = menuById.get(line.menuId);
        if (!menu) continue;
        const idx = next.findIndex((i) => i.menuId === menu.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            qty: next[idx].qty + line.qty,
            note: line.note ? (next[idx].note ? `${next[idx].note}, ${line.note}` : line.note) : next[idx].note,
          };
        } else {
          next.push({
            menuId: menu.id,
            name: menu.name,
            price: menu.price,
            image: menu.image,
            qty: line.qty,
            note: line.note || '',
          });
        }
      }
      return next;
    });

    if (result.orderType) setOrderType(result.orderType);
    if (result.tableNo) setTableNo(result.tableNo);
    if (result.customerName) setCustomerName(result.customerName);
    if (result.cashMentioned && result.cashMentioned > 0) {
      setCashReceivedInput(String(result.cashMentioned));
    }

    onToast(
      t(
        `${result.items.length} menu ditambahkan dari ${result.source === 'ai' ? 'asisten pintar' : 'pembaca offline'}. Cek stok lalu lanjut bayar.`,
        `${result.items.length} item(s) added from ${result.source === 'ai' ? 'smart reader' : 'offline reader'}. Review stock and pay.`
      ),
      'success'
    );
    setParsedPreview(null);
    setVoiceInput('');
  };

  const openPaymentModal = () => {
    if (cart.length === 0 || !stockCheck.ok) return;
    setPayMethod('Tunai');
    if (!cashReceivedInput || Number(cashReceivedInput) < total) {
      setCashReceivedInput(String(total));
    }
    setRefNo('');
    setConfirmPaid(false);
    setPayOpen(true);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || cart.length === 0 || !stockCheck.ok) return;
    if (payMethod === 'Tunai' && cashReceived < total) {
      onToast(
        t('Uang diterima masih kurang dari total pembayaran.', 'Cash received is less than the total due.'),
        'error'
      );
      return;
    }
    if (payMethod !== 'Tunai' && !confirmPaid) {
      onToast(
        t('Centang konfirmasi dana sudah diterima terlebih dahulu.', 'Please confirm that payment has been received first.'),
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const dateStr = toDateStr(now);
      const id = makeId('tx');
      const suffix = String(now.getTime()).slice(-4);
      const items = cart.map((c) => {
        const menu = menuById.get(c.menuId);
        return {
          menuId: c.menuId,
          name: c.name,
          qty: c.qty,
          unitPrice: c.price,
          unitCogs: menu ? Math.round(computeMenuCogs(menu, ingredients)) : 0,
          note: c.note.trim().slice(0, 120),
          recipeSnapshot: menu ? menu.recipe : [],
        };
      });
      const totalCogs = items.reduce((s, it) => s + it.unitCogs * it.qty, 0);

      const tx: Transaction = {
        id,
        receiptNo: `TRX-${dateStr.replace(/-/g, '').slice(2)}-${suffix}`,
        date: dateStr,
        createdAtIso: now.toISOString(),
        customerName: customerName.trim().slice(0, 100) || t('Pelanggan Umum', 'Walk-in Guest'),
        orderType,
        tableNo: orderType === 'Makan di tempat' ? tableNo.trim().slice(0, 20) : '',
        paymentMethod: payMethod,
        referenceNo: payMethod === 'Tunai' ? '' : refNo.trim().slice(0, 80),
        subtotal,
        discount,
        total,
        cashReceived: payMethod === 'Tunai' ? cashReceived : total,
        changeAmount: payMethod === 'Tunai' ? Math.max(0, changeAmount) : 0,
        totalCogs,
        cashierName,
        cashierUid,
        syncStatus: isOffline ? 'pending' : 'synced',
        orderSource: lastOrderSource || 'manual',
        items,
      };

      await onCompleteTransaction(tx, stockCheck.deductions);
      setPayOpen(false);
      setCart([]);
      setCustomerName('');
      setTableNo('');
      setDiscountInput('0');
      setCashReceivedInput('');
      setLastOrderSource('manual');
      onShowReceipt(tx);
      onToast(
        isOffline
          ? t(
              `Transaksi ${tx.receiptNo} disimpan tanpa internet dan menunggu dikirim.`,
              `Order ${tx.receiptNo} saved offline and queued to sync.`
            )
          : t(
              `Transaksi ${tx.receiptNo} berhasil disimpan.`,
              `Order ${tx.receiptNo} saved successfully.`
            ),
        isOffline ? 'info' : 'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('Gagal menyelesaikan pembayaran.', 'Failed to complete payment.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] items-start">
      {/* Left Menu Catalog */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MaskReveal trigger="mount" duration={0.6}>
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('Kasir', 'Cashier')}</h1>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                {t(
                  'Pilih menu, stok bahan dicek otomatis di seluruh keranjang.',
                  'Pick menu items; ingredient stock is checked automatically across your cart.'
                )}
              </p>
            </div>
          </MaskReveal>
          <SegmentedTabs
            layoutId="pos-cat-tab"
            value={category}
            onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c, label: labelMenuCategory(c, lang) }))}
          />
        </div>

        {/* Offline-First Quick Status Banner */}
        {(isOffline || pendingSyncCount > 0) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-2.5 text-xs text-[#FDE68A]">
            <span className="inline-flex items-center gap-2 font-semibold">
              {isOffline ? <CloudOff className="h-4 w-4 shrink-0" /> : <Wifi className="h-4 w-4 shrink-0" />}
              {isOffline
                ? t(
                    `Tanpa internet — kasir tetap berjalan (${pendingSyncCount} menunggu dikirim).`,
                    `Offline — cashier keeps working (${pendingSyncCount} waiting to sync).`
                  )
                : t(
                    `${pendingSyncCount} transaksi offline siap dikirim ulang.`,
                    `${pendingSyncCount} offline order(s) ready to sync.`
                  )}
            </span>
            {!isOffline && pendingSyncCount > 0 && onSyncNow && (
              <button
                type="button"
                onClick={onSyncNow}
                className="btn-glass rounded-lg px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
              >
                {t('Kirim sekarang', 'Sync now')}
              </button>
            )}
          </div>
        )}

        {/* Voice & Casual Indonesian Slang Order Input */}
        <SpotlightCard className="mt-4 surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Sparkles className="h-4 w-4 text-[#EEF3FA]" />
              <span>{t('Pesan lewat suara atau chat santai', 'Order by voice or casual chat')}</span>
            </div>
            <span className="text-[11px] text-[var(--ink-muted)]">
              {t(
                'Paham kata santai (ceban/gocap) & angka daerah (loro/tilu/siji)',
                'Understands casual slang (ceban/gocap) & local numbers (loro/tilu/siji)'
              )}
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleParseNaturalOrder();
            }}
            className="flex flex-wrap sm:flex-nowrap gap-2"
          >
            <input
              value={voiceInput}
              onChange={(e) => setVoiceInput(e.target.value)}
              placeholder={t(
                'Contoh: "kopsus aren loro less ice bungkus bayar gocap"',
                'Example: "2 palm sugar latte less ice takeaway cash 50k"'
              )}
              maxLength={400}
              className="glass-input flex-1 min-w-[200px] rounded-xl px-3.5 py-2.5 text-xs outline-none"
            />
            <SpringButton
              type="button"
              onClick={toggleVoiceInput}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                listening
                  ? 'border border-[#FB7185]/60 bg-[#FB7185]/25 text-[#FECDD3] animate-pulse'
                  : 'btn-glass text-white'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? t('Berhenti', 'Stop') : t('Suara', 'Voice')}
            </SpringButton>
            <SpringButton
              type="submit"
              disabled={parsingOrder || !voiceInput.trim()}
              className="btn-coral inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {parsingOrder ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {parsingOrder ? t('Membaca…', 'Reading…') : t('Baca pesanan', 'Read order')}
            </SpringButton>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {VOICE_SAMPLES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setVoiceInput(sample);
                  void handleParseNaturalOrder(sample, false);
                }}
                className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:bg-white/[0.1] hover:text-white cursor-pointer"
              >
                “{sample}”
              </button>
            ))}
          </div>

          {parsedPreview && (
            <div className="rounded-xl border border-white/16 bg-[#0F111A]/80 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white">
                  {t(
                    `Hasil Bacaan (${parsedPreview.result.source === 'ai' ? 'Asisten pintar' : 'Pembaca Offline'})`,
                    `Read Result (${parsedPreview.result.source === 'ai' ? 'Smart reader' : 'Offline Reader'})`
                  )}
                </span>
                <span className="text-[10px] font-semibold text-[#34D399]">
                  {t(
                    `${parsedPreview.result.items.length} menu cocok`,
                    `${parsedPreview.result.items.length} matching item(s)`
                  )}
                </span>
              </div>
              {parsedPreview.fallbackReason && (
                <p className="text-[11px] text-[#FDE68A]">{parsedPreview.fallbackReason}</p>
              )}
              <p className="text-xs text-[#E2E8F4]">{parsedPreview.result.summary}</p>
              {parsedPreview.result.unmatched.length > 0 && (
                <p className="text-[11px] text-[#FBBF24]">
                  {t('Tidak dikenali:', 'Not recognized:')} {parsedPreview.result.unmatched.join(', ')}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setParsedPreview(null)}
                  className="btn-glass rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {t('Tutup', 'Close')}
                </button>
                <SpringButton
                  type="button"
                  disabled={parsedPreview.result.items.length === 0}
                  onClick={applyParsedOrderToCart}
                  className="btn-coral rounded-lg px-3.5 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-45"
                >
                  {t('Masukkan ke keranjang', 'Add to cart')}
                </SpringButton>
              </div>
            </div>
          )}
        </SpotlightCard>

        {filteredMenus.length === 0 ? (
          <div className="mt-6 surface p-10 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 text-[var(--ink-muted)]" />
            <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
              {t('Belum ada menu pada kategori ini', 'No menu items in this category yet')}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {t(
                'Pemilik dapat memuat data contoh di Pengaturan.',
                'The owner can load sample data in Settings.'
              )}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMenus.map((menu) => {
              const maxServings = computeMaxServings(menu, ingredients);
              const inCartQty = cart.find((i) => i.menuId === menu.id)?.qty || 0;
              const soldOut = maxServings <= 0;
              return (
                <TiltButton
                  key={menu.id}
                  layout
                  type="button"
                  maxTilt={4.5}
                  disabled={soldOut}
                  onClick={() => addToCart(menu)}
                  className={`group surface overflow-hidden text-left flex flex-col cursor-pointer transition-colors ${
                    inCartQty > 0
                      ? 'border-[#EEF3FA]/55 ring-1 ring-[#9AA6C0]/45 shadow-[0_12px_30px_rgba(238,243,250,0.12)]'
                      : 'hover:border-white/26'
                  } ${soldOut ? 'opacity-55 cursor-not-allowed' : ''}`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0F111A]/75">
                    <img
                      src={menu.image}
                      alt={menu.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {inCartQty > 0 && (
                      <motion.span
                        initial={{ scale: 0.6 }}
                        animate={{ scale: 1 }}
                        transition={SPRING_SNAPPY}
                        className="absolute top-2.5 right-2.5 flex h-7 min-w-7 items-center justify-center rounded-full bg-gradient-to-r from-[#F4F7FC] to-[#CBD5E7] px-2 font-mono-num text-xs font-bold text-[#141622] shadow-[0_4px_14px_rgba(238,243,250,0.4)]"
                      >
                        {inCartQty}
                      </motion.span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {labelMenuCategory(menu.category, lang)} ·{' '}
                        {soldOut
                          ? t('Stok habis', 'Out of stock')
                          : maxServings >= 99
                            ? t('Tersedia', 'Available')
                            : t(`Maks ${maxServings}`, `Max ${maxServings}`)}
                      </p>
                      <h3 className="mt-1 font-display text-sm font-bold text-[var(--ink)] truncate">
                        {menu.name}
                      </h3>
                    </div>
                    <p className="mt-2 font-mono-num text-sm font-bold text-[var(--ink)]">
                      <AnimatedNumber value={menu.price} formatter={formatRp} duration={600} />
                    </p>
                  </div>
                </TiltButton>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Sticky Active Order Panel */}
      <SpotlightCard as="aside" className="surface p-5 lg:sticky lg:top-6">
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--border)]">
          <h2 className="text-base font-bold text-[var(--ink)]">{t('Pesanan aktif', 'Active order')}</h2>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-semibold text-[var(--danger)] hover:underline cursor-pointer"
            >
              {t('Kosongkan', 'Clear')}
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <SegmentedTabs
            layoutId="pos-order-type"
            fullWidth
            value={orderType}
            onChange={setOrderType}
            options={[
              { value: 'Makan di tempat', label: labelOrderType('Makan di tempat', lang) },
              { value: 'Bawa pulang', label: labelOrderType('Bawa pulang', lang) },
            ]}
          />

          <div className={`grid gap-2.5 ${orderType === 'Makan di tempat' ? 'grid-cols-[1fr_92px]' : 'grid-cols-1'}`}>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={t('Nama pelanggan', 'Customer name')}
              maxLength={100}
              className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
            />
            {orderType === 'Makan di tempat' && (
              <input
                value={tableNo}
                onChange={(e) => setTableNo(e.target.value)}
                placeholder={t('Meja', 'Table')}
                maxLength={20}
                className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
              />
            )}
          </div>
        </div>

        {/* Cart items */}
        <div className="mt-4 max-h-[300px] overflow-y-auto space-y-2.5 pr-1">
          <AnimatePresence initial={false}>
            {cart.length === 0 ? (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-8 text-center text-sm text-[var(--ink-muted)]"
              >
                {t(
                  'Belum ada menu dipilih. Ketuk kartu menu di samping untuk menambahkan.',
                  'No items selected yet. Tap a menu card to add it.'
                )}
              </motion.p>
            ) : (
              cart.map((item) => (
                <motion.div
                  key={item.menuId}
                  layout
                  initial={{ opacity: 0, x: 14, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -16, scale: 0.94 }}
                  transition={SPRING_SNAPPY}
                  className="surface-subtle p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{item.name}</p>
                      <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                        {formatRp(item.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((i) => i.menuId !== item.menuId))}
                      aria-label={t(`Hapus ${item.name}`, `Remove ${item.name}`)}
                      className="text-[var(--ink-muted)] hover:text-[#FB7185] cursor-pointer p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="inline-flex items-center rounded-lg border border-white/14 bg-[#0F111A]/80">
                      <button
                        type="button"
                        onClick={() => updateQty(item.menuId, -1)}
                        className="p-1.5 text-white hover:bg-white/10 rounded-l-lg cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center font-mono-num text-xs font-bold text-white">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.menuId, 1)}
                        className="p-1.5 text-white hover:bg-white/10 rounded-r-lg cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      value={item.note}
                      onChange={(e) =>
                        setCart((prev) =>
                          prev.map((i) => (i.menuId === item.menuId ? { ...i, note: e.target.value } : i))
                        )
                      }
                      placeholder={t('Catatan (es sedikit…)', 'Note (less ice…)')}
                      maxLength={80}
                      className="glass-input min-w-0 flex-1 rounded-lg px-2.5 py-1 text-xs outline-none"
                    />
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        {/* Shortage warning */}
        {!stockCheck.ok && (
          <div className="mt-3 rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{t('Stok bahan gabungan tidak cukup', 'Combined ingredient stock is insufficient')}</span>
            </div>
            <ul className="mt-1 space-y-0.5 pl-5 list-disc">
              {stockCheck.shortages.map((s) => (
                <li key={s.ingredient.id}>
                  {s.ingredient.name}: {t('butuh', 'need')} {Math.ceil(s.neededRecipe)} {s.ingredient.recipeUnit},{' '}
                  {t('sisa', 'left')} {Math.floor(s.availableRecipe)} {s.ingredient.recipeUnit}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Totals */}
        <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
          <div className="flex items-center justify-between text-[var(--ink-secondary)]">
            <span>Subtotal</span>
            <span className="font-mono-num font-semibold text-[var(--ink)]">
              <AnimatedNumber value={subtotal} formatter={formatRp} duration={400} />
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pos-discount" className="text-[var(--ink-secondary)]">
              {t('Diskon (Rp)', 'Discount (Rp)')}
            </label>
            <input
              id="pos-discount"
              type="number"
              min={0}
              max={subtotal}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className="glass-input w-32 rounded-lg px-2.5 py-1 text-right font-mono-num text-sm outline-none"
            />
          </div>
          <div className="flex items-center justify-between border-t border-white/12 pt-2.5 text-base font-extrabold text-white">
            <span>Total</span>
            <span className="font-mono-num text-[#EEF3FA]">
              <AnimatedNumber value={total} formatter={formatRp} duration={420} />
            </span>
          </div>
        </div>

        <SpringButton
          disabled={cart.length === 0 || !stockCheck.ok}
          onClick={openPaymentModal}
          className="btn-coral mt-4 w-full rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-40 cursor-pointer"
        >
          {t('Lanjut pembayaran', 'Proceed to payment')}
        </SpringButton>
      </SpotlightCard>

      {/* Payment Modal */}
      <SpringModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={t('Konfirmasi Pembayaran', 'Confirm Payment')}
        subtitle={t(`Total tagihan ${formatRp(total)}`, `Total due ${formatRp(total)}`)}
      >
        <form onSubmit={handleCheckout} className="space-y-4">
          <SegmentedTabs
            layoutId="pos-pay-method"
            fullWidth
            value={payMethod}
            onChange={(v) => {
              setPayMethod(v);
              setConfirmPaid(false);
            }}
            options={[
              { value: 'Tunai', label: labelPosPayment('Tunai', lang) },
              { value: 'QRIS', label: labelPosPayment('QRIS', lang) },
              { value: 'Debit', label: labelPosPayment('Debit', lang) },
            ]}
          />

          {payMethod === 'Tunai' ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  {t('Uang diterima (Rp)', 'Cash received (Rp)')}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={cashReceivedInput}
                  onChange={(e) => setCashReceivedInput(e.target.value)}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 font-mono-num text-base font-bold outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {quickCashOptions.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashReceivedInput(String(amt))}
                    className={`rounded-lg border px-3 py-1.5 font-mono-num text-xs font-semibold cursor-pointer transition-colors ${
                      cashReceived === amt
                        ? 'border-[#EEF3FA]/65 bg-[#9AA6C0]/25 text-white'
                        : 'border-white/12 bg-white/[0.05] text-[var(--ink-secondary)] hover:bg-white/[0.1] hover:text-white'
                    }`}
                  >
                    {amt === total ? t('Uang pas', 'Exact cash') : formatRp(amt)}
                  </button>
                ))}
              </div>
              <div
                className={`rounded-xl border px-4 py-3 flex items-center justify-between ${
                  changeAmount >= 0
                    ? 'border-[#34D399]/25 bg-[var(--success-soft)] text-[var(--success)]'
                    : 'border-[#FB7185]/25 bg-[var(--danger-soft)] text-[var(--danger)]'
                }`}
              >
                <span className="text-sm font-semibold">
                  {changeAmount >= 0 ? t('Kembalian', 'Change') : t('Uang kurang', 'Short by')}
                </span>
                <span className="font-mono-num text-base font-extrabold">
                  <AnimatedNumber value={Math.abs(changeAmount)} formatter={formatRp} duration={380} />
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  {t(`Nomor referensi ${payMethod} (opsional)`, `${payMethod} reference number (optional)`)}
                </label>
                <input
                  value={refNo}
                  onChange={(e) => setRefNo(e.target.value)}
                  placeholder={t('Contoh: QR-982341', 'Example: QR-982341')}
                  maxLength={80}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 font-mono-num text-sm outline-none"
                />
              </div>
              <label className="flex items-start gap-2.5 rounded-xl border border-white/12 bg-white/[0.05] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmPaid}
                  onChange={(e) => setConfirmPaid(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#9AA6C0]"
                />
                <span className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {lang === 'en' ? (
                    <>I have verified that <strong className="text-white">{formatRp(total)}</strong> has been received.</>
                  ) : (
                    <>Saya sudah memastikan dana sebesar <strong className="text-white">{formatRp(total)}</strong> benar-benar masuk.</>
                  )}
                </span>
              </label>
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <SpringButton
              type="button"
              onClick={() => setPayOpen(false)}
              className="btn-glass rounded-xl px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.12] cursor-pointer"
            >
              {t('Batal', 'Cancel')}
            </SpringButton>
            <SpringButton
              type="submit"
              disabled={isSubmitting || (payMethod === 'Tunai' ? changeAmount < 0 : !confirmPaid)}
              className="btn-coral flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-45 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isSubmitting ? t('Menyimpan…', 'Saving…') : t('Selesaikan transaksi', 'Complete order')}
            </SpringButton>
          </div>
        </form>
      </SpringModal>
    </div>
  );
}

export function RiwayatPage({
  transactions,
  onShowReceipt,
}: {
  transactions: Transaction[];
  onShowReceipt: (tx: Transaction) => void;
}) {
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (tItem) =>
        tItem.receiptNo.toLowerCase().includes(q) ||
        tItem.customerName.toLowerCase().includes(q) ||
        tItem.paymentMethod.toLowerCase().includes(q) ||
        labelPosPayment(tItem.paymentMethod, lang).toLowerCase().includes(q)
    );
  }, [transactions, search, lang]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <MaskReveal trigger="mount" duration={0.6}>
          <div>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('Riwayat bayar', 'Payment history')}</h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              {t(
                'Cari nomor struk, nama pelanggan, atau cara bayar.',
                'Search receipt number, customer name, or payment method.'
              )}
            </p>
          </div>
        </MaskReveal>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Cari struk / pelanggan…', 'Search receipt / customer…')}
            className="glass-input w-full rounded-xl pl-9 pr-3 py-2 text-sm outline-none"
          />
        </div>
      </div>

      <ScrollReveal>
      <SpotlightCard className="surface overflow-hidden">
        <div className="table-wrap">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04] text-left text-xs font-semibold text-[var(--ink-muted)]">
                <th className="px-4 py-3">{t('No. Struk', 'Receipt No.')}</th>
                <th className="px-4 py-3">{t('Waktu', 'Time')}</th>
                <th className="px-4 py-3">{t('Pelanggan', 'Customer')}</th>
                <th className="px-4 py-3">{t('Layanan', 'Service')}</th>
                <th className="px-4 py-3">{t('Metode', 'Method')}</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">{t('Aksi', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]">
                    {t('Tidak ada riwayat pembayaran yang sesuai.', 'No matching payment history found.')}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/[0.04] transition-colors">
                    <td className="px-4 py-3 font-mono-num text-xs font-semibold text-white whitespace-nowrap">{tx.receiptNo}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {formatDateByLang(tx.date, lang)} · {formatTimeByLang(tx.createdAtIso, lang)}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">{tx.customerName}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {labelOrderType(tx.orderType, lang)}
                      {tx.tableNo ? ` · ${t('Meja', 'Table')} ${tx.tableNo}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[var(--ink)]">
                      <span>{labelPosPayment(tx.paymentMethod, lang)}</span>
                      {tx.syncStatus === 'pending' && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-[#FBBF24]/35 bg-[#FBBF24]/12 px-2 py-0.5 text-[10px] font-bold text-[#FDE68A]">
                          {t('Menunggu', 'Pending')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-white whitespace-nowrap">
                      <AnimatedNumber value={tx.total} formatter={formatRp} duration={600} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onShowReceipt(tx)}
                        className="inline-flex items-center gap-1.5 btn-glass rounded-lg px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {t('Struk', 'Receipt')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SpotlightCard>
      </ScrollReveal>
    </div>
  );
}
