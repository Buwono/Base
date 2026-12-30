import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Lock,
  Megaphone,
  Package,
  ShoppingBag,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import { ROLE_ORDER, type RoleId } from '../types';
import { slugifyId } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { NewBusinessPayload } from '../lib/workspaceService';
import {
  AnimatedNumber,
  AtmosphericBackdrop,
  MaskReveal,
  ScrollReveal,
  SPRING_SNAPPY,
  SpotlightCard,
  SpringButton,
  TiltButton,
} from './MotionPrimitives';
import { LandingSandbox } from './LandingSandbox';

const HERO_PANORAMA = '/src/assets/images/hero_fnb_panorama_1798073929849.jpg';
const BOTTOM_SCENE = '/src/assets/images/scene_bottom_fnb_1798073931050.jpg';

interface ShowcaseCardDef {
  id: string;
  index: string;
  titleId: string;
  titleEn: string;
  roleId: string;
  roleEn: string;
  image: string;
  descId: string;
  descEn: string;
}

const SHOWCASE_CARDS: ShowcaseCardDef[] = [
  {
    id: 'pos',
    index: '01',
    titleId: 'Kasir Cepat',
    titleEn: 'Fast Cashier',
    roleId: 'Kasir',
    roleEn: 'Cashier',
    image: '/src/assets/images/card_pos_stylized_1798073931678.jpg',
    descId:
      'Catat pesanan makan di tempat atau bawa pulang. Stok bahan otomatis terpotong dari resep, pilihan uang pas tersedia, dan struk siap dicetak.',
    descEn:
      'Take dine-in or takeaway orders. Recipe stock updates automatically, quick cash buttons speed up checkout, and receipts print cleanly.',
  },
  {
    id: 'inventory',
    index: '02',
    titleId: 'Stok & SAK EMKM',
    titleEn: 'Stock & SAK EMKM',
    roleId: 'Stok & Pembelian',
    roleEn: 'Inventory',
    image: '/src/assets/images/card_inventory_stylized_1798073931605.jpg',
    descId:
      'Pantau sisa bahan baku, perkiraan hari habis, saran beli PO, hingga faktur tunai atau kredit yang otomatis membuat jurnal SAK EMKM.',
    descEn:
      'Track ingredients, estimated days left, PO restock ideas, and cash or credit invoices that generate balanced SAK EMKM journal entries.',
  },
  {
    id: 'studio',
    index: '03',
    titleId: 'Studio Poster Promo',
    titleEn: 'Promo Poster Studio',
    roleId: 'Pemasaran',
    roleEn: 'Marketing',
    image: '/src/assets/images/card_studio_stylized_1798073932525.jpg',
    descId:
      'Ubah promo dan kartu menu menjadi poster siap pakai: atur lapisan gambar, ubah teks langsung, ganti warna, salin caption, lalu unduh.',
    descEn:
      'Turn promos and menu cards into ready-to-share posters: toggle layers, edit text directly, tweak colors, copy captions, and download.',
  },
  {
    id: 'analytics',
    index: '04',
    titleId: 'Laporan & Laba',
    titleEn: 'Reports & Profit',
    roleId: 'Pemilik Usaha',
    roleEn: 'Business Owner',
    image: '/src/assets/images/card_analytics_stylized_1798073931212.jpg',
    descId:
      'Pantau omzet, HPP, laba kotor, menu terlaris, dan menu kurang laris dibanding periode sebelumnya dengan grafik jelas siap unduh CSV.',
    descEn:
      'Monitor revenue, COGS (HPP), gross profit, top sellers, and slow items versus the prior period with clear charts and CSV export.',
  },
];

const ROLE_ICONS: Record<RoleId, React.ComponentType<{ className?: string }>> = {
  owner: TrendingUp,
  logistik: Package,
  marketing: Megaphone,
  kasir: ShoppingBag,
};

const ROLE_CARD_IMAGES: Record<RoleId, string> = {
  owner: '/src/assets/images/card_analytics_stylized_1798073931212.jpg',
  logistik: '/src/assets/images/card_inventory_stylized_1798073931605.jpg',
  marketing: '/src/assets/images/card_studio_stylized_1798073932525.jpg',
  kasir: '/src/assets/images/card_pos_stylized_1798073931678.jpg',
};

export function LarisLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-[#F4F7FC] to-[#9AA6C0] text-[#141622] font-display font-extrabold shadow-[0_6px_20px_rgba(238,243,250,0.28)] ${
          size === 'sm' ? 'h-8 w-8 text-sm' : 'h-9 w-9 text-base'
        }`}
      >
        L
      </span>
      <span
        className={`font-display font-extrabold tracking-tight text-white ${
          size === 'sm' ? 'text-lg' : 'text-xl'
        }`}
      >
        Laris
      </span>
    </span>
  );
}

function ShowcaseCarouselCard({
  card,
  offset,
  isActive,
  isSide,
  isVisible,
  onSelect,
  onTryNow,
}: {
  card: ShowcaseCardDef;
  offset: number;
  isActive: boolean;
  isSide: boolean;
  isVisible: boolean;
  onSelect: () => void;
  onTryNow: () => void;
}) {
  const { t } = useLanguage();
  const title = t(card.titleId, card.titleEn);
  const roleLabel = t(card.roleId, card.roleEn);
  const description = t(card.descId, card.descEn);
  const cardRef = useRef<HTMLDivElement>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const tiltX = useSpring(rawRx, { stiffness: 250, damping: 24, mass: 0.7 });
  const tiltY = useSpring(rawRy, { stiffness: 250, damping: 24, mass: 0.7 });

  const targetX = offset * 340;
  const targetY = isActive ? -14 : 26;
  const targetScale = isActive ? 1 : 0.86;
  const targetOpacity = isActive ? 1 : isSide ? 0.86 : 0;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || !isVisible) return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x.toFixed(1)}px`);
    el.style.setProperty('--my', `${y.toFixed(1)}px`);
    el.style.setProperty('--spot-opacity', '1');
    if (isActive && rect.width > 0 && rect.height > 0) {
      const px = x / rect.width;
      const py = y / rect.height;
      rawRx.set((0.5 - py) * 10);
      rawRy.set((px - 0.5) * 10);
    }
  };

  const handlePointerLeave = () => {
    cardRef.current?.style.setProperty('--spot-opacity', '0');
    rawRx.set(0);
    rawRy.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      onClick={() => !isActive && isSide && onSelect()}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      animate={{
        x: targetX,
        y: targetY,
        scale: targetScale,
        opacity: targetOpacity,
        zIndex: isActive ? 30 : isSide ? 20 : 10,
      }}
      transition={{ type: 'spring', stiffness: 280, damping: 26, mass: 0.9 }}
      style={{
        pointerEvents: isVisible ? 'auto' : 'none',
        transformPerspective: 1050,
        rotateX: tiltX,
        rotateY: tiltY,
      }}
      className={`spotlight-surface tilt-card-shell absolute w-[290px] sm:w-[320px] rounded-[28px] border p-6 pt-0 flex flex-col justify-between backdrop-blur-2xl transition-colors ${
        isActive
          ? 'border-white/28 bg-[linear-gradient(135deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.04)_34%,rgba(154,166,192,0.06)_68%,rgba(238,243,250,0.12)_100%),linear-gradient(180deg,rgba(46,52,74,0.56)_0%,rgba(20,22,34,0.72)_100%)] shadow-[0_34px_76px_rgba(0,0,0,0.68),inset_0_1.5px_0_rgba(255,255,255,0.38),inset_1px_0_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(154,166,192,0.2)] min-h-[430px]'
          : 'border-white/14 bg-[linear-gradient(135deg,rgba(255,255,255,0.1)_0%,rgba(255,255,255,0.02)_45%,rgba(154,166,192,0.04)_100%),linear-gradient(180deg,rgba(33,37,54,0.48)_0%,rgba(18,20,30,0.62)_100%)] shadow-[0_20px_50px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.22)] min-h-[380px] cursor-pointer hover:border-white/26'
      }`}
    >
      <div className="tilt-glare" aria-hidden="true" />
      <div className="relative -mt-20 flex flex-col items-center">
        <span className="self-end font-mono-num text-sm font-bold text-white/85 pt-2">
          <AnimatedNumber
            value={Number(card.index)}
            formatter={(n) => String(Math.round(n)).padStart(2, '0')}
            duration={650}
          />
        </span>
        <motion.div
          animate={isActive ? { y: [0, -10, 0] } : { y: 0 }}
          transition={
            isActive
              ? { repeat: Infinity, duration: 3.6, ease: 'easeInOut' }
              : { duration: 0.3 }
          }
          className="w-48 h-48 sm:w-52 sm:h-52 -mt-4 overflow-hidden img-blend-mask"
        >
          <img
            src={card.image}
            alt={title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain"
          />
        </motion.div>
      </div>

      <div className="mt-2 flex-1 flex flex-col justify-end relative z-10">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9AA6C0]">
          {roleLabel}
        </p>
        <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
          {title}
        </h3>
        <AnimatePresence mode="wait">
          {isActive && (
            <motion.p
              key={card.id + '-desc'}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28 }}
              className="mt-3 text-sm leading-relaxed text-[#BAC4D8]"
            >
              {description}
            </motion.p>
          )}
        </AnimatePresence>
        <div className="mt-5">
          <SpringButton
            onClick={(e) => {
              e.stopPropagation();
              if (isActive) onTryNow();
              else onSelect();
            }}
            magneticStrength={4}
            className="btn-glass inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <span>{isActive ? t('Coba Sekarang', 'Try Now') : t('Lihat Detail', 'View Details')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </SpringButton>
        </div>
      </div>
    </motion.div>
  );
}

const LANDING_NAV = [
  { id: 'cerita', labelId: 'Tentang', labelEn: 'About' },
  { id: 'sandbox', labelId: 'Coba Langsung', labelEn: 'Try Live' },
  { id: 'modul', labelId: 'Fitur Utama', labelEn: 'Key Features' },
  { id: 'ekosistem', labelId: 'Ekosistem', labelEn: 'Ecosystem' },
];

export function LandingView({
  onStartSimulation,
  onEnterDemo,
  loading = false,
  error = '',
}: {
  onStartSimulation: () => void;
  onEnterDemo: (role?: RoleId) => void;
  loading?: boolean;
  error?: string;
}) {
  const { t } = useLanguage();
  const heroRef = useRef<HTMLDivElement>(null);
  const modulRef = useRef<HTMLElement>(null);
  const ekoRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const { scrollYProgress: modulProgress } = useScroll({
    target: modulRef,
    offset: ['start end', 'end start'],
  });
  const { scrollYProgress: ekoProgress } = useScroll({
    target: ekoRef,
    offset: ['start end', 'end start'],
  });

  // 4-layer parallax depth choreography
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '24%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1, 1.11]);
  const titleY = useTransform(scrollYProgress, [0, 1], ['0%', '76%']);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0]);
  const titleScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);

  const stageY = useTransform(modulProgress, [0, 1], [32, -28]);
  const ekoBgY = useTransform(ekoProgress, [0, 1], ['-9%', '12%']);
  const ekoBgScale = useTransform(ekoProgress, [0, 1], [1.09, 1.0]);
  const ekoTextY = useTransform(ekoProgress, [0, 1], [24, -18]);

  const [activeIdx, setActiveIdx] = useState(1);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const totalCards = SHOWCASE_CARDS.length;

  const goPrev = () => setActiveIdx((i) => (i - 1 + totalCards) % totalCards);
  const goNext = () => setActiveIdx((i) => (i + 1) % totalCards);

  const getOffset = (idx: number) => {
    let diff = idx - activeIdx;
    if (diff > totalCards / 2) diff -= totalCards;
    if (diff < -totalCards / 2) diff += totalCards;
    return diff;
  };

  return (
    <div className="min-h-screen text-white overflow-x-clip">
      <AtmosphericBackdrop />

      {/* Centered Floating Pill Liquid Glass Navigation Bar */}
      <header className="fixed top-4 inset-x-0 z-40 px-4 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto mx-auto flex max-w-4xl items-center justify-between gap-4 rounded-full floating-pill px-4 py-2 sm:px-5"
        >
          <a href="#top" className="whitespace-nowrap shrink-0 pl-1">
            <LarisLogo size="sm" />
          </a>
          <nav
            onMouseLeave={() => setHoveredNav(null)}
            className="hidden md:flex items-center gap-1 rounded-full bg-white/[0.04] p-1 border border-white/10"
          >
            {LANDING_NAV.map((item) => {
              const isHov = hoveredNav === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onMouseEnter={() => setHoveredNav(item.id)}
                  className="relative px-4 py-1.5 text-xs font-semibold text-white/85 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {isHov && (
                    <motion.span
                      layoutId="landing-nav-hover-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-full bg-white/[0.14] border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                    />
                  )}
                  {t(item.labelId, item.labelEn)}
                </a>
              );
            })}
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <SpringButton
              disabled={loading}
              onClick={() => onEnterDemo('owner')}
              className="hidden sm:inline-flex items-center gap-1.5 btn-glass rounded-full px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {t('Coba Demo', 'Quick Demo')}
            </SpringButton>
            <SpringButton
              disabled={loading}
              onClick={onStartSimulation}
              className="inline-flex items-center gap-2 rounded-full btn-coral px-5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {loading ? t('Menyiapkan…', 'Loading…') : t('Mulai', 'Start')}
            </SpringButton>
          </div>
        </motion.div>
      </header>

      {/* Scene 1: Full-Viewport Parallax Illustrated F&B Hero */}
      <section
        id="top"
        ref={heroRef}
        className="relative flex min-h-[100svh] w-full flex-col items-center justify-start overflow-hidden"
      >
        <motion.div
          style={{ y: bgY, scale: bgScale }}
          className="absolute inset-0 will-change-transform"
        >
          <img
            src={HERO_PANORAMA}
            alt="Panorama pusat kuliner UMKM F&B Laris"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-bottom saturate-[0.65] brightness-[0.82] contrast-[1.06]"
          />
          {/* Deep Navy atmospheric scrim & horizon blend for scroll dive */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#090B12]/68 via-[#141622]/22 to-[#0C0D16]" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0B0C14] via-[#0B0C14]/88 to-transparent" />
        </motion.div>

        <motion.div
          style={{ y: titleY, opacity: titleOpacity, scale: titleScale }}
          className="relative z-10 mt-[15vh] sm:mt-[17vh] flex max-w-4xl flex-col items-center px-6 text-center will-change-transform"
        >
          <MaskReveal trigger="mount" duration={0.8} delay={0.05}>
            <h1 className="font-display text-6xl font-extrabold tracking-[0.06em] text-white drop-shadow-[0_12px_36px_rgba(0,0,0,0.65)] sm:text-8xl">
              LARIS
            </h1>
          </MaskReveal>
          <MaskReveal trigger="mount" duration={0.75} delay={0.18}>
            <p className="mt-3 max-w-xl text-balance text-lg font-medium text-[#E2E8F4] drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)] sm:text-2xl">
              {t(
                'Aplikasi Pengelola Usaha Kuliner & F&B Terpadu',
                'All-in-One Operations App for Food & Beverage Businesses'
              )}
            </p>
          </MaskReveal>
          <MaskReveal trigger="mount" duration={0.7} delay={0.3}>
            <div className="mt-7 flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <SpringButton
                  disabled={loading}
                  onClick={() => onEnterDemo('owner')}
                  className="rounded-lg btn-coral px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {loading
                    ? t('Menyiapkan…', 'Loading…')
                    : t('Coba Demo Tanpa Masuk', 'Try Demo Without Login')}
                </SpringButton>
                <SpringButton
                  disabled={loading}
                  onClick={onStartSimulation}
                  className="btn-glass rounded-lg px-6 py-3.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {t('Pilih Peran', 'Choose Role')}
                </SpringButton>
              </div>
              {error && (
                <p className="max-w-md rounded-xl border border-[#FB7185]/40 bg-[#141622]/90 px-4 py-2 text-xs text-[#FECDD3] backdrop-blur-md">
                  {error}
                </p>
              )}
            </div>
          </MaskReveal>
        </motion.div>

        <motion.a
          href="#cerita"
          animate={{ y: [0, 8, 0] }}
          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
          className="absolute bottom-7 z-10 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-white/80 hover:text-white"
        >
          {t('Jelajahi', 'Explore')}
          <ChevronDown className="h-4 w-4" />
        </motion.a>
      </section>

      {/* Scene 2: Bold Centered Story Manifesto in the Depths */}
      <section
        id="cerita"
        className="relative px-6 py-24 sm:py-32"
        style={{
          background: 'linear-gradient(180deg, #0B0C14 0%, #141622 100%)',
        }}
      >
        <div className="mx-auto max-w-4xl text-center">
          <MaskReveal duration={0.6}>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8290AC]">
              {t('Tujuan Laris', 'Our Purpose')}
            </p>
          </MaskReveal>
          <MaskReveal duration={0.8} delay={0.1}>
            <h2 className="mt-5 text-balance font-display text-2xl font-bold leading-snug text-white sm:text-4xl lg:text-[2.6rem]">
              {t('Membangun usaha kuliner bukan hanya soal rasa yang enak. Laris menyatukan ', 'Running a food business is more than great recipes. Laris connects ')}
              <span className="text-[#9AA6C0]">
                {t('kasir, stok, laporan & promosi', 'cashier, stock, reports & promos')}
              </span>
              {t(' dalam satu alur kerja yang mudah dipahami.', ' in one simple daily flow.')}
            </h2>
          </MaskReveal>
          <MaskReveal duration={0.65} delay={0.22}>
            <a
              href="#modul"
              className="mt-8 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#BAC4D8] hover:text-white transition-colors"
            >
              {t('Lihat Fitur', 'See Features')}
              <ChevronDown className="h-3.5 w-3.5" />
            </a>
          </MaskReveal>
        </div>
      </section>

      {/* Scene 2.5: Interactive Zero-Login Sandbox Preview */}
      <LandingSandbox onEnterDemo={onEnterDemo} />

      {/* Scene 3: Signature 3D Floating Breakout Card Carousel with Parallax & Tilt */}
      <section
        id="modul"
        ref={modulRef}
        className="relative overflow-hidden py-20 sm:py-28"
        style={{
          background: 'linear-gradient(180deg, #141622 0%, #1C1C28 52%, #141622 100%)',
        }}
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <motion.div
            style={{ y: stageY }}
            className="relative h-[500px] sm:h-[520px] flex items-center justify-center will-change-transform"
          >
            {SHOWCASE_CARDS.map((card, idx) => {
              const offset = getOffset(idx);
              const isActive = offset === 0;
              const isSide = Math.abs(offset) === 1;
              const isVisible = Math.abs(offset) <= 1;
              return (
                <ShowcaseCarouselCard
                  key={card.id}
                  card={card}
                  offset={offset}
                  isActive={isActive}
                  isSide={isSide}
                  isVisible={isVisible}
                  onSelect={() => setActiveIdx(idx)}
                  onTryNow={onStartSimulation}
                />
              );
            })}
          </motion.div>

          <ScrollReveal delay={0.1} className="mt-6 flex flex-wrap items-center justify-between gap-4 max-w-4xl mx-auto">
            <SpringButton
              onClick={goPrev}
              className="inline-flex items-center gap-2 rounded-full btn-coral px-5 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('Sebelumnya', 'Previous')}
            </SpringButton>

            <div className="flex items-center gap-2">
              {SHOWCASE_CARDS.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`${t('Tampilkan kartu', 'Show card')} ${c.index}`}
                  onClick={() => setActiveIdx(idx)}
                  className="relative h-2 w-10 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                >
                  {idx === activeIdx && (
                    <motion.span
                      layoutId="carousel-progress-dot"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#EEF3FA] to-[#9AA6C0] shadow-[0_0_12px_rgba(238,243,250,0.5)]"
                    />
                  )}
                </button>
              ))}
            </div>

            <SpringButton
              onClick={goNext}
              className="inline-flex items-center gap-2 rounded-full btn-coral px-5 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              {t('Berikutnya', 'Next')}
              <ArrowRight className="h-4 w-4" />
            </SpringButton>
          </ScrollReveal>
        </div>
      </section>

      {/* Scene 4: Full-Bleed Atmospheric Culinary Ecosystem Showcase with Parallax */}
      <section
        id="ekosistem"
        ref={ekoRef}
        className="relative min-h-[640px] flex flex-col justify-start overflow-hidden pt-20 pb-24 sm:pt-28"
      >
        <motion.div
          style={{ y: ekoBgY, scale: ekoBgScale }}
          className="absolute inset-0 -z-10 will-change-transform"
        >
          <img
            src={BOTTOM_SCENE}
            alt="Ekosistem usaha kuliner modern Laris"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-bottom saturate-[0.55] brightness-[0.7] contrast-[1.08]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#141622] via-[#1C1C28]/65 to-[#090B12]/55" />
        </motion.div>

        <motion.div
          style={{ y: ekoTextY }}
          className="relative z-10 mx-auto max-w-3xl px-6 text-center will-change-transform"
        >
          <MaskReveal duration={0.8}>
            <h2 className="text-balance font-display text-3xl font-extrabold text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.8)] sm:text-5xl">
              {t('Ekosistem Kuliner Modern', 'Modern Food Business Ecosystem')}
            </h2>
          </MaskReveal>
          <MaskReveal duration={0.75} delay={0.12}>
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#CBD5E7] sm:text-base drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
              {t(
                'Cocok untuk kedai kopi, rumah makan, toko roti, minuman kekinian, hingga katering — setiap anggota tim punya peran jelas dan seluruh data tersimpan rapi di browser.',
                'Built for coffee shops, eateries, bakeries, beverage stands, and catering — every teammate has a clear role with data saved neatly in your browser.'
              )}
            </p>
          </MaskReveal>
          <MaskReveal duration={0.68} delay={0.22}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <SpringButton
                disabled={loading}
                onClick={() => onEnterDemo('owner')}
                className="inline-flex items-center gap-2 rounded-full btn-coral px-6 py-3 text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {t('Coba Demo Tanpa Masuk', 'Try Demo Without Login')}
                <ArrowRight className="h-4 w-4" />
              </SpringButton>
              <a
                href="#sandbox"
                className="btn-glass inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white whitespace-nowrap"
              >
                {t('Coba Langsung', 'Try Live')}
              </a>
            </div>
          </MaskReveal>
        </motion.div>
      </section>
    </div>
  );
}

const BUSINESS_TYPES_ID = [
  'Kedai Kopi / Kafe',
  'Rumah Makan / Resto',
  'Toko Roti / Bakery',
  'Minuman Kekinian',
  'Katering',
  'Usaha Kuliner Lainnya',
];

const BUSINESS_TYPES_EN = [
  'Coffee Shop / Cafe',
  'Restaurant / Eatery',
  'Bakery / Pastry',
  'Beverage Stall',
  'Catering',
  'Other Food Business',
];

const OWNER_TITLES_ID = ['Pemilik Tunggal', 'Co-Founder / Mitra', 'Pengelola Utama'];
const OWNER_TITLES_EN = ['Sole Owner', 'Co-Founder / Partner', 'Managing Director'];

export function RoleRegistrationView({
  initialName = '',
  existingWorkspaceName = '',
  existingWorkspaceCode = '',
  onSubmit,
  onRegisterBusiness,
  onBack,
  submitting,
  error,
}: {
  initialName?: string;
  existingWorkspaceName?: string;
  existingWorkspaceCode?: string;
  onSubmit: (data: {
    displayName: string;
    role: RoleId;
    workspaceName: string;
    workspaceCode: string;
  }) => Promise<void>;
  onRegisterBusiness: (payload: NewBusinessPayload) => Promise<void>;
  onBack: () => void;
  submitting: boolean;
  error: string;
}) {
  const { lang, t, roleText } = useLanguage();
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [selectedRole, setSelectedRole] = useState<RoleId>('owner');
  const [displayName, setDisplayName] = useState(initialName || t('Pengguna Demo', 'Demo User'));
  const [workspaceName, setWorkspaceName] = useState(existingWorkspaceName || 'Dapur Nusantara');
  const [workspaceCode, setWorkspaceCode] = useState(existingWorkspaceCode || 'dapur-nusantara');

  // Business registration state (company + owner info)
  const businessTypes = lang === 'en' ? BUSINESS_TYPES_EN : BUSINESS_TYPES_ID;
  const ownerTitles = lang === 'en' ? OWNER_TITLES_EN : OWNER_TITLES_ID;
  const [bizName, setBizName] = useState('');
  const [bizType, setBizType] = useState(BUSINESS_TYPES_ID[0]);
  const [bizYear, setBizYear] = useState(String(new Date().getFullYear()));
  const [bizPhone, setBizPhone] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizCity, setBizCity] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizNib, setBizNib] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerTitle, setOwnerTitle] = useState(OWNER_TITLES_ID[0]);
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [loadSampleData, setLoadSampleData] = useState(true);
  const [formError, setFormError] = useState('');

  const isOwner = selectedRole === 'owner';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    await onSubmit({
      displayName: displayName.trim() || t('Pengguna Demo', 'Demo User'),
      role: selectedRole,
      workspaceName: workspaceName.trim() || 'Dapur Nusantara',
      workspaceCode: slugifyId(workspaceCode || workspaceName, 'dapur-nusantara'),
    });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (bizName.trim().length < 2) {
      setFormError(t('Nama usaha wajib diisi (minimal 2 karakter).', 'Business name is required (min 2 characters).'));
      return;
    }
    if (!bizCity.trim() || !bizAddress.trim()) {
      setFormError(t('Kota dan alamat lengkap usaha wajib diisi.', 'City and full business address are required.'));
      return;
    }
    if (bizPhone.trim().length < 8) {
      setFormError(t('Nomor telepon / WhatsApp usaha belum valid.', 'Please enter a valid business phone / WhatsApp number.'));
      return;
    }
    if (ownerName.trim().length < 2) {
      setFormError(t('Nama lengkap pemilik wajib diisi.', 'Owner full name is required.'));
      return;
    }
    if (ownerPhone.trim().length < 8) {
      setFormError(t('Nomor HP / WhatsApp pemilik belum valid.', 'Please enter a valid owner phone / WhatsApp number.'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
      setFormError(t('Alamat email pemilik belum valid.', 'Please enter a valid owner email address.'));
      return;
    }

    await onRegisterBusiness({
      businessName: bizName.trim(),
      businessType: bizType,
      establishedYear: bizYear.trim(),
      businessPhone: bizPhone.trim(),
      businessEmail: bizEmail.trim(),
      businessCity: bizCity.trim(),
      businessAddress: bizAddress.trim(),
      nibOrLegal: bizNib.trim(),
      ownerName: ownerName.trim(),
      ownerTitle,
      ownerPhone: ownerPhone.trim(),
      ownerEmail: ownerEmail.trim(),
      loadSampleData,
    });
  };

  return (
    <div className="min-h-screen px-5 py-8 sm:px-8 text-white">
      <AtmosphericBackdrop />
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <LarisLogo />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-secondary)] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('Kembali', 'Back')}
          </button>
        </div>

        <MaskReveal trigger="mount" duration={0.62} className="mt-8">
          <SpotlightCard className="surface p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/12 pb-5">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#9AA6C0]">
                  {t('Simulasi Lokal di Browser', 'Local Browser Simulation')}
                </p>
                <h1 className="mt-1 text-2xl font-extrabold text-white">
                  {authTab === 'login'
                    ? t('Isi nama dan pilih peran Anda', 'Enter your name and pick a role')
                    : t('Daftarkan Usaha UMKM Baru', 'Register a New Business')}
                </h1>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  {authTab === 'login'
                    ? t(
                        'Langsung jalan di browser tanpa koneksi luar. Belum punya usaha terdaftar? Pilih tab Daftar Usaha Baru.',
                        'Runs directly in your browser with no external database. New business? Switch to Register Business.'
                      )
                    : t(
                        'Lengkapi informasi perusahaan dan data pemilik untuk menyiapkan ruang usaha baru di browser ini.',
                        'Fill in company and owner information to set up your new business space in this browser.'
                      )}
                </p>
              </div>

              <div
                role="tablist"
                aria-label={t('Pilih mode masuk', 'Choose entry mode')}
                className="inline-flex items-center gap-1 rounded-full floating-pill p-1 shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'login'}
                  onClick={() => {
                    setAuthTab('login');
                    setFormError('');
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'login' ? 'btn-coral' : 'text-[#BAC4D8] hover:text-white'
                  }`}
                >
                  {t('Masuk Simulasi', 'Sign In')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'register'}
                  onClick={() => {
                    setAuthTab('register');
                    setFormError('');
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'register' ? 'btn-coral' : 'text-[#BAC4D8] hover:text-white'
                  }`}
                >
                  {t('Daftar Usaha Baru', 'Register Business')}
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {authTab === 'login' ? (
                <motion.form
                  key="tab-login"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleSubmit}
                  className="mt-6 space-y-6"
                >
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {ROLE_ORDER.map((roleId) => {
                      const role = roleText(roleId);
                      const Icon = ROLE_ICONS[roleId];
                      const active = selectedRole === roleId;
                      return (
                        <TiltButton
                          key={roleId}
                          type="button"
                          maxTilt={4.5}
                          onClick={() => setSelectedRole(roleId)}
                          className={`flex flex-col items-start rounded-2xl border p-4 text-left backdrop-blur-2xl transition-colors cursor-pointer overflow-hidden ${
                            active
                              ? 'border-white/50 bg-[linear-gradient(135deg,rgba(255,255,255,0.2)_0%,rgba(154,166,192,0.14)_45%,rgba(28,28,40,0.68)_100%)] shadow-[0_18px_42px_rgba(238,243,250,0.14),inset_0_1.5px_0_rgba(255,255,255,0.45)]'
                              : 'border-white/14 bg-[linear-gradient(135deg,rgba(255,255,255,0.1)_0%,rgba(255,255,255,0.02)_60%,rgba(20,22,34,0.45)_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:border-white/28'
                          }`}
                        >
                          <div className="w-full flex items-center justify-between">
                            <div
                              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                active ? 'btn-coral' : 'bg-white/10 text-white'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            {active && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EEF3FA] text-[#141622]">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="mx-auto my-2 h-24 w-24 overflow-hidden img-blend-mask">
                            <img
                              src={ROLE_CARD_IMAGES[roleId]}
                              alt={role.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <span className="font-display text-sm font-bold text-white">{role.title}</span>
                          <p className="mt-0.5 text-[11px] text-[#9AA6C0]">{role.subtitle}</p>
                          <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {role.description}
                          </p>
                        </TiltButton>
                      );
                    })}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                        {t('Nama Anda', 'Your name')}
                      </label>
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                      />
                    </div>

                    {isOwner ? (
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Nama usaha kuliner', 'Business name')}
                        </label>
                        <input
                          required
                          minLength={2}
                          maxLength={100}
                          value={workspaceName}
                          onChange={(e) => {
                            setWorkspaceName(e.target.value);
                            setWorkspaceCode(slugifyId(e.target.value, 'dapur-nusantara'));
                          }}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Usaha yang sedang aktif', 'Active business space')}
                        </label>
                        <div className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#CBD5E7]">
                          {existingWorkspaceName || workspaceName}
                        </div>
                      </div>
                    )}
                  </div>

                  {(formError || error) && (
                    <p className="rounded-xl border border-[#FB7185]/40 bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[#FECDD3]">
                      {formError || error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <Lock className="h-3.5 w-3.5 text-[#9AA6C0] shrink-0" />
                      <span>
                        {t('Belum punya akun usaha UMKM?', "Don't have a business account yet?")}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('register');
                          setFormError('');
                        }}
                        className="font-bold text-[#EEF3FA] underline underline-offset-4 hover:text-[#F4A261] cursor-pointer"
                      >
                        {t('Daftar Usaha Baru', 'Register Business')}
                      </button>
                    </div>
                    <SpringButton
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl btn-coral px-6 py-3 text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {submitting
                        ? t('Menyiapkan…', 'Loading…')
                        : t(
                            `Masuk sebagai ${roleText(selectedRole).shortLabel}`,
                            `Enter as ${roleText(selectedRole).shortLabel}`
                          )}
                      <ArrowRight className="h-4 w-4" />
                    </SpringButton>
                  </div>
                </motion.form>
              ) : (
                <motion.form
                  key="tab-register"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleRegisterSubmit}
                  className="mt-6 space-y-6"
                >
                  {/* Section 1: Company / Business Information */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#EEF3FA]">
                        <Building2 className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          {t('Informasi Usaha / Perusahaan', 'Company / Business Information')}
                        </h2>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {t(
                            'Identitas brand dan lokasi operasional usaha kuliner Anda.',
                            'Your food business brand identity and operating location.'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Nama Usaha / Brand *', 'Business / Brand Name *')}
                        </label>
                        <input
                          required
                          minLength={2}
                          maxLength={100}
                          value={bizName}
                          onChange={(e) => setBizName(e.target.value)}
                          placeholder={t('Contoh: Kopi Senja Bogor', 'e.g., Sunset Coffee House')}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Jenis Usaha *', 'Business Type *')}
                        </label>
                        <select
                          value={bizType}
                          onChange={(e) => setBizType(e.target.value)}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none bg-[#1B1E2C]"
                        >
                          {businessTypes.map((bt) => (
                            <option key={bt} value={bt} className="bg-[#1B1E2C] text-white">
                              {bt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Tahun Berdiri', 'Year Established')}
                        </label>
                        <input
                          type="number"
                          min={1950}
                          max={new Date().getFullYear()}
                          value={bizYear}
                          onChange={(e) => setBizYear(e.target.value)}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm font-mono-num outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('No. Telepon / WA Usaha *', 'Business Phone / WhatsApp *')}
                        </label>
                        <input
                          required
                          type="tel"
                          maxLength={30}
                          value={bizPhone}
                          onChange={(e) => setBizPhone(e.target.value)}
                          placeholder="0812-3456-7890"
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm font-mono-num outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Email Usaha (opsional)', 'Business Email (optional)')}
                        </label>
                        <input
                          type="email"
                          maxLength={120}
                          value={bizEmail}
                          onChange={(e) => setBizEmail(e.target.value)}
                          placeholder="halo@usahamu.id"
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Kota / Kabupaten *', 'City / Regency *')}
                        </label>
                        <input
                          required
                          maxLength={80}
                          value={bizCity}
                          onChange={(e) => setBizCity(e.target.value)}
                          placeholder={t('Contoh: Bogor', 'e.g., Bogor')}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Alamat Lengkap Usaha *', 'Full Business Address *')}
                        </label>
                        <input
                          required
                          maxLength={240}
                          value={bizAddress}
                          onChange={(e) => setBizAddress(e.target.value)}
                          placeholder={t(
                            'Jl. Pajajaran No. 12, Kec. Bogor Tengah',
                            '12 Main Street, Central District'
                          )}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('NIB / Izin Usaha (opsional)', 'Business Permit / NIB (optional)')}
                        </label>
                        <input
                          maxLength={60}
                          value={bizNib}
                          onChange={(e) => setBizNib(e.target.value)}
                          placeholder={t('Contoh: 1234567890123', 'e.g., 1234567890123')}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm font-mono-num outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Owner Information */}
                  <div className="space-y-4 border-t border-white/10 pt-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#EEF3FA]">
                        <UserIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          {t('Informasi Pemilik Usaha', 'Owner Information')}
                        </h2>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {t(
                            'Data penanggung jawab utama yang otomatis masuk sebagai Pemilik Usaha.',
                            'Primary contact details who will sign in automatically as Business Owner.'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Nama Lengkap Pemilik *', 'Owner Full Name *')}
                        </label>
                        <input
                          required
                          minLength={2}
                          maxLength={120}
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          placeholder={t('Contoh: Budi Santoso', 'e.g., Alex Morgan')}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Jabatan / Status *', 'Role / Ownership Status *')}
                        </label>
                        <select
                          value={ownerTitle}
                          onChange={(e) => setOwnerTitle(e.target.value)}
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none bg-[#1B1E2C]"
                        >
                          {ownerTitles.map((ot) => (
                            <option key={ot} value={ot} className="bg-[#1B1E2C] text-white">
                              {ot}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('No. HP / WhatsApp Pemilik *', 'Owner Phone / WhatsApp *')}
                        </label>
                        <input
                          required
                          type="tel"
                          maxLength={30}
                          value={ownerPhone}
                          onChange={(e) => setOwnerPhone(e.target.value)}
                          placeholder="0812-9876-5432"
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm font-mono-num outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                          {t('Email Pemilik *', 'Owner Email *')}
                        </label>
                        <input
                          required
                          type="email"
                          maxLength={120}
                          value={ownerEmail}
                          onChange={(e) => setOwnerEmail(e.target.value)}
                          placeholder="pemilik@usahamu.id"
                          className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Sample Data Toggle */}
                  <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={loadSampleData}
                      onChange={(e) => setLoadSampleData(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#E85D2A]"
                    />
                    <span className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      <strong className="text-white block">
                        {t(
                          'Langsung isi contoh menu, stok & transaksi 14 hari',
                          'Pre-load sample menus, stock & 14 days of transactions'
                        )}
                      </strong>
                      {t(
                        'Memudahkan Anda langsung mencoba laporan, kasir, dan saran promo. Bisa dikosongkan kapan saja di menu Pengaturan.',
                        'Lets you test reports, cashier, and promo ideas immediately. Can be cleared anytime in Settings.'
                      )}
                    </span>
                  </label>

                  {(formError || error) && (
                    <p className="rounded-xl border border-[#FB7185]/40 bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[#FECDD3]">
                      {formError || error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <span>{t('Sudah punya usaha terdaftar?', 'Already have a business?')}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('login');
                          setFormError('');
                        }}
                        className="font-bold text-[#EEF3FA] underline underline-offset-4 hover:text-[#F4A261] cursor-pointer"
                      >
                        {t('Masuk Simulasi', 'Sign In')}
                      </button>
                    </div>
                    <SpringButton
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl btn-coral px-6 py-3 text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {submitting
                        ? t('Mendaftarkan…', 'Registering…')
                        : t('Daftar & Masuk sebagai Pemilik', 'Register & Enter as Owner')}
                      <ArrowRight className="h-4 w-4" />
                    </SpringButton>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </SpotlightCard>
        </MaskReveal>
      </div>
    </div>
  );
}
