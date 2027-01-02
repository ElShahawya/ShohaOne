# ذاكرة وسجل تطوير SHAHA ONE | شها ون (`PROJECT_MEMORY.md`)

> **الهدف من هذا الملف:** مرجع حي ومحدّث يوثّق كل ما تم بناؤه، القواعد الصارمة للمشروع، نقطة التوقف الحالية، وخطة الاستكمال للنسختين **الويب (PWA)** و**الموبايل الأصلي (Android & iOS)** حتى يتم الاستكمال في أي جلسة قادمة بسلاسة تامة دون فقدان أي سياق.

---

## 1. هوية المشروع والمستودعات المرتبطة
- **الاسم والشعار:** شها ون | SHAHA ONE — «شها كلها.. في مكان واحد» (قرية شها، مركز المنصورة، الدقهلية، مصر).
- **مستودع الويب (Web / PWA):** `https://github.com/ElShahawya/ShohaOne`
  - **الرابط الحي (GitHub Pages):** `https://elshahawya.github.io/ShohaOne/`
  - **Cloudflare Worker API:** `https://shoha-one-api.elshahawyaofficial.workers.dev`
- **مستودع الموبايل الأصلي (Private — Android & iOS):** `https://github.com/ElShahawya/ShohaOne-Mobile`
  - **التقنية:** Capacitor 9 + TypeScript + React + Android (Gradle/Kotlin) + iOS (Xcode/SwiftPM)
  - **معرّف الحزمة:** `com.elshahawya.shahaone` | **الاسم:** `شها ون`

---

## 2. القواعد الصارمة للمشروع (لا تُكسر أبدًا)
1. **تثبيت رقم الإصدار:** يبقى `"version": "1.0.0"` في `package.json` بدون أي تغيير أو ذكر لأرقام إصدارات حتى يطلب صاحب المشروع ذلك صراحةً.
2. **صفر عناصر متصفح افتراضية:** ممنوع تمامًا استخدام `<select>` أو `alert()` أو `confirm()` أو `prompt()` الافتراضية — تُستخدم المكونات المخصصة (`CustomSelect`, `ConfirmDialog`, `CustomModal`).
3. **صفر بيانات وهمية:** لا تُضاف بيانات تجريبية على أنها حقيقية؛ عند غياب البيانات تُعرض حالة فارغة أنيقة وواضحة.
4. **صياغة عربية طبيعية بدون مبالغة:** نصوص الواجهة عملية ومباشرة وهادئة (دون عبارات دعائية مبالغ فيها)، مع دعم كامل لـ RTL والوضعين الفاتح والداكن ووضع كبار السن.
5. **الهوية البصرية:** الأخضر الزمردي العميق (`#062823` → `#047857`) مع لمسات ذهبية (`#fbbf24`) وتصميم **Liquid Glass** متناسق دون إفراط.
6. **المنصة للربط فقط:** لا توجد بوابات دفع إلكتروني ولا عمولات ولا تحويل أموال حقيقي (المحفظة لتنظيم المصروفات الشخصية، والكاش باك خصم حسابي لدى نفس مقدم الخدمة فقط).
7. **مساحة العمل اختيارية ومعزولة:** لا تظهر تلقائيًا إلا عند اعتماد الإدارة لصلاحية الوصول وتفعيل المستخدم لها، وتعمل بدون إنترنت مع مزامنة آمنة وعزل كامل للبيانات في الواجهة وقاعدة البيانات.
8. **التركيز على الويب أولًا (`ElShahawya/ShohaOne` فقط):** جميع التطويرات القادمة تُنفَّذ على مستودع الويب فقط، ولا يُعدَّل أو يُزامَن مستودع التطبيق الأصلي (`ShohaOne-Mobile`) إلا عند طلب صريح من صاحب المشروع بعد الانتهاء من الويب.
9. **نطق اسم القرية صوتيًا فقط (`TTS`):** يُكتب اسم القرية دائمًا **«شها»** في جميع النصوص والعناوين والواجهات دون أي تغيير إلى «شوها»، بينما يُنطق صوتيًا في الـ TTS فقط **«شُها (شوها)»** (`شُوهَا` — ضم الشين بوضوح، وفتح الهاء، ومد الألف في النهاية).

---

## 3. ما تم إنجازه والتحقق منه فعليًا

### أ) مشروع الويب (`ElShahawya/ShohaOne`)
- **البحث الذكي الموحد (`src/utils/universalSearchEngine.ts`, `src/hooks/useUniversalSearch.ts`, `src/pages/CategoryPage.tsx`):**
  - بحث شامل موحد لجميع الأقسام مع تحويل صوتي ثنائي الاتجاه (عربي ↔ إنجليزي مثل `Mohamed` ↔ `محمد`، `Ayman` ↔ `أيمن`)، تصحيح أخطاء إملائية (`Bigram Dice Similarity`)، تصحيح تخطيط لوحة المفاتيح، تمييز النتائج مع التشكيل، واقتراحات حية.
  - تم دمجه داخل **الرئيسية** و**صفحات الأقسام الـ 15 (`CategoryPage.tsx`)** مع فلاتر فورية (`مفتوح الآن` مع عدّاد حي، `واتساب`، `الموثقة فقط`، `الأكثر طلباً`، `الأحدث`، وزر `مسح` الفوري).
- **التصميم وتجربة التطبيق الأصلي (`Liquid Glass` + `Mobile-First`):**
  - تنظيف `HeroSearch.tsx` من النصوص المبالغ فيها وضبط توازن ألوان الرئيسية.
  - ضبط الزر الدائري المركزي `+` في `MobileBottomNav.tsx` باللون الزمردي العميق مع إطار ذهبي هادئ.
  - إعادة تصميم صفحة «حسابي» (`src/pages/AccountPage.tsx`) على الهاتف كـ **قوائم رأسية مجمّعة بأسلوب تطبيقات أندرويد الأصلية** (`نشاطي وخدماتي`، `المظهر والتخصيص`، `العمل والمنصة`) مع شاشات فرعية مركّزة وزر «الرجوع إلى حسابي»، مع الإبقاء على عرض `Master-Detail` على الكمبيوتر.
  - **وضع كبار السن (`src/utils/seniorMode.ts`, `src/index.css`):** تكبير الخطوط وتوضيح التباين من القائمة الجانبية ومن صفحة «حسابي».
  - ضبط ظهور بطاقات «وراء SHAHA ONE» بالحجم الكامل في صفحة «حول شها ون» فقط وبنسخة مصغرة في الرئيسية فقط.
  - معالجة الاهتزاز الأفقي (`Horizontal Overflow`) نهائيًا (`0px` overflow على مقاس `390×844`).
- **مساحات العمل المهنية المستقلة (`src/pages/WorkspacePage.tsx`, `src/context/WorkspaceContext.tsx`):**
  - 14 نظامًا مهنيًا منفصلًا بمصطلحات خاصة بكل نشاط (فصل `المدرس` عن `المركز التعليمي`، المحلات، الصيدليات، الأطباء، المعامل، المكتبات، المحامين، الورش، النقل، المقاولين، مراكز التجميل...).
  - نظام **الكارنيهات الرقمية ورمز QR وكشك تسجيل الحضور الذاتي** (`MemberPassCardModal.tsx`, `PassCheckInKioskModal.tsx`).
  - نظام النسخ الاحتياطي الاحترافي المشفر بصيغة مضغوطة (`src/utils/shahaBackup.ts`).
- **الأقسام المجتمعية المتخصصة:**
  - **صدقة جارية لأهل شها** (`SadaqahPage.tsx`, `TasbeehWidget.tsx`) مع تسبيح مخصص وإدارة كاملة من لوحة التحكم.
  - **مواعيد القطارات والإضافات الفورية** (`TrainsPage.tsx`, `DynamicLiveModulesSection.tsx`) القابلة للتحديث المباشر من لوحة التحكم.
  - **الطوارئ ومستشفيات المنصورة** (`EmergencyPage.tsx`, `MansouraEmergencySchedule.tsx`)، **بنك الدم** (`BloodBankPage.tsx`)، **الأخبار**، **العروض والإعلانات**، **السوق**، **العقارات**، **الوظائف**، **الطلبات والكاش باك**، **المحفظة**، **المحادثات**، و**المساعد الذكي**.
- **الإشعارات الخلفية والأمان (OWASP):**
  - ترقية الخادم و`cloudflare/worker.ts` إلى **FCM HTTP v1** (Web Crypto RS256 OAuth2) + تنظيف التوكنات المنتهية + منع التكرار في `public/sw.js`.
  - تدقيق قواعد `firestore.rules` (4/5 وتشديد إضافي).
  - تفعيل كوكيز جلسة الإدارة الآمنة (`HttpOnly; SameSite=Lax; Secure`) وفحص البايتات السحرية للملفات المرفوعة (`src/utils/fileSecurity.ts`) لمنع ثغرات XSS عبر SVG/HTML.
  - فحص الاعتماديات (`npm audit --omit=dev`: `0 vulnerabilities`).

### ب) مشروع الموبايل الأصلي (`ElShahawya/ShohaOne-Mobile`)
- **البنية الأصلية:** تهيئة Capacitor 9 بالكامل لنظامي **Android** (`android/`) و **iOS** (`ios/`) مع 7 إضافات أصلية (`app`, `haptics`, `local-notifications`, `push-notifications`, `share`, `splash-screen`, `status-bar`).
- **الجسر الأصلي (`src/mobile/nativeBridge.ts`):**
  - استقبال إشعارات الخلفية الأصلية عبر **FCM للأندرويد** و **APNs للآيفون** حتى عند إغلاق التطبيق نهائيًا.
  - جدولة التذكيرات الشخصية عبر **LocalNotifications** لتعمل بدون إنترنت وتصمد بعد إعادة تشغيل الهاتف (`RECEIVE_BOOT_COMPLETED`).
  - دعم زر الرجوع الفعلي في أندرويد، مزامنة لون شريط الحالة مع الوضع الفاتح/الداكن، الاهتزاز التفاعلي (`Haptics`) في الشريط السفلي، والمشاركة الأصلية.
- **الأصول البصرية والصلاحيات:**
  - توليد 30 ملف أيقونة وشاشة بداية (`Splash`) أصلية لـ Android و iOS بهوية شها ون (`scripts/generate-mobile-assets.py`).
  - ضبط `AndroidManifest.xml` (`POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `shaha_one_alerts`) و`ios/App/App/Info.plist` (`ar`, `UIBackgroundModes: remote-notification`).
- **البناء التلقائي للـ APK:**
  - إضافة `.github/workflows/build-android.yml` لبناء وتحميل ملف `shaha-one-android-apk` تلقائيًا مع كل تحديث، وإصلاح توافق Kotlin Gradle Plugin مع `@capacitor/local-notifications` في `android/build.gradle`.

---

## 4. نقطة التوقف الحالية (أين وصلنا الآن؟)
- **تاريخ آخر تحديث:** 2 يناير 2027.
- **اكتمال الموجة السادسة لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المرحلة 14 — إصلاح النوافذ المنبثقة بالـ Viewport Portals + التنظيم العائلي وروابط وطلبات تعديل الصدقة الجارية + تحسين الرئيسية على الويب `ElShahawya/ShohaOne` فقط):**
  - **إصلاح جذري لظهور جميع النوافذ في منتصف الشاشة (`src/components/common/ModalPortal.tsx`, `src/App.tsx`):** إزالة `will-change-transform` والتحويلات الأفقية/الرأسية عن غلاف الصفحات في `App.tsx` (السبب الجذري لهبوط النوافذ أسفل الصفحة) وتغليف جميع النوافذ الرئيسية واستوديو التخصيص بـ `ModalPortal` (`createPortal(..., document.body)`) مع قفل تمرير وإغلاق بـ `Escape`.
  - **التنظيم العائلي الذكي والروابط المستقلة للصدقة الجارية (`src/utils/sadaqahGrouping.ts`, `src/utils/navigation.ts`, `src/pages/SadaqahPage.tsx`):** تجميع تلقائي حسب اسم العائلة (مع تطبيع الإملاء العربي) أو حسب الحساب الرافع لصفحتين فأكثر مع فصل الصفحات الفردية بوضوح، وإتاحة رابط مشاركة مستقل لكل متوفى (`?page=sadaqah&memorialId=...`) وللعائلة كاملة (`?page=sadaqah&family=...`) ولكل إضافات الحساب (`?page=sadaqah&owner=...`) مع شاشة عرض مخصصة للعائلة/المجموعة.
  - **حماية الملكية وطلبات التعديل الإدارية (`SadaqahContext.tsx`, `SadaqahEditOrRequestModal.tsx`, `SadaqahAdminTab.tsx`):** التعديل المباشر محصور بصاحب الحساب المنشئ أو الإدارة فقط، بينما يقدّم الزوار «طلب تعديل» مع السبب يُعرض في تبويب `طلبات التعديل` بلوحة الإدارة بمقارنة حقل بحقل ولا يُطبّق إلا بعد الاعتماد الإداري وتسجيله في سجل العمليات.
  - **تحسين الرئيسية (`HomePage.tsx`) وتدقيق `firestore.rules` (درجة `4/5` — صفر ثغرات أمنية في القواعد):** ترقية شريط الوصول السريع بأسلوب Liquid Glass وإظهار العدد الحي الحقيقي لصفحات الصدقة المعتمدة، وإضافة قواعد `sadaqah_edit_requests` وتأمين `sadaqah_memorials` ضد حذف الحقول الإلزامية (`deleteField`) وتعديل الصفحات المخفية/المرفوضة وتأمين الصور عبر `isValidSafeImageUrl`.
- **اكتمال الموجة الخامسة لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المرحلة 13 — إعادة تصميم صفحة البروفايل وأيقونات التواصل + استوديو التخصيص للمالك + تحكم وموافقات الإدارة على الويب `ElShahawya/ShohaOne` فقط):**
  - **أيقونات تواصل متجهة نظيفة (`src/components/common/SocialPlatformIcon.tsx`):** استبدال الأيقونات النصية القديمة بأيقونات SVG احترافية (واتساب، فيسبوك، انستجرام، تيليجرام، تيك توك، يوتيوب، لينكد إن، الهاتف، البريد، الخريطة، المحادثة) وتوحيد تجميع الروابط بدون تكرار.
  - **إعادة تصميم البروفايل بالكامل (`ProfileHeader.tsx`, `ProfileContactSection.tsx`, `ProfileActionCard.tsx`, `ProfileMobileBar.tsx`, `ListingDetailPage.tsx`, `ListingCard.tsx`):** إزالة التكرارات وتوحيد الهوية الزمردية الذهبية (Liquid Glass) مع 4 أنماط عرض، 4 ألوان، 3 أساليب لعرض أيقونات التواصل (`أزرار زجاجية` / `بطاقات منظمة` / `أيقونات دائرية`)، تحكم كامل في إظهار/إخفاء وترتيب الأقسام الـ 7، وإظهار/إخفاء كل قناة تواصل.
  - **استوديو تخصيص الصفحة وحوكمة الحجز والطلب (`src/utils/profileCustomization.ts`, `EditProfileModal.tsx`, `ProviderDashboardPage.tsx`):** تمكين كل مالك صفحة من تخصيص شكل صفحته وطلب تفعيل الحجز/الطلب داخل التطبيق — ولا يظهر الزر للزوار إلا بعد اعتماد الإدارة، مع إمكانية إيقافه/تشغيله مؤقتاً بعد الاعتماد.
  - **لوحة تحكم وموافقات الإدارة (`src/components/admin/ProfileControlsAdminTab.tsx` داخل `AdminDashboard.tsx`):** تبويب إداري كسول (`React.lazy`) لمراجعة طلبات تفعيل الحجز المعلقة، الاعتماد أو الرفض أو القفل الإداري مع ملاحظة، إعادة ضبط المظهر، وتسجيل فوري في سجل العمليات.
  - **تدقيق أمني مستقل لقواعد `firestore.rules` (درجة `4/5` — صفر ثغرات حرجة أو كبرى أو متوسطة):** تحويل تحديث المالك في `DirectoryContext.tsx` و`firestore.rules` إلى قائمة سماح صريحة (`hasOnly`) بدون لمس العدّادات أو حقول التوثيق، قفل حقول الاعتماد الإداري ضد التلاعب، التحقق من بروتوكولات الروابط والصور (`isValidSafeUrl`, `isValidSafeImageUrl`, `isValidSocialLinksList`) وعناصر الطلب (`1..15`)، وإلزام `isListingBookingAllowed` سحابياً عند إنشاء الطلبات والحجوزات.
- **اكتمال الموجة الرابعة لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المرحلة 12 — منظومة الحجز والطلب المباشر المتكاملة من داخل التطبيق على الويب `ElShahawya/ShohaOne` فقط):**
  - **محرك تصنيف أوضاع الحجز والطلب (`src/utils/bookingOrderEngine.ts`):** ربط كل قسم في الدليل بنمطه الأصلي المناسب (`حجز كشف طبي`، `حجز تحليل معملي`، `طلب وجبة/مطعم`، `طلب منتجات/بقالة/محل`، `طلب دواء من صيدلية`، `طلب مشوار أو توصيل`، `حجز موعد أو خدمة`) مع تواريخ 7 أيام قادمة، فترات زمنية ذكية، ومسارات حالات واضحة.
  - **واجهة الحجز والطلب الفوري داخل كل صفحة مقدم خدمة (`ListingDetailPage.tsx`، `ProfileActionCard.tsx`، `QuickBookOrOrderModal.tsx`، `ProfileMobileBar.tsx`):** بطاقة إجراء أساسية (Liquid Glass) + عرض حي لقائمة المنتجات/المنيو مع إضافة بضغطة واحدة للسلة + نافذة حجز/طلب مخصصة (Bottom Sheet على الهاتف) تدعم التوصيل أو الاستلام من المكان، أرقام الدور للعيادات، وتذكرة تأكيد فورية مع إرسال تفاصيل الحجز/الطلب عبر واتساب والانتقال المباشر لصفحة المتابعة.
  - **المزامنة السحابية ثنائية الاتجاه بين العميل ومقدم الخدمة (`src/lib/communityCloudSync.ts`، `src/context/CommunityHubContext.tsx`):** ربط `platform_orders` و`doctor_bookings` و`store_products` بـ Firestore مع جلب الطلبات والحجوزات الصادرة والواردة عند تحميل الصفحة أو تغيّر تسجيل الدخول، ودعم `createDirectOrder` و`checkoutCart` (مع `providerOwnerMap` وسقف كاش باك 25%) و`refreshOrdersAndBookings`.
  - **مركز العميل الموحّد ولوحة الوارد لمقدم الخدمة (`OrdersPage.tsx`، `ProviderDashboardPage.tsx`):** توحيد تجربة العميل في 4 تبويبات (`السلة` · `طلباتي` · `حجوزاتي` · `الكاش باك`) مع شريط تقدم 4 مراحل للحجوزات و5 مراحل للطلبات، وربط منتجات/منيو مقدم الخدمة بمعرّف صفحته الحقيقي (`listing.id`) عبر `CustomSelect` مع أزرار تقدم فورية لحالات الطلب والحجز (`قبول` → `تجهيز` → `في الطريق` → `مكتمل` / `تأكيد` → `جاري الكشف` → `تم`).
  - **تدقيق أمني مستقل لقواعد `firestore.rules` (تقييم `5/5` — صفر ثغرات):** إضافة قواعد `store_products` (قراءة عامة وكتابة للمالك/الإدارة فقط مع قفل `id`/`listingId`)، توثيق التحقق من وجود `listing` النشط، مسارات انتقال حالات أمامية فقط (`forward-only`) على `platform_orders` و`doctor_bookings`، سماحية دقة عشرية `0.01` مع سقف كاش باك 25%، واجتياز `npm run lint` واختبارات الوحدة وجميع البناءات الإنتاجية (`build`, `build:netlify`, `build:worker`).
- **اكتمال الموجة الثالثة لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المراحل 9–11 — منظومة مساحات العمل والأنظمة المهنية المتكاملة على الويب `ElShahawya/ShohaOne` فقط):**
  - **تشفير التخزين المحلي لمساحات العمل + تخصصات المحلات (`src/utils/workspaceSpecialties.ts`, `src/context/WorkspaceContext.tsx`, `OnboardingModal.tsx`):** تشفير بيانات مساحة العمل بالكامل عبر `encryptLocalString`/`decryptLocalString` مع ترحيل تلقائي شفاف، وإتاحة اختيار نوع المحل (`بقالة وسوبر ماركت`، `ملابس وأحذية`، `إكسسوارات ومستحضرات وهدايا`، `موبايلات وإلكترونيات`، `مطعم وكافيه`، `أدوات منزلية`، `محل تجاري عام`) مع الإبقاء على قفل المهنة الأساسية بدون قائمة تبديل بين المهن.
  - **عمليات ERP ذرية مترابطة (`WorkspaceContext.tsx`):** إضافة `checkoutPosSale` (فاتورة متعددة الأصناف + خصم مخزون تلقائي + قيد خزينة + قيد آجل تلقائي للمتبقي)، `recordBulkAttendance`، `recordBulkExamScores`، `generateMonthlyTuitionDues`، `advanceClinicQueue`، `advanceLabSampleStage`، وتعديل المخزون ونسب الإنجاز لحظياً.
  - **5 لوحات تشغيل مهنية متخصصة مقسّمة كسولاً (`React.lazy`) لجميع الأنظمة الـ 13:**
    - [`ShopPosCashierPanel.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/workspace/ShopPosCashierPanel.tsx) (كاشير POS وباركود وطباعة/واتساب فاتورة وتخصصات المحلات والمكتبات).
    - [`PharmacyProPanel.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/workspace/PharmacyProPanel.tsx) (صرف سريع مانع للمنتهي + رادار صلاحية 4 مراحل + كشف نواقص واتساب لشركات التوزيع).
    - [`EducationProPanel.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/workspace/EducationProPanel.tsx) (تحضير جماعي بضغطة واحدة + رصد امتحانات + توليد مصروفات الشهر بدون تكرار + تقارير أولياء الأمور عبر واتساب + ربط مباشر بكارنيهات الباسورد).
    - [`MedicalProPanel.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/workspace/MedicalProPanel.tsx) (طابور عيادة حي ومنشئ روشتة رقمية قابلة للطباعة للأطباء + مسار عينات 5 مراحل وتقرير مخبري سري وإشعار جاهزية آمن للمعامل).
    - [`ProOperationsPanel.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/workspace/ProOperationsPanel.tsx) (نسب إنجاز القضايا والمقاولات، تتبع صيانة الورش، هامش النقل والوقود، وحجوزات التجميل والأنشطة الأخرى).
  - **تدقيق قواعد `firestore.rules` (درجة `4/5` + تشديد قوائم Enum المغلقة):** إضافة حقول ERP المهنية الجديدة بحدود صارمة (`shopSubType` مقيدة للمحلات فقط، `activityType`, `kind`, `sampleStage`, `attendanceStatus`, `variantSpec`, `unitLabel`, `batchNo`, `lineItems`, `paymentType`, `orderChannel`) واجتياز اختبارات الوحدة والبناء الإنتاجي الكامل.
- **اكتمال الموجة الثانية لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المراحل 5–8 — الويب `ElShahawya/ShohaOne` فقط):**
  - **إغلاق جذري لجميع نوافذ المتصفح الافتراضية (`0` استدعاءات `alert`/`confirm`/`prompt`/`<select>` في كامل المستودع):** بناء [`GlobalConfirmHost.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/common/GlobalConfirmHost.tsx) و`requestConfirm` غير الحاجبة واستبدال 55 استدعاءً متبقياً عبر 20 ملفاً + إغلاق رفع ملفات SVG في `VerificationBadgesAdmin.tsx` بفحص البايتات السحرية `verifyUploadedImageFile`.
  - **ترقية المحفظة الشخصية والطلبات وتأمين مسح البيانات:** تحليل بصري لتقسيم المصروفات وتصدير CSV في `WalletPage.tsx`، وشريط تقدم الطلب (5 مراحل) وإرسال تفاصيل الطلب لواتساب المحل بضغطة واحدة في `OrdersPage.tsx`، وتحديث `clearAllUserLocalData` بـ `removeCache` لمسح جميع الخزائن المشفرة وإلغاء المؤقتات المعلقة.
  - **تطوير السوق والعقارات والوظائف وإشراف المجتمع الإداري:** ربط ملكية الإعلانات (`sellerId`/`ownerId`/`posterId`) وأزرار واتساب ونسخ الرقم والفلاتر المتقدمة في `MarketplacePage.tsx` و`RealEstatePage.tsx` و`JobsPage.tsx`، وإضافة تبويب الإدارة الكسول [`CommunityHubModerationAdmin.tsx`](file:///home/antigravity/ElShahawya/ShohaOne/src/components/admin/CommunityHubModerationAdmin.tsx) لمراجعة وإخفاء/حذف المنشورات واعتماد الإجابات الرسمية في «اسأل القرية».
  - **الجيل الثالث للمساعد الذكي المصري + تحصين CSP:** البحث اللحظي في العقارات والوظائف والسوق وأرقام الطوارئ وأسئلة القرية، وتطبيع مدخلات الميكروفون الصوتية إلى «شها» مع نطقها `شُوهَا` في الـ TTS فقط، وتحديث `public/_headers` و`server.ts` لمطابقة نطاق الـ Worker الحي وضبط `camera=(self)`.
- **اكتمال الموجة الأولى لخطة تطوير الويب (`WEB_DEVELOPMENT_PLAN.md` المراحل 1–4):**
  - **المساعد الذكي المصري بالذاكرة المستمرة المشفرة (`src/utils/assistantBrain.ts`, `src/components/assistant/ShahaAssistantWidget.tsx`):**
    - محرك نطق باللهجة المصرية وتشكيل صوتي طبيعي (`شُوهَا وَن` صوتيًا فقط مع بقاء الكتابة «شها» في الواجهة، `دِلْوَقْتِي`, نطق الساعات والأرقام مقطّعة بدون انقطاع)، وفهم ذكي للعامية والفرانكو-أراب، وذاكرة سياقية مشفرة (`shaha_assistant_memory_v2`) تتذكر آخر خدمة ومستشفى وقطار عبر الأدوار والجلسات مع تنظيف آمن للميكروفون وحماية ضد الإغراق وخصوصية كاملة لمخزون الصيدليات.
  - **المفضلة المشفرة المتزامنة سحابياً (`src/utils/favorites.ts`, `src/lib/communityCloudSync.ts`, `src/context/CommunityHubContext.tsx`):**
    - تشفير التخزين المحلي مع ترحيل تلقائي شفاف ودمج ثنائي الاتجاه مع `users/{uid}/private_hub/state` عند تسجيل الدخول وإصلاح تزامن الحدث في `ListingDetailPage.tsx`.
  - **بطاقة التعريف الرقمية QR ومشاركة واتساب (`src/components/common/QrCodeModal.tsx`):**
    - تصميم **Liquid Glass زمردي ذهبي** + زر مشاركة واتساب الفورية + بوستر PNG عالي الدقة وملصق طباعة رسمي وإغلاق بزر `Escape`.
  - **تقسيم حزم لوحة الإدارة وتحسين الأنيميشن (`AdminDashboard.tsx`, `src/index.css`):**
    - تحويل 22 تبويباً فرعياً إلى `React.lazy` مع `<Suspense>` مما خفّض حزمة `AdminDashboard` الأساسية من `437 kB` إلى `~182 kB` (`-58%`) + إضافة `.liquid-press` و`.skeleton-shimmer` و`html.reduce-motion`.
  - **التحصين الأمني لقواعد `firestore.rules` (تقييم مستقل `4/5` — صفر ثغرات حرجة أو كبرى أو متوسطة):**
    - فصل `allow get` الآمن عن `allow list` على 11 مجموعة، عزل `contactPhone` للاقتراحات في `/suggestions/{id}/private/contact`، إغلاق تجاوز إخفاء الإدارة على المجموعات المجتمعية الـ 4، تقييد قراءة الإعلانات المباعة/المغلقة للمالك والإدارة، قفل `activityLocked` ضد الحذف الذاتي في `/workspaces`، وإضافة مخططات صارمة لجميع المجموعات الإدارية.
  - **الإنجازات المعتمدة سابقاً:** نظام الصلاحيات الذكي (`AccessControlContext`)، بطاقة الطوارئ الطبية المشفرة (`PersonalIceCard`)، المقارنة الذكية (`ServiceComparisonDrawer`)، مركز أداء مقدمي الخدمات (`ProviderDashboardPage`)، مركز سجل العمليات (`AuditLogsAdminTab`)، وتنبيهات القطارات قبل 15 دقيقة (`TrainsPage`).

---

## 5. الخطوة القادمة عند طلب صاحب المشروع
1. **نشر قواعد Firebase على المشروع السحابي الحي:** تشغيل `gcloud alpha firebase security-rules release` (أو `firebase deploy --only firestore:rules,storage`) عند ربط مشروع Firebase المستهدف.
2. **مزامنة تطبيق الموبايل (`ElShahawya/ShohaOne-Mobile`):** مؤجلة تمامًا التزاماً بالقاعدة (8) حتى يطلب صاحب المشروع البدء بها صراحةً.

