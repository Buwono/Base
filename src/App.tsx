import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChefHat,
  ClipboardList,
  CloudOff,
  Home,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Wifi,
  X,
} from 'lucide-react';
import {
  PAGE_GROUPS,
  PAGE_ORDER,
  ROLE_ORDER,
  ROLES,
  type CartItem,
  type PageId,
  type PurchaseSuggestion,
  type RoleId,
  type Transaction,
  type UserProfile,
  type WorkspaceData,
} from './types';
import {
  LanguageProvider,
  labelDemoName,
  useLanguage,
} from './lib/i18n';
import {
  addIngredient,
  addPurchaseSuggestions,
  adjustIngredientStock,
  clearActiveSession,
  createCampaignFromInsight,
  deleteGraphicAsset,
  enterDemoMode,
  extractFriendlyError,
  getStoredWorkspaceMeta,
  loadActiveSession,
  markTransactionsSynced,
  recordPurchaseInvoice,
  registerNewBusiness,
  registerSimulationUser,
  resetWorkspaceData,
  type NewBusinessPayload,
  saveGraphicAsset,
  seedInitialWorkspaceData,
  settlePurchaseDebt,
  submitPosTransaction,
  subscribeWorkspaceData,
  switchDemoRole,
  updateCampaignItem,
  updateMenuRecipe,
  updatePurchaseSuggestion,
  updateWorkspaceSettings,
} from './lib/workspaceService';
import {
  enqueueOfflineTransaction,
  flushOfflineQueue,
  getSimulatedOffline,
  readOfflineQueue,
  setSimulatedOffline,
} from './lib/offlineQueue';
import { LandingView, LarisLogo, RoleRegistrationView } from './components/AuthViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReceiptModal } from './components/ReceiptModal';
import { RoleAssistantWidget } from './components/RoleAssistantWidget';
import { clearAllRoleChatHistories } from './lib/assistantEngine';
import { PosPage, RiwayatPage } from './components/PosPage';
import { MutasiPage, PembelianPage, SaranBeliPage, StokPage } from './components/InventoryPages';
import { PemasaranPage, TakaranMenuPage } from './components/MenuAndMarketingPages';
import {
  AktivitasPage,
  LaporanPage,
  PengaturanPage,
  RingkasanPage,
} from './components/DashboardAndReportPages';
import { AnimatedNumber, AtmosphericBackdrop, MASK_EASE, SPRING_SNAPPY } from './components/MotionPrimitives';

const NAV_ICONS: Record<PageId, React.ComponentType<{ className?: string }>> = {
  ringkasan: Home,
  kasir: ShoppingBag,
  riwayat: Receipt,
  stok: Package,
  'saran-beli': ClipboardList,
  pembelian: BookOpen,
  takaran: ChefHat,
  mutasi: SlidersHorizontal,
  pemasaran: Megaphone,
  laporan: BarChart3,
  aktivitas: Activity,
  pengaturan: Settings,
};

const EMPTY_WORKSPACE: WorkspaceData = {
  workspace: null,
  members: [],
  ingredients: [],
  menus: [],
  purchaseSuggestions: [],
  purchases: [],
  journalEntries: [],
  campaigns: [],
  transactions: [],
  stockMutations: [],
  activities: [],
  graphicAssets: [],
};

interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

function LarisApp() {
  const { lang, t, roleText, pageLabel, groupLabel } = useLanguage();
  const [authReady, setAuthReady] = useState(false);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [data, setData] = useState<WorkspaceData>(EMPTY_WORKSPACE);
  const [activePage, setActivePage] = useState<PageId>('ringkasan');
  const [slideDir, setSlideDir] = useState(1);
  const prevPageIdxRef = useRef(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [largeText, setLargeText] = useState(() => localStorage.getItem('laris_large_text') === '1');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [mutasiPrefillId, setMutasiPrefillId] = useState<string | null>(null);
  const [purchasePrefill, setPurchasePrefill] = useState<PurchaseSuggestion | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [chatResetTick, setChatResetTick] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [simOffline, setSimOffline] = useState(() => getSimulatedOffline());
  const [pendingSyncCount, setPendingSyncCount] = useState(() => readOfflineQueue().length);
  const [syncing, setSyncing] = useState(false);
  const isOffline = !browserOnline || simOffline;

  const showToast = (message: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Large text scale accessibility toggle
  useEffect(() => {
    document.documentElement.classList.toggle('text-scale-lg', largeText);
    localStorage.setItem('laris_large_text', largeText ? '1' : '0');
  }, [largeText]);

  const runAutoSync = async (silent = false) => {
    const queue = readOfflineQueue();
    if (queue.length === 0 || !browserOnline || simOffline || syncing) return;
    setSyncing(true);
    try {
      const { syncedIds, remaining } = await flushOfflineQueue();
      setPendingSyncCount(remaining.length);
      if (syncedIds.length > 0) {
        await markTransactionsSynced(syncedIds);
        showToast(
          t(
            `${syncedIds.length} transaksi offline berhasil terkirim!`,
            `${syncedIds.length} offline orders synced!`
          ),
          'success'
        );
      }
    } catch {
      if (!silent)
        showToast(
          t(
            'Pengiriman tertunda — akan dicoba otomatis saat internet stabil.',
            'Sync delayed — will retry automatically when online.'
          ),
          'info'
        );
    } finally {
      setSyncing(false);
    }
  };

  // Track real browser connectivity
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-flush offline queue when returning online
  useEffect(() => {
    if (browserOnline && !simOffline && pendingSyncCount > 0) {
      void runAutoSync(true);
    }
  }, [browserOnline, simOffline, pendingSyncCount]);

  // Restore active local simulation session OR handle QR-code ?demo=1 auto-entry
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demoParam = params.get('demo');
    if (demoParam) {
      const targetRole: RoleId =
        demoParam === 'kasir' || demoParam === 'logistik' || demoParam === 'marketing' || demoParam === 'owner'
          ? demoParam
          : 'owner';
      void enterDemoMode(targetRole)
        .then((demoProfile) => {
          setProfile({ ...demoProfile, displayName: labelDemoName(demoProfile.role, lang) });
          const home = ROLES[demoProfile.role].homePage;
          setActivePage(home);
          prevPageIdxRef.current = PAGE_ORDER.indexOf(home);
          window.history.replaceState({}, '', window.location.pathname);
          showToast(
            t(
              `Mode Demo aktif sebagai ${roleText(demoProfile.role).title}.`,
              `Demo Mode active as ${roleText(demoProfile.role).title}.`
            ),
            'success'
          );
        })
        .finally(() => setAuthReady(true));
      return;
    }

    const saved = loadActiveSession();
    if (saved) {
      setProfile(saved);
      const home = ROLES[saved.role].homePage;
      setActivePage(home);
      prevPageIdxRef.current = PAGE_ORDER.indexOf(home);
    }
    setAuthReady(true);
  }, []);

  // Subscribe to workspace data once authenticated & registered
  useEffect(() => {
    if (!profile) return;
    const unsub = subscribeWorkspaceData(
      profile.workspaceId,
      profile.role,
      (partial) => {
        setData((prev) => ({ ...prev, ...partial }));
      },
      (err) => {
        showToast(extractFriendlyError(err), 'error');
      }
    );
    return unsub;
  }, [profile?.workspaceId, profile?.role]);

  const roleMeta = profile ? ROLES[profile.role] : null;

  const groupedNavItems = useMemo(() => {
    if (!roleMeta) return [];
    return PAGE_GROUPS.map((group) => ({
      ...group,
      pages: group.pages.filter((p) => roleMeta.allowedPages.includes(p)),
    })).filter((group) => group.pages.length > 0);
  }, [roleMeta]);

  const pendingSuggestionsCount = useMemo(
    () => data.purchaseSuggestions.filter((s) => s.status === 'Menunggu').length,
    [data.purchaseSuggestions]
  );

  const navigate = (nextPage: PageId) => {
    if (roleMeta && !roleMeta.allowedPages.includes(nextPage)) {
      showToast(
        t(
          'Halaman ini tidak tersedia untuk peran Anda.',
          'This page is not available for your role.'
        ),
        'error'
      );
      return;
    }
    const nextIdx = PAGE_ORDER.indexOf(nextPage);
    setSlideDir(nextIdx >= prevPageIdxRef.current ? 1 : -1);
    prevPageIdxRef.current = nextIdx;
    setActivePage(nextPage);
    setMobileNavOpen(false);
  };

  const handleStartSimulation = () => {
    setAuthError('');
    setShowRoleForm(true);
  };

  const handleEnterDemo = async (role: RoleId = 'owner') => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const demoProfile = await enterDemoMode(role);
      setProfile({ ...demoProfile, displayName: labelDemoName(demoProfile.role, lang) });
      setShowRoleForm(false);
      const home = ROLES[demoProfile.role].homePage;
      setActivePage(home);
      prevPageIdxRef.current = PAGE_ORDER.indexOf(home);
      showToast(
        t(
          `Mode Demo tanpa masuk aktif — ${roleText(demoProfile.role).title}.`,
          `Demo Mode active — ${roleText(demoProfile.role).title}.`
        ),
        'success'
      );
    } catch (err) {
      setAuthError(extractFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSwitchDemoRole = async (nextRole: RoleId) => {
    if (!profile || !profile.isDemoMode || profile.role === nextRole) return;
    const nextProfile = await switchDemoRole(profile, nextRole);
    setProfile({ ...nextProfile, displayName: labelDemoName(nextRole, lang) });
    const home = ROLES[nextRole].homePage;
    setActivePage(home);
    prevPageIdxRef.current = PAGE_ORDER.indexOf(home);
    setMobileNavOpen(false);
    showToast(
      t(
        `Beralih ke peran ${roleText(nextRole).title} (Demo).`,
        `Switched to ${roleText(nextRole).title} (Demo).`
      ),
      'info'
    );
  };

  const toggleSimulatedOffline = () => {
    const next = !simOffline;
    setSimOffline(next);
    setSimulatedOffline(next);
    showToast(
      next
        ? t(
            'Uji Tanpa Internet aktif — kasir tetap jalan & transaksi menunggu terkirim.',
            'Offline test active — cashier keeps working & orders wait to send.'
          )
        : t(
            'Internet kembali normal — memeriksa transaksi yang menunggu terkirim.',
            'Back online — checking pending offline orders.'
          ),
      next ? 'info' : 'success'
    );
  };

  const handleRegister = async (payload: {
    displayName: string;
    role: RoleId;
    workspaceName: string;
    workspaceCode: string;
  }) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const created = await registerSimulationUser({
        displayName: payload.displayName,
        role: payload.role,
        workspaceName: payload.workspaceName,
        workspaceCode: payload.workspaceCode,
      });
      setProfile(created);
      setShowRoleForm(false);
      const home = ROLES[created.role].homePage;
      setActivePage(home);
      prevPageIdxRef.current = PAGE_ORDER.indexOf(home);
      showToast(
        t(
          `Simulasi dimulai sebagai ${roleText(created.role).title}.`,
          `Simulation started as ${roleText(created.role).title}.`
        ),
        'success'
      );
    } catch (err) {
      setAuthError(extractFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterBusiness = async (payload: NewBusinessPayload) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const created = await registerNewBusiness(payload);
      clearAllRoleChatHistories();
      setChatResetTick((n) => n + 1);
      setProfile(created);
      setShowRoleForm(false);
      setActivePage('ringkasan');
      prevPageIdxRef.current = PAGE_ORDER.indexOf('ringkasan');
      showToast(
        t(
          `Usaha "${payload.businessName}" berhasil didaftarkan!`,
          `Business "${payload.businessName}" has been registered!`
        ),
        'success'
      );
    } catch (err) {
      setAuthError(extractFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedInitialWorkspaceData(profile.workspaceId, profile.uid, profile.displayName);
      showToast(
        t(
          'Data contoh lengkap & transaksi 14 hari berhasil dimuat!',
          'Sample data & 14 days of transactions loaded!'
        ),
        'success'
      );
    } catch (err) {
      showToast(extractFriendlyError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleResetData = async () => {
    if (!profile) return;
    setResetting(true);
    try {
      await resetWorkspaceData(profile.workspaceId, profile.uid, profile.displayName);
      setCart([]);
      setReceiptTx(null);
      setMutasiPrefillId(null);
      setPurchasePrefill(null);
      clearAllRoleChatHistories();
      setChatResetTick((n) => n + 1);
      showToast(
        t(
          'Data simulasi berhasil dikosongkan.',
          'Simulation data has been cleared.'
        ),
        'info'
      );
    } catch (err) {
      showToast(extractFriendlyError(err), 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleSignOut = () => {
    clearActiveSession();
    setCart([]);
    setReceiptTx(null);
    setProfile(null);
    setData(EMPTY_WORKSPACE);
    setShowRoleForm(true);
  };

  // Initial loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <AtmosphericBackdrop />
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_SNAPPY}
          className="flex flex-col items-center gap-3"
        >
          <LarisLogo />
          <p className="text-sm text-[var(--ink-secondary)]">
            {t('Menyiapkan simulasi lokal…', 'Preparing local simulation…')}
          </p>
        </motion.div>
      </div>
    );
  }

  // Landing & Simulation Role Form
  if (!profile) {
    if (showRoleForm) {
      const existingWs = getStoredWorkspaceMeta();
      return (
        <RoleRegistrationView
          existingWorkspaceName={existingWs?.businessName || ''}
          existingWorkspaceCode={existingWs?.id || ''}
          onSubmit={handleRegister}
          onRegisterBusiness={handleRegisterBusiness}
          onBack={() => setShowRoleForm(false)}
          submitting={authLoading}
          error={authError}
        />
      );
    }
    return (
      <LandingView
        onStartSimulation={handleStartSimulation}
        onEnterDemo={(r) => void handleEnterDemo(r)}
        loading={authLoading}
        error={authError}
      />
    );
  }

  const businessName = data.workspace?.businessName || 'Dapur Nusantara';

  const renderPage = () => {
    switch (activePage) {
      case 'ringkasan':
        return (
          <RingkasanPage
            workspace={data.workspace}
            ingredients={data.ingredients}
            menus={data.menus}
            transactions={data.transactions}
            suggestions={data.purchaseSuggestions}
            campaigns={data.campaigns}
            activities={data.activities}
            graphicAssets={data.graphicAssets}
            userUid={profile.uid}
            onSaveAsset={(asset) => saveGraphicAsset({ workspaceId: profile.workspaceId, asset })}
            onDeleteAsset={(assetId) => deleteGraphicAsset(profile.workspaceId, assetId)}
            onNavigate={navigate}
            onSeedDemo={handleSeedDemo}
            seeding={seeding}
            onToast={showToast}
          />
        );
      case 'kasir':
        return (
          <PosPage
            menus={data.menus}
            ingredients={data.ingredients}
            cart={cart}
            setCart={setCart}
            cashierUid={profile.uid}
            cashierName={profile.displayName}
            isOffline={isOffline}
            pendingSyncCount={pendingSyncCount}
            onSyncNow={() => void runAutoSync(false)}
            onCompleteTransaction={async (tx, deductions) => {
              await submitPosTransaction({
                workspaceId: profile.workspaceId,
                transaction: tx,
                deductions,
                actorUid: profile.uid,
                actorName: profile.displayName,
              });
              if (isOffline) {
                const updated = enqueueOfflineTransaction({
                  id: tx.id,
                  receiptNo: tx.receiptNo,
                  total: tx.total,
                  createdAtIso: tx.createdAtIso,
                });
                setPendingSyncCount(updated.length);
              }
            }}
            onShowReceipt={setReceiptTx}
            onToast={showToast}
          />
        );
      case 'riwayat':
        return <RiwayatPage transactions={data.transactions} onShowReceipt={setReceiptTx} />;
      case 'stok':
        return (
          <StokPage
            ingredients={data.ingredients}
            onAddIngredient={(ing) =>
              addIngredient(profile.workspaceId, ing, profile.uid, profile.displayName)
            }
            onJumpToMutasi={(ingId) => {
              setMutasiPrefillId(ingId);
              navigate('mutasi');
            }}
            onToast={showToast}
          />
        );
      case 'saran-beli':
        return (
          <SaranBeliPage
            suggestions={data.purchaseSuggestions}
            ingredients={data.ingredients}
            autoBudgetCap={data.workspace?.autoRestockBudget ?? 750_000}
            isOwner={profile.role === 'owner'}
            isOffline={isOffline}
            onUpdateBudgetCap={(cap) =>
              updateWorkspaceSettings(profile.workspaceId, { autoRestockBudget: cap })
            }
            onAddSuggestions={(drafts) =>
              addPurchaseSuggestions({
                suggestions: drafts,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onUpdateSuggestion={(params) =>
              updatePurchaseSuggestion({
                workspaceId: profile.workspaceId,
                ...params,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onCreateInvoiceFromSuggestion={(s) => {
              setPurchasePrefill(s);
              navigate('pembelian');
            }}
            onToast={showToast}
          />
        );
      case 'pembelian':
        return (
          <PembelianPage
            ingredients={data.ingredients}
            purchases={data.purchases}
            journalEntries={data.journalEntries}
            prefillSuggestion={purchasePrefill}
            onClearPrefill={() => setPurchasePrefill(null)}
            actorUid={profile.uid}
            isOffline={isOffline}
            onRecordPurchase={(purchase, ingredient, linkedSuggestionId) =>
              recordPurchaseInvoice({
                workspaceId: profile.workspaceId,
                purchase,
                ingredient,
                linkedSuggestionId,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onSettleDebt={(purchase) =>
              settlePurchaseDebt({
                workspaceId: profile.workspaceId,
                purchase,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onToast={showToast}
          />
        );
      case 'takaran':
        return (
          <TakaranMenuPage
            menus={data.menus}
            ingredients={data.ingredients}
            businessName={businessName}
            userUid={profile.uid}
            graphicAssets={data.graphicAssets}
            onUpdateMenu={(menu, price, recipe) =>
              updateMenuRecipe({
                workspaceId: profile.workspaceId,
                menu,
                price,
                recipe,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onSaveAsset={(asset) => saveGraphicAsset({ workspaceId: profile.workspaceId, asset })}
            onDeleteAsset={(assetId) => deleteGraphicAsset(profile.workspaceId, assetId)}
            onToast={showToast}
          />
        );
      case 'mutasi':
        return (
          <MutasiPage
            ingredients={data.ingredients}
            mutations={data.stockMutations}
            initialIngredientId={mutasiPrefillId}
            onAdjustStock={(params) =>
              adjustIngredientStock({
                workspaceId: profile.workspaceId,
                ...params,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onToast={showToast}
          />
        );
      case 'pemasaran':
        return (
          <PemasaranPage
            campaigns={data.campaigns}
            menus={data.menus}
            ingredients={data.ingredients}
            transactions={data.transactions}
            businessName={businessName}
            userUid={profile.uid}
            graphicAssets={data.graphicAssets}
            onUpdateCampaign={(params) =>
              updateCampaignItem({
                workspaceId: profile.workspaceId,
                ...params,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onCreateCampaign={(campaign) =>
              createCampaignFromInsight({
                workspaceId: profile.workspaceId,
                campaign,
                actorUid: profile.uid,
                actorName: profile.displayName,
              })
            }
            onSaveAsset={(asset) => saveGraphicAsset({ workspaceId: profile.workspaceId, asset })}
            onDeleteAsset={(assetId) => deleteGraphicAsset(profile.workspaceId, assetId)}
            onToast={showToast}
          />
        );
      case 'laporan':
        return (
          <LaporanPage
            transactions={data.transactions}
            menus={data.menus}
            onToast={showToast}
          />
        );
      case 'aktivitas':
        return <AktivitasPage activities={data.activities} />;
      case 'pengaturan':
        return (
          <PengaturanPage
            profile={profile}
            workspace={data.workspace}
            members={data.members}
            largeText={largeText}
            onToggleLargeText={setLargeText}
            onSaveBusinessName={(name) =>
              updateWorkspaceSettings(profile.workspaceId, { businessName: name })
            }
            onSeedDemo={handleSeedDemo}
            seeding={seeding}
            onResetData={handleResetData}
            resetting={resetting}
            onToast={showToast}
          />
        );
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between floating-sidebar rounded-3xl px-3.5 py-4">
      <div className="min-h-0 flex-1 flex flex-col">
        <div className="px-2 pb-4 border-b border-white/10">
          <LarisLogo size="sm" />
          <p className="mt-2.5 truncate text-xs font-semibold text-white">{businessName}</p>
          <p className="text-[11px] text-[var(--ink-muted)] truncate">
            {profile ? roleText(profile.role).title : ''}
          </p>
        </div>

        <nav className="mt-4 flex-1 overflow-y-auto space-y-4 pr-1" aria-label={t('Menu utama', 'Main menu')}>
          {groupedNavItems.map((group, groupIdx) => (
            <div
              key={group.id}
              className={groupIdx > 0 ? 'border-t border-white/[0.08] pt-3.5' : ''}
            >
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8290AC]">
                {groupLabel(group.id)}
              </p>
              <div className="space-y-1">
                {group.pages.map((pageId) => {
                  const Icon = NAV_ICONS[pageId];
                  const active = activePage === pageId;
                  return (
                    <button
                      key={pageId}
                      type="button"
                      onClick={() => navigate(pageId)}
                      className={`relative w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-white font-semibold'
                          : 'text-[var(--ink-secondary)] hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-xl border border-white/28 bg-gradient-to-br from-white/20 via-[#9AA6C0]/14 to-white/[0.04] backdrop-blur-xl shadow-[0_8px_22px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-1px_0_rgba(154,166,192,0.18)]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#EEF3FA]' : 'text-[var(--ink-muted)]'}`} />
                        <span className="truncate">{pageLabel(pageId)}</span>
                      </span>
                      {pageId === 'saran-beli' && pendingSuggestionsCount > 0 && (
                        <span className="relative z-10 font-mono-num text-[11px] font-bold text-[#FBBF24]">
                          <AnimatedNumber value={pendingSuggestionsCount} formatter={(n) => `${Math.round(n)}`} duration={500} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="mt-4 border-t border-white/10 pt-3 px-1.5 space-y-3">
        {/* Offline Status & Test Toggle */}
        <button
          type="button"
          onClick={toggleSimulatedOffline}
          title={t('Klik untuk menguji kasir tanpa internet', 'Click to test offline cashier mode')}
          className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
            isOffline
              ? 'border-[#FBBF24]/35 bg-[#FBBF24]/12 text-[#FDE68A]'
              : 'border-[#34D399]/25 bg-[#34D399]/10 text-[#6EE7B7]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {syncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : isOffline ? (
              <CloudOff className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Wifi className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">
              {syncing
                ? t('Mengirim…', 'Sending…')
                : isOffline
                  ? t(`Offline · ${pendingSyncCount} antre`, `Offline · ${pendingSyncCount} waiting`)
                  : t('Online · Terhubung', 'Online · Connected')}
            </span>
          </span>
          <span className="text-[10px] opacity-75 shrink-0">
            {simOffline ? t('Uji', 'Test') : 'Auto'}
          </span>
        </button>

        {/* Instant 4-Role Switcher (ONLY in Demo Mode Tanpa Masuk) */}
        {profile.isDemoMode && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8290AC] px-0.5">
              {t('Ganti Peran Demo', 'Switch Demo Role')}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {ROLE_ORDER.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => void handleSwitchDemoRole(r)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold cursor-pointer transition-colors truncate ${
                    profile.role === r
                      ? 'btn-coral'
                      : 'bg-white/[0.06] border border-white/10 text-[#BAC4D8] hover:text-white hover:bg-white/[0.12]'
                  }`}
                >
                  {roleText(r).shortLabel}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover border border-white/20 shrink-0"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-xs font-bold text-white border border-white/15 shrink-0">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{profile.displayName}</p>
            <p className="truncate text-[11px] text-[var(--ink-muted)]">
              {profile ? roleText(profile.role).shortLabel : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title={t('Keluar', 'Sign out')}
            aria-label={t('Keluar', 'Sign out')}
            className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-white/10 hover:text-[#FB7185] cursor-pointer shrink-0 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex">
      <AtmosphericBackdrop />

      {/* Desktop Floating Detached Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-[calc(100vh-2rem)] sticky top-4 ml-4 my-4 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="absolute inset-0 bg-[#05060A]/78 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={SPRING_SNAPPY}
              className="relative z-10 h-[calc(100%-1.5rem)] w-72 max-w-[85vw] m-3"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label={t('Tutup menu', 'Close menu')}
                className="absolute top-3.5 right-3.5 z-20 rounded-xl p-1.5 text-[var(--ink-secondary)] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Floating Pill Topbar */}
        <header className="sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between rounded-full floating-pill px-3.5 py-2 lg:hidden no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={t('Buka menu', 'Open menu')}
              className="btn-glass rounded-full p-2 text-white cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate font-display text-sm font-bold text-white">
              {pageLabel(activePage)}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleSimulatedOffline}
              className={`rounded-full border px-2 py-1 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                isOffline
                  ? 'border-[#FBBF24]/35 bg-[#FBBF24]/15 text-[#FDE68A]'
                  : 'border-[#34D399]/30 bg-[#34D399]/12 text-[#6EE7B7]'
              }`}
            >
              {isOffline ? <CloudOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
              {isOffline ? `Off (${pendingSyncCount})` : 'On'}
            </button>
            <span className="rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-[#BAC4D8] whitespace-nowrap shrink-0">
              {profile ? roleText(profile.role).shortLabel : ''}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-7 lg:py-8 overflow-x-clip">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{
                opacity: 0.2,
                y: 14,
                x: slideDir * 16,
                clipPath: 'inset(6% 0% 0% 0%)',
              }}
              animate={{
                opacity: 1,
                y: 0,
                x: 0,
                clipPath: 'inset(0% 0% 0% 0%)',
              }}
              exit={{
                opacity: 0,
                y: -10,
                x: slideDir * -12,
                clipPath: 'inset(0% 0% 8% 0%)',
              }}
              transition={{ duration: 0.42, ease: MASK_EASE }}
              className="will-change-[clip-path,transform,opacity]"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Receipt Modal */}
      <ReceiptModal
        tx={receiptTx}
        businessName={businessName}
        onClose={() => setReceiptTx(null)}
      />

      {/* Local Role-Aware Simulated Assistant */}
      <RoleAssistantWidget
        role={profile.role}
        businessName={businessName}
        data={data}
        cart={cart}
        isOffline={isOffline}
        pendingSyncCount={pendingSyncCount}
        resetSignal={chatResetTick}
      />

      {/* Spring Toasts */}
      <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={SPRING_SNAPPY}
              className={`pointer-events-auto rounded-2xl border px-4 py-3 text-sm font-medium surface ${
                t.tone === 'success'
                  ? 'border-[#34D399]/45 text-[#34D399]'
                  : t.tone === 'error'
                    ? 'border-[#FB7185]/45 text-[#FB7185]'
                    : 'border-white/22 text-white'
              }`}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <MotionConfig reducedMotion="user">
          <LarisApp />
        </MotionConfig>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
