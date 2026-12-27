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
7. **مساحة العمل اختيارية ومعزولة:** لا تظهر تلقائيًا إلا عند تفعيل المستخدم لها، وتعمل بدون إنترنت مع مزامنة آمنة وعزل كامل للبيانات في الواجهة وقاعدة البيانات.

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
- **تاريخ آخر تحديث:** 27 ديسمبر 2026.
- **نظام الصلاحيات وطلبات الوصول الذكي + الميزات المجانية الاحترافية (`ShohaOne` + `ShohaOne-Mobile`):**
  - **محرك الصلاحيات الذكي (`src/utils/accessControl.ts`, `src/context/AccessControlContext.tsx`, `src/components/common/AccessRequestGate.tsx`):**
    - لا تظهر الأقسام الخاصة (`workspace`, `provider_portal`, `verified_publisher`, `blood_coordinator`) لأي مستخدم تلقائيًا؛ تم إخفاء الاختصارات المقيدة من `TodayInShahaCard.tsx` و`AccountPage.tsx` وحماية `WorkspacePage.tsx` و`ProviderDashboardPage.tsx` ببوابة طلبات وصول حقيقية.
    - لوحة مراجعة إدارية متكاملة (`AccessRequestsAdminTab.tsx` داخل `AdminDashboard.tsx`) للموافقة والرفض وإلغاء الصلاحيات فورًا مع توثيق تلقائي في **Audit Logs**.
    - **تحقق صارم من الخادم وقواعد البيانات:** فرض الصلاحيات على مسارات `/api/workspace`, `/api/workspace/sync`, `/api/access/*` في `server.ts` (مع تسجيل محاولات الوصول غير المصرح بها)، وفرض `hasAccessGrant` على `/workspaces`, `/listings`, `/platform_orders`, `/doctor_bookings` داخل `firestore.rules`.
  - **تشديد قواعد `firestore.rules` وتدقيق مستقل بدرجة `4/5` (`firebase-rules-auditor`):**
    - منع انتحال البريد الإلكتروني في `/access_requests`، قفل الحقول المرسلة من المستخدم ضد التعديل، استخدام `.get()` الآمن لـ `email_verified` في `isOwner()` و`sadaqah_memorials`، حماية بيانات مرضى نداءات الدم المكتملة (`/blood_requests`) والمراجعات غير المعتمدة (`/reviews`)، إضافة مخططات صارمة (`isValidWsSubdoc`) لجميع المجموعات الفرعية السبع في `/workspaces`، والتحقق الحسابي من إجمالي الطلبات والكاش باك في `/platform_orders`.
  - **ميزات مجانية بمستوى احترافي (Premium-Level Free — بدون اشتراكات):**
    - **بطاقة الطوارئ الطبية الشخصية (ICE Card):** (`PersonalIceCard.tsx`) مشفّرة محليًا على الجهاز (`shaha_enc_v2`) بدون إنترنت لحفظ فصيلة الدم والحساسية ورقم الطوارئ العائلي داخل «الطوارئ» و«حسابي».
    - **محرك المقارنة الذكية للخدمات:** (`ServiceComparisonDrawer.tsx` + `ListingCard.tsx` + `CategoryPage.tsx`) مقارنة فورية حتى 3 خدمات بتصميم Liquid Glass (مفتوح الآن، الأعلى تقييماً، التوثيق، التوصيل، واتساب واتصال مباشر).
- **التحديث السابق (26 ديسمبر 2026 — الأمان والمصادقة وتجربة الاستخدام):**
  - نظام المصادقة الموحد (`AdminLoginModal.tsx` + `authSecurity.ts` + `sessionManager.ts`)، مركز الأجهزة والجلسات، `storage.rules`، `sw.js v10`، وشاشة البداية `SplashScreen.tsx`.

---

## 5. خطة الاستكمال القادمة (Next Backlog)
1. **ربط Firebase للموبايل الأصلي (يتطلب ملفات صاحب المشروع):**
   - إضافة محتوى `google-services.json` داخل GitHub Secret باسم `GOOGLE_SERVICES_JSON` في `ShohaOne-Mobile` لتفعيل إشعارات FCM الأصلية داخل الـ APK.
   - إضافة `GoogleService-Info.plist` عند التصدير على Xcode للآيفون.
2. **تطويرات الويب والموبايل القادمة:**
   - تطوير **لوحة مقدم الخدمة (`ProviderDashboardPage.tsx`)** وربطها بإحصائيات المشاهدات والمكالمات والطلبات اللحظية.
   - توسيع **لوحة التحكم الإدارية (`AdminDashboard`)** بملخص تحليلي سريع وسجل عمليات أكثر تفصيلًا مع فلاتر بحث.
   - إضافة **Deep Linking (App Links / Universal Links)** لفتح روابط `shahaone` مباشرة داخل تطبيق الموبايل الأصلي.
   - إضافة **توقيع Release APK / AAB** عبر Keystore آمن في GitHub Secrets تمهيدًا للنشر على Google Play.
