import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { readCache, scheduleCacheWrite, removeCache } from '../utils/storage';
import { auth } from '../lib/firebase';
import { getFavoriteIds, mergeFavoriteIds, setFavoriteIds } from '../utils/favorites';
import {
  fetchPublicCollection,
  fetchAdminCommunityCollection,
  syncPublicDoc,
  updatePublicDoc,
  deletePublicDoc,
  syncUserOrderOrBooking,
  updateOrderOrBookingStatus,
  fetchUserOrdersAndBookings,
  fetchPublicStoreProducts,
  syncStoreProductDoc,
  deleteStoreProductDoc,
  loadPrivateHubState,
  savePrivateHubState
} from '../lib/communityCloudSync';

// ── Ask the Village (اسأل القرية) ────────────────────────────────────
export interface VillageAnswer {
  id: string;
  authorName: string;
  authorId?: string;
  body: string;
  upvotes: number;
  createdAt: string;
  isOfficial?: boolean;
}

export interface VillageQuestion {
  id: string;
  title: string;
  details: string;
  topic: 'services' | 'health' | 'education' | 'transport' | 'general';
  authorName: string;
  authorId?: string;
  answers: VillageAnswer[];
  status: 'open' | 'resolved' | 'hidden';
  createdAt: string;
}

// ── Marketplace (السوق - بيع واستبدال) ───────────────────────────────
export interface MarketplaceItem {
  id: string;
  title: string;
  description: string;
  mode: 'sell' | 'swap' | 'both';
  category: 'electronics' | 'home' | 'phones' | 'accessories' | 'vehicles' | 'other';
  condition: 'new' | 'like_new' | 'good' | 'fair';
  price?: number;
  swapFor?: string;
  location: string;
  sellerName: string;
  sellerPhone: string;
  sellerId?: string;
  imageUrl?: string;
  status: 'active' | 'sold' | 'hidden';
  createdAt: string;
}

// ── Real Estate (العقارات - بيع وإيجار) ──────────────────────────────
export interface RealEstateListing {
  id: string;
  title: string;
  transactionType: 'sale' | 'rent';
  propertyType: 'apartment' | 'house' | 'shop' | 'land' | 'office';
  price: number;
  areaSqm: number;
  rooms?: number;
  floor?: string;
  location: string;
  description: string;
  ownerName: string;
  ownerPhone: string;
  ownerId?: string;
  imageUrl?: string;
  status: 'active' | 'closed' | 'hidden';
  createdAt: string;
}

// ── Jobs (الوظائف - فرص عمل وباحثون) ─────────────────────────────────
export interface JobPost {
  id: string;
  postType: 'hiring' | 'seeking';
  title: string;
  companyOrPerson: string;
  workType: 'full_time' | 'part_time' | 'freelance' | 'daily';
  location: string;
  salaryText?: string;
  requirements: string;
  contactPhone: string;
  posterId?: string;
  status: 'active' | 'closed' | 'hidden';
  createdAt: string;
}

// ── Multi-Store Cart, Orders & Cashback ──────────────────────────────
export interface StoreProduct {
  id: string;
  listingId: string;
  listingName: string;
  name: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
  barcode?: string;
  category?: string;
  imageUrl?: string;
  cashbackPercent?: number;
}

export interface CartItem {
  productId: string;
  listingId: string;
  listingName: string;
  name: string;
  price: number;
  quantity: number;
  cashbackPercent?: number;
}

export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'on_the_way' | 'completed' | 'cancelled';

export interface PlatformOrder {
  id: string;
  listingId: string;
  listingName: string;
  providerOwnerId?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  address: string;
  fulfillmentType?: 'delivery' | 'pickup';
  orderCategory?: 'food' | 'shop' | 'pharmacy' | 'service';
  notes?: string;
  items: { productId: string; name: string; price: number; quantity: number }[];
  subtotal: number;
  deliveryFee: number;
  cashbackUsed: number;
  cashbackEarned: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CashbackBalance {
  listingId: string;
  listingName: string;
  ratePercent: number;
  earned: number;
  used: number;
  available: number;
  history: { id: string; orderId: string; amount: number; type: 'earn' | 'redeem'; date: string }[];
}

// ── Personal Budget Wallet (أداة تنظيم المصروفات الشخصية فقط) ────────
export interface WalletEntry {
  id: string;
  type: 'income' | 'expense';
  category: string;
  title: string;
  amount: number;
  date: string;
}

// ── Doctors & Services Bookings & Prescriptions ──────────────────────
export type BookingStatus = 'waiting' | 'confirmed' | 'in_consultation' | 'completed' | 'cancelled';

export interface DoctorBooking {
  id: string;
  doctorListingId: string;
  doctorName: string;
  doctorOwnerId?: string;
  patientId?: string;
  bookingCategory?: 'doctor' | 'lab' | 'teacher' | 'lawyer' | 'craftsman' | 'service';
  visitType?: string;
  serviceDetails?: string;
  address?: string;
  patientName: string;
  patientPhone: string;
  date: string;
  timeSlot: string;
  queueNumber: number;
  notes?: string;
  status: BookingStatus;
  createdAt: string;
}

export interface PrescriptionRecord {
  id: string;
  bookingId?: string;
  doctorListingId: string;
  doctorName: string;
  patientName: string;
  pharmacyListingId: string;
  pharmacyName: string;
  medications: string;
  dosageNotes?: string;
  status: 'sent' | 'ready' | 'dispensed';
  createdAt: string;
}

// ── Pharmacy Private Inventory ───────────────────────────────────────
export interface PharmacyMedicine {
  id: string;
  pharmacyListingId: string;
  pharmacyName: string;
  medicineName: string;
  price: number;
  quantity: number; // Strictly private to pharmacy dashboard; public search sees ONLY isAvailable
  expiryDate?: string;
  isAvailable: boolean;
}

// ── Transport & Delivery Requests ────────────────────────────────────
export type TransportStatus = 'requested' | 'accepted' | 'picked_up' | 'arrived' | 'cancelled';

export interface TransportRequest {
  id: string;
  serviceType: 'ride' | 'delivery';
  driverListingId?: string;
  driverName?: string;
  requesterName: string;
  requesterPhone: string;
  pickup: string;
  destination: string;
  preferredTime: string;
  notes?: string;
  status: TransportStatus;
  createdAt: string;
}

// ── Notifications & User Preferences ─────────────────────────────────
export interface UserNotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'orders' | 'bookings' | 'messages' | 'news' | 'emergency';
  isRead: boolean;
  createdAt: string;
}

export interface UserPreferences {
  fontSize: 'normal' | 'large' | 'xlarge';
  reducedMotion: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  notifCategories: {
    orders: boolean;
    bookings: boolean;
    messages: boolean;
    news: boolean;
    emergency: boolean;
  };
  homeWidgetsOrder: string[];
  hiddenHomeWidgets: string[];
}

export const DEFAULT_HOME_WIDGETS = [
  'today_in_shaha',
  'categories',
  'quick_cards',
  'hospital_schedule',
  'open_now',
  'featured_listings',
  'village_news',
  'ask_village',
  'community_pages',
  'ads_and_offers'
];

export const HOME_WIDGET_LABELS: Record<string, string> = {
  today_in_shaha: 'كارت النهارده في شها ومواقيت الصلاة',
  categories: 'أقسام خدمات شها (صفّان ذكيّان)',
  hospital_schedule: 'المستشفى المستلم اليوم (الطوارئ)',
  open_now: 'مين فتح دلوقتي',
  featured_listings: 'أبرز الأرقام والخدمات الموثقة',
  village_news: 'آخر أخبار وتنويهات شها',
  ask_village: 'اسأل القرية (نقاشات الأهالي)',
  ads_and_offers: 'العروض والإعلانات المحلية',
  community_pages: 'صفحات شها المجتمعية',
  quick_cards: 'بنك الدم والطوارئ وإضافة خدمة'
};

const DEFAULT_PREFS: UserPreferences = {
  fontSize: 'normal',
  reducedMotion: false,
  quietHoursEnabled: false,
  quietHoursStart: '23:00',
  quietHoursEnd: '07:00',
  notifCategories: {
    orders: true,
    bookings: true,
    messages: true,
    news: true,
    emergency: true
  },
  homeWidgetsOrder: DEFAULT_HOME_WIDGETS,
  hiddenHomeWidgets: []
};

interface CommunityHubContextType {
  // Ask the Village
  questions: VillageQuestion[];
  addQuestion: (q: Omit<VillageQuestion, 'id' | 'answers' | 'status' | 'createdAt'>) => void;
  addAnswer: (questionId: string, answer: Omit<VillageAnswer, 'id' | 'upvotes' | 'createdAt'>) => void;
  upvoteAnswer: (questionId: string, answerId: string) => void;
  updateQuestionStatus: (id: string, status: VillageQuestion['status']) => void;
  toggleOfficialAnswer: (questionId: string, answerId: string) => void;
  deleteQuestion: (id: string) => void;

  // Marketplace
  marketplaceItems: MarketplaceItem[];
  addMarketplaceItem: (item: Omit<MarketplaceItem, 'id' | 'status' | 'createdAt'>) => void;
  markMarketplaceSold: (id: string) => void;
  updateMarketplaceStatus: (id: string, status: MarketplaceItem['status']) => void;
  deleteMarketplaceItem: (id: string) => void;

  // Real Estate
  realEstateListings: RealEstateListing[];
  addRealEstateListing: (item: Omit<RealEstateListing, 'id' | 'status' | 'createdAt'>) => void;
  updateRealEstateStatus: (id: string, status: RealEstateListing['status']) => void;
  deleteRealEstateListing: (id: string) => void;

  // Jobs
  jobPosts: JobPost[];
  addJobPost: (job: Omit<JobPost, 'id' | 'status' | 'createdAt'>) => void;
  updateJobStatus: (id: string, status: JobPost['status']) => void;
  deleteJobPost: (id: string) => void;

  // Admin full-hydration helper (includes sold/closed/hidden items)
  refreshAdminCommunityData: () => Promise<void>;

  // Store Products, Cart, Orders, Cashback
  storeProducts: StoreProduct[];
  saveStoreProduct: (prod: Omit<StoreProduct, 'id'> & { id?: string }) => void;
  deleteStoreProduct: (id: string) => void;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  orders: PlatformOrder[];
  checkoutCart: (customer: {
    name: string;
    phone: string;
    address: string;
    notes?: string;
    redeemCashback?: boolean;
    fulfillmentType?: 'delivery' | 'pickup';
    providerOwnerMap?: Record<string, string>;
  }) => PlatformOrder[];
  createDirectOrder: (input: {
    listingId: string;
    listingName: string;
    providerOwnerId?: string;
    orderCategory?: PlatformOrder['orderCategory'];
    fulfillmentType?: 'delivery' | 'pickup';
    customerName: string;
    customerPhone: string;
    address: string;
    notes?: string;
    items: { productId: string; name: string; price: number; quantity: number; cashbackPercent?: number }[];
  }) => PlatformOrder | null;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  reorderOrder: (orderId: string) => void;
  refreshOrdersAndBookings: () => Promise<void>;
  cashbackBalances: CashbackBalance[];

  // Personal Budget Wallet
  walletEntries: WalletEntry[];
  monthlyBudget: number;
  setMonthlyBudget: (val: number) => void;
  addWalletEntry: (entry: Omit<WalletEntry, 'id'>) => void;
  deleteWalletEntry: (id: string) => void;

  // Doctors & Services Bookings + Pharmacies
  doctorBookings: DoctorBooking[];
  createDoctorBooking: (booking: Omit<DoctorBooking, 'id' | 'queueNumber' | 'status' | 'createdAt'>) => DoctorBooking;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  prescriptions: PrescriptionRecord[];
  sendPrescription: (rx: Omit<PrescriptionRecord, 'id' | 'status' | 'createdAt'>) => void;
  updatePrescriptionStatus: (id: string, status: PrescriptionRecord['status']) => void;
  pharmacyMedicines: PharmacyMedicine[];
  savePharmacyMedicine: (med: Omit<PharmacyMedicine, 'id'> & { id?: string }) => void;
  deletePharmacyMedicine: (id: string) => void;

  // Transport & Delivery
  transportRequests: TransportRequest[];
  createTransportRequest: (req: Omit<TransportRequest, 'id' | 'status' | 'createdAt'>) => TransportRequest;
  updateTransportStatus: (id: string, status: TransportStatus) => void;

  // Notifications & Preferences
  notifications: UserNotificationItem[];
  pushNotification: (n: Omit<UserNotificationItem, 'id' | 'isRead' | 'createdAt'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetHomeWidgets: () => void;
  clearAllUserLocalData: () => void;
}

const CommunityHubContext = createContext<CommunityHubContextType | null>(null);

export const CommunityHubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [questions, setQuestions] = useState<VillageQuestion[]>(() => readCache('shaha_ask_village_v1', []));
  const [marketplaceItems, setMarketplaceItems] = useState<MarketplaceItem[]>(() => readCache('shaha_marketplace_v1', []));
  const [realEstateListings, setRealEstateListings] = useState<RealEstateListing[]>(() => readCache('shaha_realestate_v1', []));
  const [jobPosts, setJobPosts] = useState<JobPost[]>(() => readCache('shaha_jobs_v1', []));
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>(() => readCache('shaha_store_products_v1', []));
  const [cart, setCart] = useState<CartItem[]>(() => readCache('shaha_cart_v1', []));
  const [orders, setOrders] = useState<PlatformOrder[]>(() => readCache('shaha_orders_v1', []));
  const [cashbackBalances, setCashbackBalances] = useState<CashbackBalance[]>(() => readCache('shaha_cashback_v1', []));
  const [walletEntries, setWalletEntries] = useState<WalletEntry[]>(() => readCache('shaha_wallet_v1', []));
  const [monthlyBudget, setMonthlyBudgetState] = useState<number>(() => readCache('shaha_wallet_budget_v1', 5000));
  const [doctorBookings, setDoctorBookings] = useState<DoctorBooking[]>(() => readCache('shaha_bookings_v1', []));
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>(() => readCache('shaha_prescriptions_v1', []));
  const [pharmacyMedicines, setPharmacyMedicines] = useState<PharmacyMedicine[]>(() => readCache('shaha_pharmacy_meds_v1', []));
  const [transportRequests, setTransportRequests] = useState<TransportRequest[]>(() => readCache('shaha_transport_v1', []));
  const [notifications, setNotifications] = useState<UserNotificationItem[]>(() => readCache('shaha_notifications_v1', []));
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...readCache<Partial<UserPreferences>>('shaha_user_prefs_v1', {})
  }));

  // Hydrate public community collections, live store menus, & private user orders/bookings from Firestore
  useEffect(() => {
    let cancelled = false;
    const mergeById = <T extends { id: string }>(local: T[], remote: T[] | null): T[] => {
      if (!remote || remote.length === 0) return local;
      const map = new Map<string, T>();
      remote.forEach(item => map.set(item.id, item));
      local.forEach(item => {
        if (!map.has(item.id)) map.set(item.id, item);
      });
      return Array.from(map.values());
    };

    const hydrateOrdersAndBookings = async () => {
      const { orders: remoteOrders, bookings: remoteBookings } = await fetchUserOrdersAndBookings<
        PlatformOrder,
        DoctorBooking
      >();
      if (cancelled) return;
      if (remoteOrders && remoteOrders.length > 0) {
        setOrders(prev => {
          const merged = mergeById(prev, remoteOrders).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
          scheduleCacheWrite('shaha_orders_v1', merged);
          return merged;
        });
      }
      if (remoteBookings && remoteBookings.length > 0) {
        setDoctorBookings(prev => {
          const merged = mergeById(prev, remoteBookings).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
          scheduleCacheWrite('shaha_bookings_v1', merged);
          return merged;
        });
      }
    };

    const hydrateFromCloud = async () => {
      const [remoteQ, remoteMkt, remoteRe, remoteJobs, remoteProducts, privateState] = await Promise.all([
        fetchPublicCollection<VillageQuestion>('village_questions'),
        fetchPublicCollection<MarketplaceItem>('marketplace_items'),
        fetchPublicCollection<RealEstateListing>('real_estate_listings'),
        fetchPublicCollection<JobPost>('job_posts'),
        fetchPublicStoreProducts<StoreProduct>(),
        loadPrivateHubState()
      ]);
      if (cancelled) return;

      if (remoteQ) setQuestions(prev => mergeById(prev, remoteQ));
      if (remoteMkt) setMarketplaceItems(prev => mergeById(prev, remoteMkt));
      if (remoteRe) setRealEstateListings(prev => mergeById(prev, remoteRe));
      if (remoteJobs) setJobPosts(prev => mergeById(prev, remoteJobs));
      if (remoteProducts) {
        setStoreProducts(prev => {
          const merged = mergeById(prev, remoteProducts);
          scheduleCacheWrite('shaha_store_products_v1', merged);
          return merged;
        });
      }

      if (privateState) {
        if (Array.isArray(privateState.walletEntries) && privateState.walletEntries.length > 0) {
          setWalletEntries(prev => (prev.length === 0 ? (privateState.walletEntries as WalletEntry[]) : prev));
        }
        if (typeof privateState.monthlyBudget === 'number' && privateState.monthlyBudget > 0) {
          setMonthlyBudgetState(privateState.monthlyBudget);
        }
        if (Array.isArray(privateState.cashbackBalances) && privateState.cashbackBalances.length > 0) {
          setCashbackBalances(prev => (prev.length === 0 ? (privateState.cashbackBalances as CashbackBalance[]) : prev));
        }
        if (Array.isArray(privateState.favoriteIds) && privateState.favoriteIds.length > 0) {
          const localFavs = getFavoriteIds();
          const mergedFavs = mergeFavoriteIds(localFavs, privateState.favoriteIds);
          if (mergedFavs.length !== localFavs.length || mergedFavs.some((id, i) => id !== localFavs[i])) {
            setFavoriteIds(mergedFavs, { emitEvent: true, source: 'cloud' });
          }
          if (mergedFavs.length > privateState.favoriteIds.length) {
            void savePrivateHubState({ favoriteIds: mergedFavs });
          }
        }
      }

      await hydrateOrdersAndBookings();
    };

    hydrateFromCloud().catch(() => {});

    // Re-sync private hub favorites + orders + bookings when user signs in mid-session
    const unsubAuth = auth
      ? onAuthStateChanged(auth, user => {
          if (!user || cancelled) return;
          void hydrateOrdersAndBookings();
          loadPrivateHubState()
            .then(remoteState => {
              if (cancelled) return;
              const localFavs = getFavoriteIds();
              const remoteFavs = Array.isArray(remoteState?.favoriteIds) ? remoteState.favoriteIds : [];
              const merged = mergeFavoriteIds(localFavs, remoteFavs);
              if (merged.length !== localFavs.length || merged.some((id, i) => id !== localFavs[i])) {
                setFavoriteIds(merged, { emitEvent: true, source: 'cloud' });
              }
              if (merged.length > 0 && merged.length !== remoteFavs.length) {
                void savePrivateHubState({ favoriteIds: merged });
              }
            })
            .catch(() => {});
        })
      : undefined;

    // Push user-initiated favorite toggles to cloud PrivateHubState
    const onFavoritesUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<{ source?: string; favorites?: string[] }>).detail;
      if (detail?.source === 'cloud') return;
      if (!auth?.currentUser?.uid) return;
      const latest = Array.isArray(detail?.favorites) ? detail.favorites : getFavoriteIds();
      void savePrivateHubState({ favoriteIds: latest });
    };
    window.addEventListener('shaha_favorites_updated', onFavoritesUpdated);

    return () => {
      cancelled = true;
      unsubAuth?.();
      window.removeEventListener('shaha_favorites_updated', onFavoritesUpdated);
    };
  }, []);

  // Apply font scale & reduced motion to root element
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.fontSize === 'large') root.style.fontSize = '17px';
    else if (preferences.fontSize === 'xlarge') root.style.fontSize = '19px';
    else root.style.fontSize = '';

    root.classList.toggle('reduce-motion', Boolean(preferences.reducedMotion));
  }, [preferences.fontSize, preferences.reducedMotion]);

  const pushNotification = useCallback((n: Omit<UserNotificationItem, 'id' | 'isRead' | 'createdAt'>) => {
    if (!preferences.notifCategories[n.category]) return;
    const item: UserNotificationItem = {
      ...n,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    setNotifications(prev => {
      const next = [item, ...prev].slice(0, 60);
      scheduleCacheWrite('shaha_notifications_v1', next);
      return next;
    });
  }, [preferences.notifCategories]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev => {
      const next = prev.map(n => (n.id === id ? { ...n, isRead: true } : n));
      scheduleCacheWrite('shaha_notifications_v1', next);
      return next;
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications(prev => {
      const next = prev.map(n => ({ ...n, isRead: true }));
      scheduleCacheWrite('shaha_notifications_v1', next);
      return next;
    });
  }, []);

  // Ask the Village
  const addQuestion = useCallback((q: Omit<VillageQuestion, 'id' | 'answers' | 'status' | 'createdAt'>) => {
    const entry: VillageQuestion = {
      ...q,
      authorId: auth?.currentUser?.uid || q.authorId || undefined,
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      answers: [],
      status: 'open',
      createdAt: new Date().toISOString()
    };
    setQuestions(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_ask_village_v1', next);
      return next;
    });
    void syncPublicDoc('village_questions', entry.id, entry as unknown as Record<string, unknown>, 'authorId');
  }, []);

  const addAnswer = useCallback((questionId: string, answer: Omit<VillageAnswer, 'id' | 'upvotes' | 'createdAt'>) => {
    const ans: VillageAnswer = {
      ...answer,
      authorId: auth?.currentUser?.uid || answer.authorId || undefined,
      id: `ans_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      upvotes: 0,
      isOfficial: false,
      createdAt: new Date().toISOString()
    };
    setQuestions(prev => {
      const next = prev.map(q => (q.id === questionId ? { ...q, answers: [...q.answers, ans] } : q));
      scheduleCacheWrite('shaha_ask_village_v1', next);
      const updated = next.find(q => q.id === questionId);
      if (updated) {
        void updatePublicDoc('village_questions', questionId, { answers: updated.answers });
      }
      return next;
    });
  }, []);

  const upvoteAnswer = useCallback((questionId: string, answerId: string) => {
    setQuestions(prev => {
      const next = prev.map(q =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.map(a => (a.id === answerId ? { ...a, upvotes: a.upvotes + 1 } : a))
            }
          : q
      );
      scheduleCacheWrite('shaha_ask_village_v1', next);
      return next;
    });
  }, []);

  const updateQuestionStatus = useCallback((id: string, status: VillageQuestion['status']) => {
    setQuestions(prev => {
      const next = prev.map(q => (q.id === id ? { ...q, status } : q));
      scheduleCacheWrite('shaha_ask_village_v1', next);
      return next;
    });
    void updatePublicDoc('village_questions', id, { status });
  }, []);

  const toggleOfficialAnswer = useCallback((questionId: string, answerId: string) => {
    setQuestions(prev => {
      const next = prev.map(q =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.map(a => (a.id === answerId ? { ...a, isOfficial: !a.isOfficial } : a))
            }
          : q
      );
      scheduleCacheWrite('shaha_ask_village_v1', next);
      const updated = next.find(q => q.id === questionId);
      if (updated) {
        void updatePublicDoc('village_questions', questionId, { answers: updated.answers });
      }
      return next;
    });
  }, []);

  const deleteQuestion = useCallback((id: string) => {
    setQuestions(prev => {
      const next = prev.filter(q => q.id !== id);
      scheduleCacheWrite('shaha_ask_village_v1', next);
      return next;
    });
    void deletePublicDoc('village_questions', id);
  }, []);

  // Marketplace
  const addMarketplaceItem = useCallback((item: Omit<MarketplaceItem, 'id' | 'status' | 'createdAt'>) => {
    const entry: MarketplaceItem = {
      ...item,
      sellerId: auth?.currentUser?.uid || item.sellerId || undefined,
      id: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'active',
      createdAt: new Date().toISOString()
    };
    setMarketplaceItems(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_marketplace_v1', next);
      return next;
    });
    void syncPublicDoc('marketplace_items', entry.id, entry as unknown as Record<string, unknown>, 'sellerId');
  }, []);

  const updateMarketplaceStatus = useCallback((id: string, status: MarketplaceItem['status']) => {
    setMarketplaceItems(prev => {
      const next = prev.map(item => (item.id === id ? { ...item, status } : item));
      scheduleCacheWrite('shaha_marketplace_v1', next);
      return next;
    });
    void updatePublicDoc('marketplace_items', id, { status });
  }, []);

  const markMarketplaceSold = useCallback((id: string) => {
    updateMarketplaceStatus(id, 'sold');
  }, [updateMarketplaceStatus]);

  const deleteMarketplaceItem = useCallback((id: string) => {
    setMarketplaceItems(prev => {
      const next = prev.filter(item => item.id !== id);
      scheduleCacheWrite('shaha_marketplace_v1', next);
      return next;
    });
    void deletePublicDoc('marketplace_items', id);
  }, []);

  // Real Estate
  const addRealEstateListing = useCallback((item: Omit<RealEstateListing, 'id' | 'status' | 'createdAt'>) => {
    const entry: RealEstateListing = {
      ...item,
      ownerId: auth?.currentUser?.uid || item.ownerId || undefined,
      id: `re_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'active',
      createdAt: new Date().toISOString()
    };
    setRealEstateListings(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_realestate_v1', next);
      return next;
    });
    void syncPublicDoc('real_estate_listings', entry.id, entry as unknown as Record<string, unknown>, 'ownerId');
  }, []);

  const updateRealEstateStatus = useCallback((id: string, status: RealEstateListing['status']) => {
    setRealEstateListings(prev => {
      const next = prev.map(item => (item.id === id ? { ...item, status } : item));
      scheduleCacheWrite('shaha_realestate_v1', next);
      return next;
    });
    void updatePublicDoc('real_estate_listings', id, { status });
  }, []);

  const deleteRealEstateListing = useCallback((id: string) => {
    setRealEstateListings(prev => {
      const next = prev.filter(item => item.id !== id);
      scheduleCacheWrite('shaha_realestate_v1', next);
      return next;
    });
    void deletePublicDoc('real_estate_listings', id);
  }, []);

  // Jobs
  const addJobPost = useCallback((job: Omit<JobPost, 'id' | 'status' | 'createdAt'>) => {
    const entry: JobPost = {
      ...job,
      posterId: auth?.currentUser?.uid || job.posterId || undefined,
      id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'active',
      createdAt: new Date().toISOString()
    };
    setJobPosts(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_jobs_v1', next);
      return next;
    });
    void syncPublicDoc('job_posts', entry.id, entry as unknown as Record<string, unknown>, 'posterId');
  }, []);

  const updateJobStatus = useCallback((id: string, status: JobPost['status']) => {
    setJobPosts(prev => {
      const next = prev.map(item => (item.id === id ? { ...item, status } : item));
      scheduleCacheWrite('shaha_jobs_v1', next);
      return next;
    });
    void updatePublicDoc('job_posts', id, { status });
  }, []);

  const deleteJobPost = useCallback((id: string) => {
    setJobPosts(prev => {
      const next = prev.filter(item => item.id !== id);
      scheduleCacheWrite('shaha_jobs_v1', next);
      return next;
    });
    void deletePublicDoc('job_posts', id);
  }, []);

  const refreshAdminCommunityData = useCallback(async () => {
    const mergeById = <T extends { id: string }>(local: T[], remote: T[] | null): T[] => {
      if (!remote || remote.length === 0) return local;
      const map = new Map<string, T>();
      remote.forEach(item => map.set(item.id, item));
      local.forEach(item => {
        if (!map.has(item.id)) map.set(item.id, item);
      });
      return Array.from(map.values());
    };
    const [rQ, rM, rRe, rJ] = await Promise.all([
      fetchAdminCommunityCollection<VillageQuestion>('village_questions'),
      fetchAdminCommunityCollection<MarketplaceItem>('marketplace_items'),
      fetchAdminCommunityCollection<RealEstateListing>('real_estate_listings'),
      fetchAdminCommunityCollection<JobPost>('job_posts')
    ]);
    if (rQ) setQuestions(prev => mergeById(prev, rQ));
    if (rM) setMarketplaceItems(prev => mergeById(prev, rM));
    if (rRe) setRealEstateListings(prev => mergeById(prev, rRe));
    if (rJ) setJobPosts(prev => mergeById(prev, rJ));
  }, []);

  // Store Products (local cache + public Firestore menu sync)
  const saveStoreProduct = useCallback((prod: Omit<StoreProduct, 'id'> & { id?: string }) => {
    const id = prod.id || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const entry: StoreProduct = { ...prod, id };
    setStoreProducts(prev => {
      const exists = prev.some(p => p.id === id);
      const next = exists ? prev.map(p => (p.id === id ? entry : p)) : [entry, ...prev];
      scheduleCacheWrite('shaha_store_products_v1', next);
      return next;
    });
    void syncStoreProductDoc(id, entry as unknown as Record<string, unknown>);
  }, []);

  const deleteStoreProduct = useCallback((id: string) => {
    setStoreProducts(prev => {
      const next = prev.filter(p => p.id !== id);
      scheduleCacheWrite('shaha_store_products_v1', next);
      return next;
    });
    void deleteStoreProductDoc(id);
  }, []);

  // Cart
  const addToCart = useCallback((item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setCart(prev => {
      const existing = prev.find(c => c.productId === item.productId);
      const next = existing
        ? prev.map(c => (c.productId === item.productId ? { ...c, quantity: c.quantity + qty } : c))
        : [...prev, { ...item, quantity: qty }];
      scheduleCacheWrite('shaha_cart_v1', next);
      return next;
    });
  }, []);

  const updateCartQty = useCallback((productId: string, qty: number) => {
    setCart(prev => {
      const next = qty <= 0 ? prev.filter(c => c.productId !== productId) : prev.map(c => (c.productId === productId ? { ...c, quantity: qty } : c));
      scheduleCacheWrite('shaha_cart_v1', next);
      return next;
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart(prev => {
      const next = prev.filter(c => c.productId !== productId);
      scheduleCacheWrite('shaha_cart_v1', next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    scheduleCacheWrite('shaha_cart_v1', []);
  }, []);

  // Multi-store Checkout (groups items by store/listing, calculates exact cashback math, attaches providerOwnerId)
  const checkoutCart = useCallback(
    (customer: {
      name: string;
      phone: string;
      address: string;
      notes?: string;
      redeemCashback?: boolean;
      fulfillmentType?: 'delivery' | 'pickup';
      providerOwnerMap?: Record<string, string>;
    }): PlatformOrder[] => {
      const grouped = new Map<string, CartItem[]>();
      for (const item of cart) {
        const list = grouped.get(item.listingId) || [];
        list.push(item);
        grouped.set(item.listingId, list);
      }

      const now = new Date().toISOString();
      const uid = auth?.currentUser?.uid;
      const createdOrders: PlatformOrder[] = [];
      const updatedCashback = [...cashbackBalances];

      grouped.forEach((rawItems, listingId) => {
        const items = rawItems.slice(0, 15);
        const listingName = items[0].listingName;
        const subtotal = Math.round(items.reduce((sum, it) => sum + it.price * it.quantity, 0) * 100) / 100;
        const deliveryFee = 0; // Determined directly between customer and provider; zero platform commission

        // Redeem cashback ONLY from the same provider (capped at 25% per order, verified directly by merchant)
        let cashbackUsed = 0;
        const cbIdx = updatedCashback.findIndex(c => c.listingId === listingId);
        if (customer.redeemCashback && cbIdx >= 0 && updatedCashback[cbIdx].available > 0) {
          const maxRedeem = Math.round(subtotal * 0.25 * 100) / 100;
          cashbackUsed = Math.round(Math.min(updatedCashback[cbIdx].available, maxRedeem) * 100) / 100;
        }

        // Exact mathematical cashback: e.g. 100 EGP * 5% = 5 EGP, 700 EGP * 5% = 35 EGP (capped at 25% policy max)
        const rawEarned =
          Math.round(
            items.reduce((sum, it) => sum + (it.price * it.quantity * Math.min(25, it.cashbackPercent || 0)) / 100, 0) *
              100
          ) / 100;
        const cashbackEarned = Math.min(rawEarned, Math.round(subtotal * 0.25 * 100) / 100);

        const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const providerOwnerId = customer.providerOwnerMap?.[listingId] || undefined;
        const order: PlatformOrder = {
          id: orderId,
          listingId,
          listingName,
          providerOwnerId,
          customerId: uid,
          customerName: customer.name,
          customerPhone: customer.phone,
          address: customer.address,
          fulfillmentType: customer.fulfillmentType || 'delivery',
          notes: customer.notes,
          items: items.map(it => ({
            productId: it.productId,
            name: it.name,
            price: it.price,
            quantity: it.quantity
          })),
          subtotal,
          deliveryFee,
          cashbackUsed,
          cashbackEarned,
          total: Math.max(0, Math.round((subtotal - cashbackUsed + deliveryFee) * 100) / 100),
          status: 'new',
          createdAt: now,
          updatedAt: now
        };
        createdOrders.push(order);

        // Update cashback ledger for this specific provider only
        if (cashbackUsed > 0 || cashbackEarned > 0) {
          const ratePercent = items.find(i => (i.cashbackPercent || 0) > 0)?.cashbackPercent || 0;
          if (cbIdx >= 0) {
            const cur = { ...updatedCashback[cbIdx], history: [...updatedCashback[cbIdx].history] };
            if (cashbackUsed > 0) {
              cur.used = Math.round((cur.used + cashbackUsed) * 100) / 100;
              cur.available = Math.max(0, Math.round((cur.available - cashbackUsed) * 100) / 100);
              cur.history.unshift({ id: `cb_${Date.now()}_u`, orderId, amount: cashbackUsed, type: 'redeem', date: now });
            }
            if (cashbackEarned > 0) {
              cur.earned = Math.round((cur.earned + cashbackEarned) * 100) / 100;
              cur.available = Math.round((cur.available + cashbackEarned) * 100) / 100;
              cur.history.unshift({ id: `cb_${Date.now()}_e`, orderId, amount: cashbackEarned, type: 'earn', date: now });
            }
            updatedCashback[cbIdx] = cur;
          } else if (cashbackEarned > 0) {
            updatedCashback.push({
              listingId,
              listingName,
              ratePercent,
              earned: cashbackEarned,
              used: 0,
              available: cashbackEarned,
              history: [{ id: `cb_${Date.now()}_e`, orderId, amount: cashbackEarned, type: 'earn', date: now }]
            });
          }
        }
      });

      if (createdOrders.length > 0) {
        setOrders(prev => {
          const next = [...createdOrders, ...prev];
          scheduleCacheWrite('shaha_orders_v1', next);
          return next;
        });
        setCashbackBalances(updatedCashback);
        scheduleCacheWrite('shaha_cashback_v1', updatedCashback);
        createdOrders.forEach(ord => {
          void syncUserOrderOrBooking('platform_orders', ord.id, ord as unknown as Record<string, unknown>, 'customerId');
        });
        void savePrivateHubState({ cashbackBalances: updatedCashback });
        clearCart();
        pushNotification({
          title: 'تم إرسال طلبك بنجاح',
          body: `تم تسجيل ${createdOrders.length} طلب بنجاح ويمكنك متابعة حالته من صفحة الطلبات.`,
          category: 'orders'
        });
      }

      return createdOrders;
    },
    [cart, cashbackBalances, clearCart, pushNotification]
  );

  // Direct Single-Store / Restaurant / Pharmacy In-App Order
  const createDirectOrder = useCallback(
    (input: {
      listingId: string;
      listingName: string;
      providerOwnerId?: string;
      orderCategory?: PlatformOrder['orderCategory'];
      fulfillmentType?: 'delivery' | 'pickup';
      customerName: string;
      customerPhone: string;
      address: string;
      notes?: string;
      items: { productId: string; name: string; price: number; quantity: number; cashbackPercent?: number }[];
    }): PlatformOrder | null => {
      const validItems = input.items.filter(it => it.name.trim() && it.quantity > 0).slice(0, 15);
      if (validItems.length === 0) return null;

      const now = new Date().toISOString();
      const uid = auth?.currentUser?.uid;
      const subtotal = Math.round(validItems.reduce((sum, it) => sum + Math.max(0, it.price) * it.quantity, 0) * 100) / 100;
      const rawEarned =
        Math.round(
          validItems.reduce(
            (sum, it) => sum + (Math.max(0, it.price) * it.quantity * Math.min(25, it.cashbackPercent || 0)) / 100,
            0
          ) * 100
        ) / 100;
      const cashbackEarned = Math.min(rawEarned, Math.round(subtotal * 0.25 * 100) / 100);

      const order: PlatformOrder = {
        id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        listingId: input.listingId,
        listingName: input.listingName,
        providerOwnerId: input.providerOwnerId || undefined,
        customerId: uid,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        address: input.address.trim(),
        fulfillmentType: input.fulfillmentType || 'delivery',
        orderCategory: input.orderCategory,
        notes: input.notes?.trim() || undefined,
        items: validItems.map(it => ({
          productId: it.productId,
          name: it.name.trim(),
          price: Math.max(0, Number(it.price) || 0),
          quantity: Math.max(1, Math.round(it.quantity))
        })),
        subtotal,
        deliveryFee: 0,
        cashbackUsed: 0,
        cashbackEarned,
        total: subtotal,
        status: 'new',
        createdAt: now,
        updatedAt: now
      };

      setOrders(prev => {
        const next = [order, ...prev];
        scheduleCacheWrite('shaha_orders_v1', next);
        return next;
      });
      void syncUserOrderOrBooking('platform_orders', order.id, order as unknown as Record<string, unknown>, 'customerId');
      pushNotification({
        title: `تم إرسال طلبك إلى ${order.listingName}`,
        body: `عدد الأصناف: ${order.items.reduce((s, i) => s + i.quantity, 0)}${order.total > 0 ? ` · الإجمالي: ${order.total.toLocaleString()} ج.م` : ''}`,
        category: 'orders'
      });
      return order;
    },
    [pushNotification]
  );

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setOrders(prev => {
      const next = prev.map(o => (o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o));
      scheduleCacheWrite('shaha_orders_v1', next);
      return next;
    });
    void updateOrderOrBookingStatus('platform_orders', orderId, status);
  }, []);

  const refreshOrdersAndBookings = useCallback(async () => {
    const mergeById = <T extends { id: string; createdAt?: string }>(local: T[], remote: T[] | null): T[] => {
      if (!remote || remote.length === 0) return local;
      const map = new Map<string, T>();
      remote.forEach(item => map.set(item.id, item));
      local.forEach(item => {
        if (!map.has(item.id)) map.set(item.id, item);
      });
      return Array.from(map.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    };

    const [{ orders: remoteOrders, bookings: remoteBookings }, remoteProducts] = await Promise.all([
      fetchUserOrdersAndBookings<PlatformOrder, DoctorBooking>(),
      fetchPublicStoreProducts<StoreProduct>()
    ]);
    if (remoteOrders) {
      setOrders(prev => {
        const merged = mergeById(prev, remoteOrders);
        scheduleCacheWrite('shaha_orders_v1', merged);
        return merged;
      });
    }
    if (remoteBookings) {
      setDoctorBookings(prev => {
        const merged = mergeById(prev, remoteBookings);
        scheduleCacheWrite('shaha_bookings_v1', merged);
        return merged;
      });
    }
    if (remoteProducts) {
      setStoreProducts(prev => {
        const merged = mergeById(prev, remoteProducts);
        scheduleCacheWrite('shaha_store_products_v1', merged);
        return merged;
      });
    }
  }, []);

  const reorderOrder = useCallback((orderId: string) => {
    const found = orders.find(o => o.id === orderId);
    if (!found) return;
    found.items.forEach(item => {
      addToCart(
        {
          productId: item.productId,
          listingId: found.listingId,
          listingName: found.listingName,
          name: item.name,
          price: item.price
        },
        item.quantity
      );
    });
  }, [orders, addToCart]);

  // Personal Wallet
  const setMonthlyBudget = useCallback((val: number) => {
    setMonthlyBudgetState(val);
    scheduleCacheWrite('shaha_wallet_budget_v1', val);
    void savePrivateHubState({ monthlyBudget: val });
  }, []);

  const addWalletEntry = useCallback((entry: Omit<WalletEntry, 'id'>) => {
    const item: WalletEntry = { ...entry, id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` };
    setWalletEntries(prev => {
      const next = [item, ...prev];
      scheduleCacheWrite('shaha_wallet_v1', next);
      void savePrivateHubState({ walletEntries: next });
      return next;
    });
  }, []);

  const deleteWalletEntry = useCallback((id: string) => {
    setWalletEntries(prev => {
      const next = prev.filter(e => e.id !== id);
      scheduleCacheWrite('shaha_wallet_v1', next);
      void savePrivateHubState({ walletEntries: next });
      return next;
    });
  }, []);

  // Doctor & Service Bookings (with Firestore cloud sync + providerOwnerId linking)
  const createDoctorBooking = useCallback(
    (booking: Omit<DoctorBooking, 'id' | 'queueNumber' | 'status' | 'createdAt'>): DoctorBooking => {
      const sameDayCount = doctorBookings.filter(
        b => b.doctorListingId === booking.doctorListingId && b.date === booking.date && b.status !== 'cancelled'
      ).length;
      const uid = auth?.currentUser?.uid;
      const entry: DoctorBooking = {
        ...booking,
        id: `bk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        patientId: uid,
        queueNumber: sameDayCount + 1,
        status: 'waiting',
        createdAt: new Date().toISOString()
      };
      setDoctorBookings(prev => {
        const next = [entry, ...prev];
        scheduleCacheWrite('shaha_bookings_v1', next);
        return next;
      });
      void syncUserOrderOrBooking('doctor_bookings', entry.id, entry as unknown as Record<string, unknown>, 'patientId');
      pushNotification({
        title: `تأكيد حجزك لدى ${booking.doctorName}`,
        body: `رقم الدور: #${entry.queueNumber} — بتاريخ ${booking.date} (${booking.timeSlot})`,
        category: 'bookings'
      });
      return entry;
    },
    [doctorBookings, pushNotification]
  );

  const updateBookingStatus = useCallback((bookingId: string, status: BookingStatus) => {
    setDoctorBookings(prev => {
      const next = prev.map(b => (b.id === bookingId ? { ...b, status } : b));
      scheduleCacheWrite('shaha_bookings_v1', next);
      return next;
    });
    void updateOrderOrBookingStatus('doctor_bookings', bookingId, status);
  }, []);

  const sendPrescription = useCallback((rx: Omit<PrescriptionRecord, 'id' | 'status' | 'createdAt'>) => {
    const entry: PrescriptionRecord = {
      ...rx,
      id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'sent',
      createdAt: new Date().toISOString()
    };
    setPrescriptions(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_prescriptions_v1', next);
      return next;
    });
  }, []);

  const updatePrescriptionStatus = useCallback((id: string, status: PrescriptionRecord['status']) => {
    setPrescriptions(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, status } : p));
      scheduleCacheWrite('shaha_prescriptions_v1', next);
      return next;
    });
  }, []);

  // Pharmacy Private Inventory
  const savePharmacyMedicine = useCallback((med: Omit<PharmacyMedicine, 'id'> & { id?: string }) => {
    setPharmacyMedicines(prev => {
      const id = med.id || `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: PharmacyMedicine = { ...med, id, isAvailable: med.quantity > 0 && med.isAvailable };
      const exists = prev.some(m => m.id === id);
      const next = exists ? prev.map(m => (m.id === id ? entry : m)) : [entry, ...prev];
      scheduleCacheWrite('shaha_pharmacy_meds_v1', next);
      return next;
    });
  }, []);

  const deletePharmacyMedicine = useCallback((id: string) => {
    setPharmacyMedicines(prev => {
      const next = prev.filter(m => m.id !== id);
      scheduleCacheWrite('shaha_pharmacy_meds_v1', next);
      return next;
    });
  }, []);

  // Transport & Delivery
  const createTransportRequest = useCallback((req: Omit<TransportRequest, 'id' | 'status' | 'createdAt'>): TransportRequest => {
    const entry: TransportRequest = {
      ...req,
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'requested',
      createdAt: new Date().toISOString()
    };
    setTransportRequests(prev => {
      const next = [entry, ...prev];
      scheduleCacheWrite('shaha_transport_v1', next);
      return next;
    });
    pushNotification({
      title: req.serviceType === 'ride' ? 'تم إرسال طلب الرحلة' : 'تم إرسال طلب التوصيل',
      body: `من ${req.pickup} إلى ${req.destination}`,
      category: 'orders'
    });
    return entry;
  }, [pushNotification]);

  const updateTransportStatus = useCallback((id: string, status: TransportStatus) => {
    setTransportRequests(prev => {
      const next = prev.map(t => (t.id === id ? { ...t, status } : t));
      scheduleCacheWrite('shaha_transport_v1', next);
      return next;
    });
  }, []);

  // Preferences
  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences(prev => {
      const next = { ...prev, ...patch };
      scheduleCacheWrite('shaha_user_prefs_v1', next);
      return next;
    });
  }, []);

  const resetHomeWidgets = useCallback(() => {
    updatePreferences({
      homeWidgetsOrder: DEFAULT_HOME_WIDGETS,
      hiddenHomeWidgets: []
    });
  }, [updatePreferences]);

  const clearAllUserLocalData = useCallback(() => {
    const keys = [
      'shaha_ask_village_v1',
      'shaha_marketplace_v1',
      'shaha_realestate_v1',
      'shaha_jobs_v1',
      'shaha_store_products_v1',
      'shaha_pharmacy_meds_v1',
      'shaha_cart_v1',
      'shaha_orders_v1',
      'shaha_cashback_v1',
      'shaha_wallet_v1',
      'shaha_wallet_budget_v1',
      'shaha_bookings_v1',
      'shaha_prescriptions_v1',
      'shaha_transport_v1',
      'shaha_notifications_v1',
      'shaha_user_prefs_v1',
      'shaha_favorites',
      'shaha_user_favorites_enc_v2',
      'shaha_assistant_memory_v2',
      'shaha_ice_card_enc_v1',
      'shaha_chat_threads_v1',
      'shaha_recently_viewed'
    ];
    keys.forEach(k => removeCache(k));
    setFavoriteIds([], { emitEvent: true, source: 'cloud' });
    setQuestions([]);
    setCart([]);
    setOrders([]);
    setCashbackBalances([]);
    setWalletEntries([]);
    setDoctorBookings([]);
    setPrescriptions([]);
    setTransportRequests([]);
    setNotifications([]);
    setPreferences(DEFAULT_PREFS);
  }, []);

  return (
    <CommunityHubContext.Provider
      value={{
        questions,
        addQuestion,
        addAnswer,
        upvoteAnswer,
        updateQuestionStatus,
        toggleOfficialAnswer,
        deleteQuestion,
        marketplaceItems,
        addMarketplaceItem,
        markMarketplaceSold,
        updateMarketplaceStatus,
        deleteMarketplaceItem,
        realEstateListings,
        addRealEstateListing,
        updateRealEstateStatus,
        deleteRealEstateListing,
        jobPosts,
        addJobPost,
        updateJobStatus,
        deleteJobPost,
        refreshAdminCommunityData,
        storeProducts,
        saveStoreProduct,
        deleteStoreProduct,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        orders,
        checkoutCart,
        createDirectOrder,
        updateOrderStatus,
        reorderOrder,
        refreshOrdersAndBookings,
        cashbackBalances,
        walletEntries,
        monthlyBudget,
        setMonthlyBudget,
        addWalletEntry,
        deleteWalletEntry,
        doctorBookings,
        createDoctorBooking,
        updateBookingStatus,
        prescriptions,
        sendPrescription,
        updatePrescriptionStatus,
        pharmacyMedicines,
        savePharmacyMedicine,
        deletePharmacyMedicine,
        transportRequests,
        createTransportRequest,
        updateTransportStatus,
        notifications,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        preferences,
        updatePreferences,
        resetHomeWidgets,
        clearAllUserLocalData
      }}
    >
      {children}
    </CommunityHubContext.Provider>
  );
};

export function useCommunityHub(): CommunityHubContextType {
  const ctx = useContext(CommunityHubContext);
  if (!ctx) throw new Error('useCommunityHub must be used within CommunityHubProvider');
  return ctx;
}
