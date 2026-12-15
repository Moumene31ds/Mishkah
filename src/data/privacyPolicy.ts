import type { AppLocale } from '@/data/translations';

export interface PrivacySection {
  id: string;
  title: string;
  body: string;
  bullets?: string[];
}

export interface PrivacyPolicyContent {
  title: string;
  subtitle: string;
  effectiveDate: string;
  badgeText: string;
  backLabel: string;
  sections: PrivacySection[];
}

const PRIVACY_AR: PrivacyPolicyContent = {
  title: 'سياسة الخصوصية وميثاق الأمان — تطبيق مِشكاة',
  subtitle:
    'تطبيق عبادة قرآني وفلكي يعمل أولاً بدون إنترنت (Local-First). خصوصيتك أمانة لا تُباع ولا تُتتبّع.',
  effectiveDate: 'آخر تحديث: نوفمبر 2026 (الإصدار 7.1.0)',
  badgeText: 'بلا إعلانات • بلا تتبع • تشفير محلي AES-256',
  backLabel: 'العودة إلى مِشكاة',
  sections: [
    {
      id: 'local-first',
      title: '1. مبدأ العمل المحلي الكامل (Local-First)',
      body: 'يحفظ تطبيق مِشكاة بيانات عبادتك—بما في ذلك ورد الختمة، المحفوظات، دفتر المناجاة، سجل الصلوات والقضاء، حاسبة الزكاة، وإعدادات الأذان—محلياً على جهازك فقط عبر IndexedDB و localStorage. لا يحتوي التطبيق على أي إعلانات أو حزم تتبع سلوكية أو بيع للبيانات.',
    },
    {
      id: 'device-permissions',
      title: '2. الصلاحيات الحسّاسة وكيفية استخدامها',
      body: 'لا يطلب التطبيق أي صلاحية إلا عند تفعيلك لميزتها بشكل صريح، وتعالج جميعها محلياً داخل هاتفك:',
      bullets: [
        'الموقع الجغرافي (GPS): يُستخدم محلياً في المحرك الفلكي لحساب مواقيت الصلاة بدقة واتجاه القبلة. عند تفعيل جلب اسم المدينة فقط، تُقرَّب الإحداثيات إلى منزلتين عشريتين (~1.1 كم) لحماية عنوانك الدقيق، ويمكنك دائماً اختيار مدينتك يدوياً دون منح إذن الموقع.',
        'الكاميرا: تُستخدم محلياً فقط لعرض أفق الكاميرا الحي في بوصلة القبلة الواقعية (AR Qibla). لا يلتقط التطبيق أي صور أو فيديو من الكاميرا ولا يرفعها لأي خادم.',
        'الميكروفون: يُفعَّل فقط عند ضغطك على زر التسجيل في مقرئ التجويد الذكي لتقييم قراءتك، ولا يعمل مطلقاً في الخلفية.',
        'الإشعارات والمنبّه الدقيق ووضع عدم الإزعاج (SCHEDULE_EXACT_ALARM / DND): تُستخدم حصراً لإطلاق الأذان والتذكيرات في وقتها الشرعي الدقيق، وكتم الإشعارات تلقائياً وقت الصلاة فقط إذا فعّلت ميزة «وضع المسجد / DND».',
        'البصمة والرمز السري وحماية الشاشة (USE_BIOMETRIC / FLAG_SECURE): للتحقق من هويتك محلياً عبر نظام أندرويد عند فتح الخزنة أو تفعيل منع التقاط الشاشة.',
      ],
    },
    {
      id: 'optional-network',
      title: '3. الخدمات السحابية الاختيارية (عند اتصالك بالإنترنت فقط)',
      body: 'يعمل القرآن، التفسير، الأذكار، المواقيت، والمؤذنون المدمجون بدون إنترنت بالكامل. عند اختيارك استخدمات عبر الشبكة فإنها تمر عبر بروتوكول HTTPS المشفّر فقط:',
      bullets: [
        'مجالس الختمة المشتركة (Firebase Firestore): عند إنشائك أو انضمامك لمجلس ختمة، تُزامَن معرفات الجلسة المجهولة (Anonymous Auth) والاسم الذي تختاره وتقدّم القراءة فقط لمشاركة الورد مع مجموعتك.',
        'المساعد التدبري (Gemini AI): لا تُرسل أي استفسارات إلا عندما تكتب سؤالاً في رفيق التدبر؛ لا تُرفَق معها بيانات موقعك أو دفتر مناجاتك.',
        'بث وتنزيل السور والأذان: يتصل عبر HTTPS بخوادم التلاوة المعتمدة عند طلبك تنزيل سورة أو الاستماع لقارئ عبر الإنترنت.',
      ],
    },
    {
      id: 'deletion-control',
      title: '4. تحكّمك الكامل في بياناتك وحذفها',
      body: 'تمتلك سيطرة 100% على كل ما تخزّنه داخل التطبيق:',
      bullets: [
        'تصدير نسخة احتياطية كاملة بصيغة JSON أو مشفّرة عسكرياً بخوارزمية AES-256-GCM مع PBKDF2-SHA256 في أي وقت.',
        'تنظيف الذاكرة المؤقتة أو حذف كافة السجلات المحلية أو بيانات مجالس الختمة فوراً من «خزنة الأمان والخصوصية» أو من إعدادات التطبيق في Android.',
      ],
    },
  ],
};

const PRIVACY_FR: PrivacyPolicyContent = {
  title: 'Politique de confidentialité — Mishkah',
  subtitle:
    'Compagnon spirituel et astronomique conçu « Local-First » (hors-ligne d’abord). Zéro publicité, zéro pistage.',
  effectiveDate: 'Dernière mise à jour : Novembre 2026 (v7.1.0)',
  badgeText: 'Sans pub • Zéro tracking • Chiffrement AES-256',
  backLabel: 'Retour à Mishkah',
  sections: [
    {
      id: 'local-first',
      title: '1. Stockage strictement local (Local-First)',
      body: 'Mishkah enregistre vos données de culte (Khatmah, favoris, journal spirituel, suivis de prières et Qada, calculs de Zakat, préférences d’Adhan) exclusivement sur votre appareil via IndexedDB et localStorage. Aucune donnée n’est vendue ni partagée à des fins publicitaires ou analytiques.',
    },
    {
      id: 'device-permissions',
      title: '2. Autorisations système et utilisation transparente',
      body: 'Chaque autorisation est strictement optionnelle, déclenchée par votre action et traitée sur l’appareil :',
      bullets: [
        'Localisation (GPS) : utilisée localement pour le calcul astronomique des horaires de prière et de la Qibla. Seules des coordonnées arrondies à ~1,1 km sont transmises lors de la détection du nom de ville ; la sélection manuelle de ville fonctionne sans aucune permission GPS.',
        'Caméra : utilisée uniquement en temps réel sur votre appareil pour superposer l’orientation Qibla en réalité augmentée (AR). Aucune image n’est enregistrée ni envoyée.',
        'Microphone : activé uniquement lorsque vous appuyez sur enregistrer dans l’assistant Tajwid.',
        'Notifications, Alarmes exactes & Ne Pas Déranger (SCHEDULE_EXACT_ALARM / DND) : dédiés exclusivement à la ponctualité de l’Adhan et au mode silencieux Mosquée si vous l’activez.',
        'Biométrie & anti-capture (USE_BIOMETRIC / FLAG_SECURE) : gérés directement par Android pour verrouiller votre coffre personnel.',
      ],
    },
    {
      id: 'optional-network',
      title: '3. Services en ligne optionnels (HTTPS uniquement)',
      body: 'Le Coran complet, le Tafsir, les Adhkar, les calculs de prières et les récitations Adhan embarquées fonctionnent sans Internet. Les requêtes réseau sont déclenchées uniquement à votre demande :',
      bullets: [
        'Cercles Khatmah (Firebase Firestore) : authentification anonyme utilisée uniquement pour synchroniser le pseudonyme choisi et l’avancement des Juz avec les membres de votre salon.',
        'Compagnon IA (Gemini API) : sollicité uniquement lorsque vous envoyez explicitement une question coranique ou spirituelle.',
        'Flux audio Coran / Adhan : téléchargements et lectures en streaming chiffrés en HTTPS depuis des CDN islamiques fiables.',
      ],
    },
    {
      id: 'deletion-control',
      title: '4. Contrôle total et suppression des données',
      body: 'Vous gardez la maîtrise absolue de vos données à tout moment :',
      bullets: [
        'Exportation complète en JSON ou chiffrée AES-256-GCM + PBKDF2 depuis le Coffre de sécurité.',
        'Nettoyage du cache ou suppression intégrale des données locales en un geste via le Coffre de sécurité ou les paramètres Android.',
      ],
    },
  ],
};

const PRIVACY_EN: PrivacyPolicyContent = {
  title: 'Privacy Policy & Data Safety Charter — Mishkah',
  subtitle:
    'A Local-First spiritual, Qur’an, and astronomical companion. Zero ads, zero behavioral tracking, full user ownership.',
  effectiveDate: 'Last updated: November 2026 (v7.1.0)',
  badgeText: 'No Ads • Zero Tracking • AES-256 Local Vault',
  backLabel: 'Back to Mishkah',
  sections: [
    {
      id: 'local-first',
      title: '1. Local-First Data Architecture',
      body: 'Mishkah stores your spiritual logs—including Qur’an bookmarks, Khatmah tracking, personal journal entries, prayer & Qada logs, Zakat calculations, and Adhan settings—exclusively on your device via IndexedDB and localStorage. Mishkah includes zero advertising SDKs, zero analytics trackers, and never sells or brokers personal information.',
    },
    {
      id: 'device-permissions',
      title: '2. Device Permissions & On-Device Processing',
      body: 'All sensitive permissions are optional, explicitly user-triggered, and processed locally whenever possible:',
      bullets: [
        'Location (GPS): Computed strictly on-device for astronomical prayer times and Qibla bearing. Only coarsened coordinates (~1.1 km precision) are queried when resolving a city name via HTTPS; manual offline city selection requires zero location permission.',
        'Camera: Used solely on-device to render the Augmented Reality (AR) Qibla compass horizon overlay. Frames are never stored, saved to disk, or uploaded.',
        'Microphone: Activated strictly while recording inside the Tajweed Recitation Tutor; never listens in the background.',
        'Notifications, Exact Alarms & Do Not Disturb (SCHEDULE_EXACT_ALARM / DND): Used solely to deliver Adhan alerts at exact astronomical prayer times and temporarily apply Prayer Quiet Mode when explicitly enabled.',
        'Biometrics & Screen Shield (USE_BIOMETRIC / FLAG_SECURE): Delegated directly to Android OS prompts to protect your Security Vault and block screenshots if enabled.',
      ],
    },
    {
      id: 'optional-network',
      title: '3. Optional Online Features (User-Initiated HTTPS)',
      body: 'The full Mushaf text, Tafsir Muyassar, Athkar, prayer engine, and bundled Muezzin Adhan recordings work 100% offline. Network connections occur only when using online features over HTTPS:',
      bullets: [
        'Shared Khatmah Majlis (Firebase Firestore): Uses Firebase Anonymous Authentication solely to sync your chosen display nickname and Juz completion within your shared room.',
        'Tadabbur AI Companion (Gemini API): Receives only the specific reflection prompt you choose to submit.',
        'Qur’an & Streaming Audio CDNs: Used strictly when streaming or downloading recitations for offline storage.',
      ],
    },
    {
      id: 'deletion-control',
      title: '4. Data Portability & Immediate Deletion',
      body: 'You maintain complete control over your data at all times:',
      bullets: [
        'Export an unencrypted JSON snapshot or an authenticated AES-256-GCM + PBKDF2-SHA256 encrypted vault archive from the Security Vault.',
        'Clear cached audio, reset local logs, or erase all application storage immediately via the Security Vault or Android System Settings.',
      ],
    },
  ],
};

export function getPrivacyPolicy(locale: AppLocale): PrivacyPolicyContent {
  if (locale === 'ar' || locale === 'ur') return PRIVACY_AR;
  if (locale === 'fr') return PRIVACY_FR;
  return PRIVACY_EN;
}
