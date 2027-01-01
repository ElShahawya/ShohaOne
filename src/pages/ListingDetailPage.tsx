import React, { useState, useEffect, useMemo } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { ListingCard } from '../components/listings/ListingCard';
import { QrCodeModal } from '../components/common/QrCodeModal';
import { ImageLightboxModal } from '../components/common/ImageLightboxModal';
import { Listing, ListingEntityType, ProfileSectionKey } from '../types';
import { navigateTo, updateSeoMeta } from '../utils/navigation';
import { isFavorite, toggleFavorite } from '../utils/favorites';
import { ProfileHeader } from '../components/listings/ProfileHeader';
import { ProfileContactSection } from '../components/listings/ProfileContactSection';
import { ProfileOverviewSection } from '../components/listings/ProfileOverviewSection';
import { ProfileMapSection } from '../components/listings/ProfileMapSection';
import { ProfileHoursSection } from '../components/listings/ProfileHoursSection';
import { ProfileGallerySection } from '../components/listings/ProfileGallerySection';
import { ProfileReviewsSection } from '../components/listings/ProfileReviewsSection';
import { ProfileMobileBar } from '../components/listings/ProfileMobileBar';
import { ProfileActionCard } from '../components/listings/ProfileActionCard';
import { QuickBookOrOrderModal } from '../components/listings/QuickBookOrOrderModal';
import { recordRecentlyViewed } from '../components/common/RecentlyViewedBar';
import { EditProfileModal } from '../components/modals/EditProfileModal';
import {
  BOOKING_APPROVAL_META,
  PROFILE_ACCENT_THEMES,
  resolveListingBookingEligibility,
  resolveListingProfileConfig
} from '../utils/profileCustomization';
import {
  FileText,
  PhoneCall,
  MapPin,
  Clock,
  Images,
  Star,
  AlertTriangle,
  ChevronRight,
  SlidersHorizontal,
  LayoutGrid
} from 'lucide-react';

interface ListingDetailPageProps {
  listingId: string;
  onCopyPhone: (phone: string) => void;
  onOpenReport: (listing: Listing) => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function resolveEntityType(listing: Listing): ListingEntityType {
  if (listing.entityType) return listing.entityType;
  const personCats = ['doctors', 'teachers', 'craftsmen', 'lawyers'];
  const shopCats = ['stores', 'pharmacies', 'restaurants'];
  const placeCats = ['schools', 'emergency', 'charity', 'banks'];
  if (personCats.includes(listing.categoryId)) return 'person';
  if (shopCats.includes(listing.categoryId)) return 'shop';
  if (placeCats.includes(listing.categoryId)) return 'place';
  return 'service';
}

type ProfileTab = 'all' | 'overview' | 'contact' | 'location' | 'hours' | 'gallery' | 'reviews';

export const ListingDetailPage: React.FC<ListingDetailPageProps> = ({
  listingId,
  onCopyPhone,
  onOpenReport,
  onShowToast
}) => {
  const {
    listings,
    categories,
    reviews,
    submitReview,
    recordListingCall,
    recordListingView,
    recordListingShare,
    currentUser,
    isAdmin,
    updateListingProfile
  } = useDirectory();

  const [activeTab, setActiveTab] = useState<ProfileTab>('all');
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [favorited, setFavorited] = useState(() => isFavorite(listingId));

  useEffect(() => {
    setFavorited(isFavorite(listingId));
    setActiveTab('all');
    const handleFavUpdate = (e: Event) => {
      const custom = e as CustomEvent<{ listingId: string; isFavorite: boolean }>;
      if (custom.detail?.listingId === listingId) {
        setFavorited(custom.detail.isFavorite);
      }
    };
    window.addEventListener('shaha_favorites_updated', handleFavUpdate);
    return () => window.removeEventListener('shaha_favorites_updated', handleFavUpdate);
  }, [listingId]);

  const handleToggleFavorite = () => {
    const nextState = toggleFavorite(listingId);
    setFavorited(nextState);
    onShowToast(
      nextState ? 'تمت إضافة الصفحة إلى المفضلة' : 'تمت إزالة الصفحة من المفضلة',
      nextState ? 'success' : 'info'
    );
  };

  const [userName, setUserName] = useState(currentUser?.displayName || '');
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isBookOrderOpen, setIsBookOrderOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxInitialIndex, setLightboxInitialIndex] = useState(0);

  const listing = useMemo(() => listings.find(l => l.id === listingId), [listings, listingId]);
  const category = useMemo(
    () => (listing ? categories.find(c => c.id === listing.categoryId) : undefined),
    [categories, listing]
  );

  const profileConfig = useMemo(() => resolveListingProfileConfig(listing), [listing]);
  const bookingEligibility = useMemo(() => resolveListingBookingEligibility(listing), [listing]);
  const accentTheme = PROFILE_ACCENT_THEMES[profileConfig.accentTone];

  useEffect(() => {
    if (listing?.id) {
      recordListingView(listing.id);
      recordRecentlyViewed(listing);
    }
  }, [listing?.id]);

  useEffect(() => {
    if (listing) {
      const typeLabel = category?.nameAr || 'خدمة بشها ون';
      const pageTitle = `${listing.name} - ${listing.titleOrSpecialty || typeLabel} | SHAHA ONE - شها ون`;
      const desc = listing.description
        ? listing.description.slice(0, 160)
        : `رقم هاتف وعنوان ${listing.name} (${listing.titleOrSpecialty || typeLabel}) في منصة شها ون، مركز المنصورة.`;
      updateSeoMeta(pageTitle, desc);
    }
  }, [listing, category]);

  const allPhotos = useMemo(() => {
    if (!listing) return [];
    const photos: string[] = [];
    if (listing.imageUrl) photos.push(listing.imageUrl);
    if (listing.coverImageUrl && !photos.includes(listing.coverImageUrl)) photos.push(listing.coverImageUrl);
    if (listing.photos && listing.photos.length > 0) {
      listing.photos.forEach(p => {
        if (!photos.includes(p)) photos.push(p);
      });
    }
    return photos;
  }, [listing]);

  const visibleReviews = useMemo(() => {
    return reviews.filter(r => {
      if (r.listingId !== listingId) return false;
      const status = r.status || 'approved';
      if (status === 'approved') return true;
      if (currentUser && r.userId === currentUser.uid) return true;
      return false;
    });
  }, [reviews, listingId, currentUser]);

  const relatedListings = useMemo(() => {
    if (!listing) return [];
    return listings
      .filter(l => l.categoryId === listing.categoryId && l.id !== listing.id && l.status === 'active')
      .slice(0, 3);
  }, [listings, listing]);

  const handleShare = () => {
    if (!listing) return;
    recordListingShare(listing.id);
    const url = `${window.location.origin}${window.location.pathname}?listing=${listing.id}`;
    if (navigator.share) {
      navigator.share({
        title: `${listing.name} - شها ون`,
        text: `رقم وتفاصيل ${listing.name} في شها ون:`,
        url
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      onShowToast('تم نسخ رابط الصفحة بنجاح', 'success');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    if (!userName.trim() || !userComment.trim()) {
      onShowToast('يُرجى كتابة الاسم والتعليق', 'error');
      return;
    }

    setIsSubmittingReview(true);
    try {
      const success = await submitReview({
        listingId: listing.id,
        userName: userName.trim(),
        userId: currentUser?.uid,
        rating: userRating,
        comment: userComment.trim()
      });
      if (success) {
        setUserComment('');
        onShowToast('تم إرسال تقييمك بنجاح وهو قيد المراجعة', 'success');
        setActiveTab('reviews');
      }
    } catch {
      onShowToast('تعذر إرسال التقييم حالياً', 'error');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (!listing) {
    return (
      <div className="space-y-6" dir="rtl">
        <Breadcrumbs items={[{ label: 'الخدمات والأرقام' }]} />
        <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xs">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
            عذراً، لم يتم العثور على هذه الصفحة
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            قد يكون النشاط قد تم تعديله أو حذفه من منصة شها ون.
          </p>
          <button
            onClick={() => navigateTo({ page: 'home' })}
            className="px-6 py-2.5 rounded-2xl bg-emerald-700 text-white font-black text-xs hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  const entityType = resolveEntityType(listing);
  const canEdit = Boolean(
    isAdmin || (currentUser && listing.ownerUserId && listing.ownerUserId === currentUser.uid)
  );

  const isSectionVisible = (key: ProfileSectionKey) => !profileConfig.hiddenSections.includes(key);

  const tabs: { id: ProfileTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'all', label: 'الكل', icon: LayoutGrid },
    ...(isSectionVisible('contact_bar') ? [{ id: 'contact' as const, label: 'التواصل', icon: PhoneCall }] : []),
    ...(isSectionVisible('overview') ? [{ id: 'overview' as const, label: 'النبذة', icon: FileText }] : []),
    ...(isSectionVisible('hours') ? [{ id: 'hours' as const, label: 'المواعيد', icon: Clock }] : []),
    ...(isSectionVisible('location') ? [{ id: 'location' as const, label: 'الموقع', icon: MapPin }] : []),
    ...(isSectionVisible('gallery')
      ? [{ id: 'gallery' as const, label: 'الصور', icon: Images, badge: allPhotos.length > 0 ? allPhotos.length : undefined }]
      : []),
    ...(isSectionVisible('reviews')
      ? [{ id: 'reviews' as const, label: 'التقييمات', icon: Star, badge: visibleReviews.length > 0 ? visibleReviews.length : undefined }]
      : [])
  ];

  const renderSection = (key: ProfileSectionKey) => {
    if (!isSectionVisible(key)) return null;

    switch (key) {
      case 'booking_card':
        return (
          <ProfileActionCard
            key="booking_card"
            listing={listing}
            canEdit={canEdit}
            onOpenCustomize={() => setIsEditProfileOpen(true)}
            onOpenBookOrOrder={() => setIsBookOrderOpen(true)}
            onShowToast={onShowToast}
          />
        );
      case 'contact_bar':
        return (
          <ProfileContactSection
            key="contact_bar"
            listing={listing}
            onShowToast={onShowToast}
            recordListingCall={recordListingCall}
          />
        );
      case 'overview':
        return <ProfileOverviewSection key="overview" listing={listing} category={category} />;
      case 'hours':
        return <ProfileHoursSection key="hours" listing={listing} />;
      case 'location':
        return <ProfileMapSection key="location" listing={listing} onShowToast={onShowToast} />;
      case 'gallery':
        return (
          <ProfileGallerySection
            key="gallery"
            listing={listing}
            photos={allPhotos}
            onOpenLightbox={(idx) => {
              setLightboxInitialIndex(idx);
              setIsLightboxOpen(true);
            }}
          />
        );
      case 'reviews':
        return (
          <ProfileReviewsSection
            key="reviews"
            listing={listing}
            reviews={visibleReviews}
            onSubmitReview={handleSubmitReview}
            userName={userName}
            setUserName={setUserName}
            userRating={userRating}
            setUserRating={setUserRating}
            userComment={userComment}
            setUserComment={setUserComment}
            isSubmittingReview={isSubmittingReview}
          />
        );
      default:
        return null;
    }
  };

  const approvalBadge = BOOKING_APPROVAL_META[bookingEligibility.status];

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-24 sm:pb-10" dir="rtl">
      {/* 1. Native Top Bar */}
      <NativeTopBar
        title={listing.name}
        subtitle={listing.titleOrSpecialty || listing.address}
        backLabel={category?.nameAr || 'رجوع'}
        backRoute={category ? { page: 'category', categoryId: category.id } : { page: 'categories' }}
        category={category || undefined}
        badgeText={listing.isVerified ? 'موثق' : undefined}
        badgeVariant="emerald"
        onShare={handleShare}
      />

      {/* 2. Compact Owner / Admin Studio Bar (single clean control point, no redundant buttons) */}
      {canEdit && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-emerald-700 text-amber-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {isAdmin ? 'وضع الإشراف الإداري' : 'أنت تملك هذه الصفحة'}
                </span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${approvalBadge.badgeClass}`}>
                  الطلبات: {approvalBadge.labelAr}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                تحكّم في المظهر، ترتيب الأقسام، أيقونات التواصل، وتفعيل الحجز أو الطلب
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsEditProfileOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm active:scale-95 transition-all cursor-pointer shrink-0"
          >
            استوديو تخصيص الصفحة
          </button>
        </div>
      )}

      {/* 3. Breadcrumbs (Desktop only for cleaner native mobile feel) */}
      <div className="hidden sm:block">
        <Breadcrumbs
          items={[
            { label: 'أقسام الدليل', route: { page: 'categories' as const } },
            ...(category ? [{ label: category.nameAr, route: { page: 'category' as const, categoryId: category.id } }] : []),
            ...(listing.subcategoryId && category ? [{ label: listing.subcategoryId, route: { page: 'category' as const, categoryId: category.id, subcategory: listing.subcategoryId } }] : []),
            { label: listing.name }
          ]}
        />
      </div>

      {/* 4. Hero Profile Header */}
      <ProfileHeader
        listing={listing}
        category={category}
        entityType={entityType}
        isFavorited={favorited}
        onToggleFavorite={handleToggleFavorite}
        canEdit={canEdit}
        onOpenEditModal={() => setIsEditProfileOpen(true)}
        onOpenQr={() => setIsQrModalOpen(true)}
        onShare={handleShare}
        onOpenLightbox={(idx) => {
          setLightboxInitialIndex(idx);
          setIsLightboxOpen(true);
        }}
        onOpenReport={() => onOpenReport(listing)}
      />

      {/* 5. Native Segmented Navigation Bar */}
      <div className="sticky top-14 sm:top-16 z-20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl p-1.5 border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer min-h-[40px] ${
                  isActive
                    ? accentTheme.activeTabClass
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Dynamic Ordered Sections or Focused Tab Panel */}
      <div className="space-y-4 transition-all">
        {activeTab === 'all' &&
          profileConfig.sectionOrder.map(sectionKey => renderSection(sectionKey))}

        {activeTab === 'contact' && renderSection('contact_bar')}
        {activeTab === 'overview' && renderSection('overview')}
        {activeTab === 'hours' && renderSection('hours')}
        {activeTab === 'location' && renderSection('location')}
        {activeTab === 'gallery' && renderSection('gallery')}
        {activeTab === 'reviews' && renderSection('reviews')}
      </div>

      {/* 7. Related Listings */}
      {relatedListings.length > 0 && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              خدمات أخرى في قسم {category?.nameAr || 'الدليل'}
            </h3>
            {category && (
              <button
                type="button"
                onClick={() => navigateTo({ page: 'category', categoryId: category.id })}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>عرض الكل</span>
                <ChevronRight className="w-4 h-4 rotate-180" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {relatedListings.map(relListing => (
              <ListingCard
                key={relListing.id}
                listing={relListing}
                onOpenDetails={(l: Listing) => navigateTo({ page: 'listing', listingId: l.id })}
                onCopyPhone={onCopyPhone}
              />
            ))}
          </div>
        </div>
      )}

      {/* 8. Sticky Mobile Action Bar */}
      <ProfileMobileBar
        listing={listing}
        isFavorited={favorited}
        onToggleFavorite={handleToggleFavorite}
        onOpenQr={() => setIsQrModalOpen(true)}
        onShare={handleShare}
        onOpenBookOrOrder={bookingEligibility.canVisitorsBook ? () => setIsBookOrderOpen(true) : undefined}
        recordListingCall={recordListingCall}
      />

      {/* 9. Unified In-App Booking & Ordering Modal (only mounted when eligible) */}
      {isBookOrderOpen && bookingEligibility.canVisitorsBook && (
        <QuickBookOrOrderModal
          isOpen={isBookOrderOpen}
          onClose={() => setIsBookOrderOpen(false)}
          listing={listing}
          onShowToast={onShowToast}
        />
      )}

      {/* 10. QR Code Modal */}
      <QrCodeModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        listing={listing}
        onShowToast={onShowToast}
      />

      {/* 11. Lightbox Photo Gallery Modal */}
      {allPhotos.length > 0 && (
        <ImageLightboxModal
          isOpen={isLightboxOpen}
          images={allPhotos}
          initialIndex={lightboxInitialIndex}
          onClose={() => setIsLightboxOpen(false)}
          title={listing.name}
        />
      )}

      {/* 12. Full Page Customizer & Profile Studio Modal (Owner & Admin) */}
      {canEdit && isEditProfileOpen && listing && (
        <EditProfileModal
          isOpen={isEditProfileOpen}
          onClose={() => setIsEditProfileOpen(false)}
          listing={listing}
          isAdmin={isAdmin}
          onSave={async (updates) => {
            return updateListingProfile(listing.id, updates);
          }}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
