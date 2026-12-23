'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Eye,
  Globe,
  Layers,
  LayoutGrid,
  Megaphone,
  MoonStar,
  Palette,
  RotateCcw,
  Save,
  ShieldAlert,
  Sliders,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_SITE_CONTROL_CONFIG,
  type GlobalAdminConfig,
  type MaintenanceChecklistItem,
  type SiteControlConfig,
} from '@/lib/adminEngine';
import { APP_VERSION } from '@/lib/appVersion';

interface AdminSiteControlStudioProps {
  L: (ar: string, fr: string, en: string) => string;
  globalConfig: GlobalAdminConfig;
  setGlobalConfig: React.Dispatch<React.SetStateAction<GlobalAdminConfig>>;
  canManageConfig: boolean;
  canSendBroadcasts: boolean;
  configSaving: boolean;
  onSaveFullConfig: () => Promise<void>;
  onQuickApplyConfig: (
    updater: (prev: GlobalAdminConfig) => GlobalAdminConfig,
    successMsg: string
  ) => Promise<void>;
  onJumpToConfigStudio: () => void;
  adminRamadanPreview?: boolean;
  onToggleAdminRamadanPreview?: () => void;
}

type StudioSection = 'control' | 'announcement_templates' | 'maintenance_templates';
type AnnouncementCategory = 'all' | 'islamic' | 'release' | 'community' | 'security';

interface AnnouncementTemplateItem {
  id: string;
  category: Exclude<AnnouncementCategory, 'all'>;
  emoji: string;
  badge: string;
  durationHours: number;
  severity: GlobalAdminConfig['broadcastSeverity'];
  style: GlobalAdminConfig['broadcastStyle'];
  icon: GlobalAdminConfig['broadcastIcon'];
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
  ctaLabelAr: string;
  ctaLabelFr: string;
  ctaLabelEn: string;
  ctaAction: GlobalAdminConfig['broadcastCtaAction'];
  ctaTarget: string;
  dismissible: boolean;
  requireAcknowledge?: boolean;
}

interface MaintenanceTemplateItem {
  id: string;
  emoji: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  enable: boolean;
  modeType: GlobalAdminConfig['maintenanceModeType'];
  theme: GlobalAdminConfig['maintenanceTheme'];
  icon: GlobalAdminConfig['maintenanceIcon'];
  durationMinutes: number;
  countdownLeadMinutes?: number;
  progressPercent: number | null;
  progressLabelAr: string;
  progressLabelFr: string;
  progressLabelEn: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  messageAr: string;
  messageFr: string;
  messageEn: string;
  allowOfflineBypass: boolean;
  checklist: MaintenanceChecklistItem[];
}

const ANNOUNCEMENT_TEMPLATES: AnnouncementTemplateItem[] = [
  {
    id: 'ramadan_kareem',
    category: 'islamic',
    emoji: '🌙',
    badge: 'رمضان كريم',
    durationHours: 72,
    severity: 'celebration',
    style: 'modal_card',
    icon: 'sparkles',
    titleAr: 'مبارك عليكم شهر رمضان الكريم 🌙',
    titleFr: 'Ramadan Moubarak — Mois de Miséricorde 🌙',
    titleEn: 'Ramadan Kareem — Month of Mercy 🌙',
    bodyAr: 'نسأل الله أن يعيننا وإياكم على الصيام والقيام وتلاوة القرآن. خطط لختمتك اليومية وشارك في مجالس مِشكاة.',
    bodyFr: 'Qu’Allah accepte votre jeûne, vos prières et votre récitation. Planifiez votre Khatmah dès aujourd’hui.',
    bodyEn: 'May Allah accept your fasting, prayers, and recitation. Start your Ramadan Khatmah plan in Mishkah.',
    ctaLabelAr: 'ابدأ خطة الختمة',
    ctaLabelFr: 'Ouvrir Khatmah',
    ctaLabelEn: 'Start Khatmah',
    ctaAction: 'open_sheet',
    ctaTarget: 'khatmah',
    dismissible: true,
  },
  {
    id: 'laylatul_qadr',
    category: 'islamic',
    emoji: '✨',
    badge: 'العشر الأواخر',
    durationHours: 48,
    severity: 'celebration',
    style: 'floating_banner',
    icon: 'sparkles',
    titleAr: 'تحرّوا ليلة القدر في العشر الأواخر ✨',
    titleFr: 'Les 10 Dernières Nuits — Laylat Al-Qadr ✨',
    titleEn: 'Seek Laylatul Qadr in the Last 10 Nights ✨',
    bodyAr: '«اللهم إنك عفو تحب العفو فاعفُ عنا» — اغتنم الثلث الأخير من الليل بالتلاوة والدعاء والقيام.',
    bodyFr: '« Ô Allah, Tu es Pardonneur et Tu aimes le pardon, pardonne-moi. » Profitez de ces nuits bénies.',
    bodyEn: '“O Allah, You are Most Forgiving and love to forgive, so forgive me.” Maximize night worship & dua.',
    ctaLabelAr: 'ليالي وقيام',
    ctaLabelFr: 'Nuits bénies',
    ctaLabelEn: 'Night & Hijri',
    ctaAction: 'open_sheet',
    ctaTarget: 'night',
    dismissible: true,
  },
  {
    id: 'eid_fitr',
    category: 'islamic',
    emoji: '🎉',
    badge: 'عيد فطر مبارك',
    durationHours: 72,
    severity: 'celebration',
    style: 'modal_card',
    icon: 'gift',
    titleAr: 'عيد فطر مبارك — تقبّل الله منا ومنكم 🎉',
    titleFr: 'Aïd Al-Fitr Moubarak — TaqabbalAllahu Minna wa Minkum 🎉',
    titleEn: 'Eid Al-Fitr Mubarak — May Allah Accept From Us & You 🎉',
    bodyAr: 'كل عام وأنتم إلى الله أقرب، أعاده الله عليكم وعلى أهلكم بالخير واليمن والبركات.',
    bodyFr: 'Très belle fête de l’Aïd pleine de paix, de joie et de bénédictions pour vous et vos proches.',
    bodyEn: 'Wishing you and your loved ones a joyous, blessed Eid filled with peace and gratitude.',
    ctaLabelAr: 'أذكار وتكبيرات',
    ctaLabelFr: 'Adhkar & Takbir',
    ctaLabelEn: 'Worship & Athkar',
    ctaAction: 'open_sheet',
    ctaTarget: 'worship',
    dismissible: true,
  },
  {
    id: 'dhul_hijjah_arafah',
    category: 'islamic',
    emoji: '🕋',
    badge: 'عشر ذي الحجة',
    durationHours: 72,
    severity: 'celebration',
    style: 'floating_banner',
    icon: 'sparkles',
    titleAr: 'أعظم أيام الدنيا — عشر ذي الحجة ويوم عرفة 🕋',
    titleFr: 'Les 10 Jours de Dhul-Hijjah & Jour d’Arafah 🕋',
    titleEn: 'The Best 10 Days — Dhul-Hijjah & Day of Arafah 🕋',
    bodyAr: 'أكثروا فيها من التهليل والتكبير والتحميد، ولا تنسوا فضل صيام يوم عرفة والدعاء.',
    bodyFr: 'Multipliez le Takbir, le Tahlil et le jeûne béni du jour d’Arafah.',
    bodyEn: 'Multiply Takbir, Tahlil, Tahmid, and prepare for the blessed fast of the Day of Arafah.',
    ctaLabelAr: 'السنن والمناسك',
    ctaLabelFr: 'Sunnah & Manasik',
    ctaLabelEn: 'Sunnah & Manasik',
    ctaAction: 'open_sheet',
    ctaTarget: 'sunnah_manasik',
    dismissible: true,
  },
  {
    id: 'eid_adha',
    category: 'islamic',
    emoji: '🐑',
    badge: 'عيد أضحى مبارك',
    durationHours: 72,
    severity: 'celebration',
    style: 'modal_card',
    icon: 'gift',
    titleAr: 'عيد أضحى مبارك — كل عام وأنتم بخير 🐑',
    titleFr: 'Aïd Al-Adha Moubarak 🐑',
    titleEn: 'Eid Al-Adha Mubarak 🐑',
    bodyAr: 'تقبل الله طاعاتكم وأضاحيكم، وجعل أيامكم كلها أعياداً وطمأنينة وسكينة.',
    bodyFr: 'Qu’Allah accepte vos œuvres et répande Sa bénédiction sur vos foyers.',
    bodyEn: 'May Allah accept your deeds and fill your homes with peace, joy, and barakah.',
    ctaLabelAr: 'أذكار اليوم',
    ctaLabelFr: 'Adhkar du jour',
    ctaLabelEn: 'Daily Adhkar',
    ctaAction: 'open_sheet',
    ctaTarget: 'worship',
    dismissible: true,
  },
  {
    id: 'friday_kahf',
    category: 'islamic',
    emoji: '🕌',
    badge: 'جمعة مباركة',
    durationHours: 24,
    severity: 'success',
    style: 'floating_banner',
    icon: 'sparkles',
    titleAr: 'جمعة مباركة — نور ما بين الجمعتين 🕌',
    titleFr: 'Jumu’ah Moubarak — Sourate Al-Kahf 🕌',
    titleEn: 'Blessed Friday — Surah Al-Kahf Reminder 🕌',
    bodyAr: 'لا تنسَ قراءة سورة الكهف، الإكثار من الصلاة على النبي ﷺ، وتحري ساعة الاستجابة قبل المغرب.',
    bodyFr: 'Lisez Sourate Al-Kahf, multipliez les salawat sur le Prophète ﷺ et invoquez avant le Maghrib.',
    bodyEn: 'Read Surah Al-Kahf, send abundant salawat upon the Prophet ﷺ, and make dua before Maghrib.',
    ctaLabelAr: 'افتح المصحف',
    ctaLabelFr: 'Ouvrir le Coran',
    ctaLabelEn: 'Open Quran',
    ctaAction: 'open_sheet',
    ctaTarget: 'quran',
    dismissible: true,
  },
  {
    id: 'sunnah_fasting',
    category: 'islamic',
    emoji: '📿',
    badge: 'صيام السنة',
    durationHours: 24,
    severity: 'info',
    style: 'top_ticker',
    icon: 'bell',
    titleAr: 'تذكير بصيام السنة (الأيام البيض / الاثنين والخميس)',
    titleFr: 'Rappel du jeûne surérogatoire (Jours Blancs / Lun-Jeu)',
    titleEn: 'Sunnah Fasting Reminder (White Days / Mon-Thu)',
    bodyAr: '«من صام يوماً في سبيل الله باعد الله وجهه عن النار سبعين خريفاً» — انوِ الصيام وذكّر أحبابك.',
    bodyFr: 'Une journée de jeûne sincère rapproche du Paradis. Préparez votre intention dès ce soir.',
    bodyEn: 'Renew your intention for voluntary Sunnah fasting and share the reward with loved ones.',
    ctaLabelAr: 'التقويم الهجري',
    ctaLabelFr: 'Calendrier Hijri',
    ctaLabelEn: 'Hijri Calendar',
    ctaAction: 'open_sheet',
    ctaTarget: 'night',
    dismissible: true,
  },
  {
    id: 'new_release',
    category: 'release',
    emoji: '🚀',
    badge: `إصدار v${APP_VERSION}`,
    durationHours: 96,
    severity: 'success',
    style: 'floating_banner',
    icon: 'gift',
    titleAr: `تحديث مِشكاة الجديد v${APP_VERSION} متاح الآن! 🚀`,
    titleFr: `Nouvelle mise à jour Mishkah v${APP_VERSION} disponible ! 🚀`,
    titleEn: `Mishkah v${APP_VERSION} Is Live Now! 🚀`,
    bodyAr: 'تحسينات كبيرة في العدسة السائلة، امتلاء السائل عند ختم التسبيح، سرعة أعلى وميزات متقدمة.',
    bodyFr: 'Améliorations majeures de la lentille liquide, remplissage complet du Tasbih et performances accrues.',
    bodyEn: 'Major Liquid Glass upgrades, full tasbih lens fill, faster rendering, and enhanced worship tools.',
    ctaLabelAr: 'تحديث الآن',
    ctaLabelFr: 'Mettre à jour',
    ctaLabelEn: 'Update Now',
    ctaAction: 'open_sheet',
    ctaTarget: 'updates',
    dismissible: true,
  },
  {
    id: 'salawat_istighfar_wave',
    category: 'community',
    emoji: '🤲',
    badge: 'حملة ذكر',
    durationHours: 24,
    severity: 'celebration',
    style: 'top_ticker',
    icon: 'flame',
    titleAr: 'حملة مليون صلاة على النبي ﷺ واستغفار 🤲',
    titleFr: 'Campagne Collective de Salawat & Istighfar 🤲',
    titleEn: 'Global Salawat & Istighfar Campaign 🤲',
    bodyAr: 'اضغط على العدسة السائلة في الشاشة الرئيسية وشاركنا في إحياء القلوب بالصلاة على الحبيب ﷺ.',
    bodyFr: 'Touchez la lentille liquide sur l’accueil pour participer au dhikr collectif.',
    bodyEn: 'Tap the central Liquid Lens to join our community in sending salawat upon the Prophet ﷺ.',
    ctaLabelAr: '',
    ctaLabelFr: '',
    ctaLabelEn: '',
    ctaAction: 'none',
    ctaTarget: '',
    dismissible: true,
  },
  {
    id: 'security_vault_alert',
    category: 'security',
    emoji: '🛡️',
    badge: 'أمان وخصوصية',
    durationHours: 48,
    severity: 'warning',
    style: 'floating_banner',
    icon: 'shield',
    titleAr: 'تذكير أمني: فعّل النسخ الاحتياطي المشفر لبياناتك 🛡️',
    titleFr: 'Sécurité : Activez votre coffre chiffré cloud 🛡️',
    titleEn: 'Security Tip: Enable Encrypted Cloud Vault Backup 🛡️',
    bodyAr: 'احمِ سجل ختمتك وصلواتك وأذكارك بتشفير AES-256 عبر خزنة الأمان والمزامنة السحابية.',
    bodyFr: 'Protégez votre progression avec le chiffrement AES-256 dans le Coffre Sécurité.',
    bodyEn: 'Protect your khatmah, streaks, and notes with AES-256 encryption in the Security Vault.',
    ctaLabelAr: 'خزنة الأمان',
    ctaLabelFr: 'Ouvrir Coffre',
    ctaLabelEn: 'Security Vault',
    ctaAction: 'open_sheet',
    ctaTarget: 'security',
    dismissible: true,
  },
  {
    id: 'critical_action_notice',
    category: 'security',
    emoji: '⚠️',
    badge: 'إشعار هام',
    durationHours: 24,
    severity: 'critical',
    style: 'modal_card',
    icon: 'shield',
    titleAr: 'إشعار إداري هام لمستخدمي مِشكاة ⚠️',
    titleFr: 'Avis Administratif Important — Mishkah ⚠️',
    titleEn: 'Important Service Notice — Mishkah ⚠️',
    bodyAr: 'يرجى تحديث التطبيق لأحدث إصدار لضمان استمرار المزامنة السحابية ومجالس الختمة بأعلى استقرار وأمان.',
    bodyFr: 'Veuillez installer la dernière version pour garantir la stabilité et la sécurité de vos données.',
    bodyEn: 'Please update to the latest release to maintain uninterrupted cloud sync and maximum security.',
    ctaLabelAr: 'مركز التحديثات',
    ctaLabelFr: 'Mises à jour',
    ctaLabelEn: 'Updates Center',
    ctaAction: 'open_sheet',
    ctaTarget: 'updates',
    dismissible: true,
    requireAcknowledge: true,
  },
];

const MAINTENANCE_TEMPLATES: MaintenanceTemplateItem[] = [
  {
    id: 'scheduled_cloud_upgrade',
    emoji: '🛠️',
    labelAr: 'ترقية سحابية مجدولة (قفل كامل)',
    labelFr: 'Mise à niveau Cloud (Verrouillage)',
    labelEn: 'Scheduled Cloud Upgrade (Full Lock)',
    descAr: 'شاشة صيانة ذهبية مع قائمة خطوات حية وعد تنازلي 30 دقيقة.',
    descFr: 'Écran doré avec checklist en direct et compte à rebours 30m.',
    descEn: 'Gold screen with live 3-step checklist & 30-min countdown.',
    enable: true,
    modeType: 'full_lock',
    theme: 'amber_gold',
    icon: 'wrench',
    durationMinutes: 30,
    progressPercent: 45,
    progressLabelAr: 'ترقية خوادم المزامنة السحابية...',
    progressLabelFr: 'Mise à niveau des serveurs cloud...',
    progressLabelEn: 'Upgrading cloud sync infrastructure...',
    titleAr: 'صيانة مجدولة وترقية السحابة — مِشكاة',
    titleFr: 'Maintenance & Mise à Niveau — Mishkah',
    titleEn: 'Scheduled Cloud Upgrade — Mishkah',
    messageAr: 'نعمل حالياً على ترقية خوادم المزامنة لتقديم سرعة واستقرار أعلى. سنعود خلال دقائق بإذن الله.',
    messageFr: 'Nous améliorons nos serveurs cloud pour plus de rapidité et de stabilité. Retour imminent.',
    messageEn: 'We are upgrading our cloud sync infrastructure for higher speed and reliability.',
    allowOfflineBypass: true,
    checklist: [
      { id: 'c1', labelAr: 'تأمين النسخ الاحتياطية السحابية', labelEn: 'Cloud backups verified', labelFr: 'Sauvegardes vérifiées', status: 'done' },
      { id: 'c2', labelAr: 'تحديث قواعد الأمان والأداء', labelEn: 'Applying performance patches', labelFr: 'Déploiement des correctifs', status: 'in_progress' },
      { id: 'c3', labelAr: 'التحقق النهائي وإعادة الفتح', labelEn: 'Final verification & reopen', labelFr: 'Vérification finale', status: 'pending' },
    ],
  },
  {
    id: 'graceful_15m_countdown',
    emoji: '⏳',
    labelAr: 'عد تنازلي لطيف قبل الصيانة (15 دقيقة)',
    labelFr: 'Compte à rebours 15 min avant coupure',
    labelEn: 'Graceful 15-Min Pre-Maintenance Countdown',
    descAr: 'يُمهل المستخدمين 15 دقيقة لإنهاء قراءتهم قبل بدء الصيانة تلقائياً.',
    descFr: 'Avertit les utilisateurs 15 min avant le début automatique.',
    descEn: 'Gives users a 15-minute warning before automatic maintenance.',
    enable: false,
    modeType: 'graceful_countdown',
    theme: 'indigo_cosmic',
    icon: 'clock',
    durationMinutes: 45,
    countdownLeadMinutes: 15,
    progressPercent: 10,
    progressLabelAr: 'تبدأ الصيانة المجدولة بعد قليل...',
    progressLabelFr: 'Début de la maintenance imminent...',
    progressLabelEn: 'Scheduled maintenance starting shortly...',
    titleAr: 'تنبيه: صيانة مجدولة خلال 15 دقيقة',
    titleFr: 'Préavis : Maintenance dans 15 minutes',
    titleEn: 'Notice: Scheduled Maintenance in 15 Minutes',
    messageAr: 'ستبدأ صيانة سريعة لتحسين الخدمة خلال 15 دقيقة. يرجى حفظ وردك أو خزنتك قبل البدء.',
    messageFr: 'Une courte maintenance démarrera dans 15 minutes. Pensez à sauvegarder votre progression.',
    messageEn: 'A brief maintenance window starts in 15 minutes. Please finish saving your progress.',
    allowOfflineBypass: true,
    checklist: [
      { id: 'g1', labelAr: 'إشعار المستخدمين المتصلين', labelEn: 'Notifying active users', labelFr: 'Notification des utilisateurs', status: 'done' },
      { id: 'g2', labelAr: 'تطبيق التحديث السحابي', labelEn: 'Applying cloud update', labelFr: 'Mise à jour cloud', status: 'pending' },
    ],
  },
  {
    id: 'soft_readonly_banner',
    emoji: '📢',
    labelAr: 'شريط تنبيه صيانة غير معطّل',
    labelFr: 'Bannière préventive sans blocage',
    labelEn: 'Non-Blocking Read-Only Maintenance Banner',
    descAr: 'يسمح بالتصفح والقراءة كالمعتاد مع شريط علوي أنيق للتنبيه.',
    descFr: 'Permet l’utilisation normale avec une bannière informative.',
    descEn: 'Keeps the entire app usable while showing a serene top banner.',
    enable: true,
    modeType: 'read_only_banner',
    theme: 'emerald_serenity',
    icon: 'sparkles',
    durationMinutes: 60,
    progressPercent: 60,
    progressLabelAr: 'تحسينات خلفية جارية بدون توقف...',
    progressLabelFr: 'Optimisations en arrière-plan...',
    progressLabelEn: 'Background optimizations in progress...',
    titleAr: 'تحسينات خلفية جارية — التطبيق يعمل بشكل طبيعي',
    titleFr: 'Optimisations en cours — Application disponible',
    titleEn: 'Background Maintenance — App Fully Usable',
    messageAr: 'نجري تحسينات خفيفة على الخوادم؛ المصحف والأذكار ومواقيت الصلاة تعمل بالكامل دون انقطاع.',
    messageFr: 'Des optimisations légères sont en cours ; toutes vos fonctionnalités locales restent disponibles.',
    messageEn: 'Light server tuning is underway; Quran, prayer times, and adhkar continue uninterrupted.',
    allowOfflineBypass: true,
    checklist: [],
  },
  {
    id: 'emergency_lockdown',
    emoji: '🚨',
    labelAr: 'إغلاق طوارئ أمني فوري',
    labelFr: 'Verrouillage d’Urgence Sécurité',
    labelEn: 'Emergency Security Hard Lockdown',
    descAr: 'قفل فوري باللون القرمزي مع منع التجاوز أوفلاين، مفتوح للمشرفين فقط.',
    descFr: 'Blocage immédiat cramoisi, réservé aux administrateurs.',
    descEn: 'Immediate crimson lock (no offline bypass), admins exempt.',
    enable: true,
    modeType: 'full_lock',
    theme: 'crimson_emergency',
    icon: 'alert',
    durationMinutes: 60,
    progressPercent: 25,
    progressLabelAr: 'فحص وتأمين المنظومة الأمنية...',
    progressLabelFr: 'Sécurisation d’urgence en cours...',
    progressLabelEn: 'Securing infrastructure...',
    titleAr: 'إغلاق أمني مؤقت — مِشكاة',
    titleFr: 'Verrouillage de Sécurité Temporaire — Mishkah',
    titleEn: 'Temporary Security Maintenance — Mishkah',
    messageAr: 'تم تفعيل وضع الحماية الطارئ مؤقتاً للتحقق من سلامة الخدمة وحماية بيانات المستخدمين. سنعود فور انتهاء الفحص.',
    messageFr: 'Mode de protection activé temporairement pour garantir la sécurité de vos données.',
    messageEn: 'Emergency protection mode is active while we verify service integrity. We will return shortly.',
    allowOfflineBypass: false,
    checklist: [
      { id: 'e1', labelAr: 'تفعيل درع الحماية الفوري', labelEn: 'Emergency shield engaged', labelFr: 'Bouclier activé', status: 'done' },
      { id: 'e2', labelAr: 'تدقيق السجلات والصلاحيات', labelEn: 'Auditing sessions & policies', labelFr: 'Audit des sessions', status: 'in_progress' },
      { id: 'e3', labelAr: 'إعادة التشغيل الآمن', labelEn: 'Safe service restoration', labelFr: 'Restauration sécurisée', status: 'pending' },
    ],
  },
  {
    id: 'database_migration',
    emoji: '🗄️',
    labelAr: 'ترحيل قواعد البيانات السحابية',
    labelFr: 'Migration Base de Données',
    labelEn: 'Database Migration Window',
    descAr: 'مناسب لتحديث الفهارس وقواعد Firestore مع 4 خطوات متابعة.',
    descFr: 'Idéal pour les migrations Firestore avec suivi en 4 étapes.',
    descEn: 'Tailored for Firestore schema & index updates with 4-step tracker.',
    enable: true,
    modeType: 'full_lock',
    theme: 'indigo_cosmic',
    icon: 'shield',
    durationMinutes: 40,
    progressPercent: 55,
    progressLabelAr: 'فهرسة وتحديث قواعد البيانات...',
    progressLabelFr: 'Indexation et migration des données...',
    progressLabelEn: 'Indexing & migrating cloud collections...',
    titleAr: 'تحديث قواعد البيانات السحابية',
    titleFr: 'Migration des Données Cloud',
    titleEn: 'Cloud Database Upgrade',
    messageAr: 'نقوم بتحديث فهارس الملفات السحابية لتسريع الاستجابة الفورية.',
    messageFr: 'Nous mettons à jour les index cloud pour une synchronisation instantanée.',
    messageEn: 'Updating cloud profile indexes for faster real-time synchronization.',
    allowOfflineBypass: true,
    checklist: [
      { id: 'd1', labelAr: 'أخذ لقطة احتياطية كاملة', labelEn: 'Full snapshot captured', labelFr: 'Instantané capturé', status: 'done' },
      { id: 'd2', labelAr: 'تحديث قواعد الحماية Firestore', labelEn: 'Firestore rules deployed', labelFr: 'Règles Firestore déployées', status: 'done' },
      { id: 'd3', labelAr: 'إعادة بناء الفهارس السريعة', labelEn: 'Rebuilding fast indexes', labelFr: 'Reconstruction des index', status: 'in_progress' },
      { id: 'd4', labelAr: 'اختبار الاستجابة وفتح البوابة', labelEn: 'Latency check & reopen', labelFr: 'Test de latence & ouverture', status: 'pending' },
    ],
  },
  {
    id: 'ramadan_peak_prep',
    emoji: '🌙',
    labelAr: 'تهيئة الخوادم لذروة رمضان',
    labelFr: 'Préparation Pic de Charge Ramadan',
    labelEn: 'Ramadan Peak-Load Scaling Notice',
    descAr: 'شريط ذهبي هادئ يطمئن المستخدمين أثناء توسعة السعة الاستيعابية.',
    descFr: 'Bannière dorée pendant l’augmentation de capacité.',
    descEn: 'Warm gold banner while scaling capacity for peak worship hours.',
    enable: true,
    modeType: 'read_only_banner',
    theme: 'amber_gold',
    icon: 'sparkles',
    durationMinutes: 45,
    progressPercent: 75,
    progressLabelAr: 'توسيع السعة السحابية لموسم رمضان...',
    progressLabelFr: 'Extension de capacité pour Ramadan...',
    progressLabelEn: 'Scaling cloud capacity for Ramadan peak...',
    titleAr: 'تهيئة خوادم مِشكاة لذروة شهر رمضان المبارك 🌙',
    titleFr: 'Préparation des serveurs pour le mois de Ramadan 🌙',
    titleEn: 'Scaling Mishkah Cloud for Ramadan Peak 🌙',
    messageAr: 'نوسّع الآن قدرات الخادم لاستقبال ملايين التسبيحات وجلسات التلاوة بسلاسة تامة.',
    messageFr: 'Nous augmentons la capacité cloud pour accueillir vos sessions sans latence.',
    messageEn: 'Expanding cloud throughput so your tasbih and recitation sessions stay silky smooth.',
    allowOfflineBypass: true,
    checklist: [],
  },
  {
    id: 'ai_service_maintenance',
    emoji: '🤖',
    labelAr: 'صيانة مؤقتة للمساعد الذكي فقط',
    labelFr: 'Maintenance Assistant IA uniquement',
    labelEn: 'AI Companion Maintenance Banner',
    descAr: 'يُظهر شريطاً لطيفاً دون قفل المصحف أو المواقيت أو التسبيح.',
    descFr: 'Bannière douce sans bloquer le Coran ni les prières.',
    descEn: 'Soft notice while keeping Quran, prayers, and tasbih open.',
    enable: true,
    modeType: 'read_only_banner',
    theme: 'indigo_cosmic',
    icon: 'wrench',
    durationMinutes: 30,
    progressPercent: 50,
    progressLabelAr: 'تحديث نموذج رفيق مِشكاة الذكي...',
    progressLabelFr: 'Mise à jour du Compagnon IA...',
    progressLabelEn: 'Refreshing AI Companion endpoints...',
    titleAr: 'تحديث سريع لرفيق مِشكاة الذكي',
    titleFr: 'Mise à jour rapide du Compagnon IA',
    titleEn: 'Quick AI Companion Refresh',
    messageAr: 'قد يتوقف المساعد الذكي لدقائق معدودة أثناء الترقية، بينما تعمل بقية أقسام التطبيق بالكامل.',
    messageFr: 'Le Compagnon IA est en cours de mise à jour ; toutes les autres sections restent actives.',
    messageEn: 'AI Companion is refreshing briefly; all other Mishkah features remain 100% online.',
    allowOfflineBypass: true,
    checklist: [],
  },
  {
    id: 'all_clear_recovery',
    emoji: '✅',
    labelAr: 'إنهاء الصيانة واستعادة الوضع الطبيعي',
    labelFr: 'Fin de Maintenance & Retour Normal',
    labelEn: 'All-Clear Recovery (Disable Maintenance)',
    descAr: 'يوقف بوابة الصيانة فوراً ويعيد تفعيل جميع خدمات التطبيق.',
    descFr: 'Désactive immédiatement la maintenance et rétablit tout.',
    descEn: 'Immediately disables maintenance mode and restores full access.',
    enable: false,
    modeType: 'full_lock',
    theme: 'emerald_serenity',
    icon: 'shield',
    durationMinutes: 0,
    progressPercent: 100,
    progressLabelAr: 'اكتملت الصيانة بنجاح ✓',
    progressLabelFr: 'Maintenance terminée ✓',
    progressLabelEn: 'Maintenance completed ✓',
    titleAr: 'اكتملت الصيانة — أهلاً بكم مجدداً',
    titleFr: 'Maintenance terminée — Bon retour',
    titleEn: 'All Systems Operational',
    messageAr: 'تمت الصيانة بنجاح وعادت جميع خدمات مِشكاة للعمل بكامل طاقتها.',
    messageFr: 'Tous les services Mishkah sont de nouveau pleinement opérationnels.',
    messageEn: 'All Mishkah services are back online at full capacity.',
    allowOfflineBypass: true,
    checklist: [],
  },
];

const SEASONAL_BADGE_PRESETS = [
  '🌙 رمضان كريم',
  '✨ العشر الأواخر',
  '🕌 جمعة مباركة',
  '🕋 عشر ذي الحجة',
  '🎉 عيد مبارك',
  '📖 موسم الختمة',
];

export const AdminSiteControlStudio = React.memo(function AdminSiteControlStudio({
  L,
  globalConfig,
  setGlobalConfig,
  canManageConfig,
  canSendBroadcasts,
  configSaving,
  onSaveFullConfig,
  onQuickApplyConfig,
  onJumpToConfigStudio,
  adminRamadanPreview = false,
  onToggleAdminRamadanPreview,
}: AdminSiteControlStudioProps) {
  const [section, setSection] = useState<StudioSection>('control');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('all');

  const sc: SiteControlConfig = globalConfig.siteControl || DEFAULT_SITE_CONTROL_CONFIG;

  const updateSiteControl = (patch: Partial<SiteControlConfig>) => {
    setGlobalConfig((prev) => ({
      ...prev,
      siteControl: {
        ...(prev.siteControl || DEFAULT_SITE_CONTROL_CONFIG),
        ...patch,
      },
    }));
  };

  const filteredAnnouncements = useMemo(
    () =>
      annCategory === 'all'
        ? ANNOUNCEMENT_TEMPLATES
        : ANNOUNCEMENT_TEMPLATES.filter((t) => t.category === annCategory),
    [annCategory]
  );

  const buildAnnouncementPatch = (tpl: AnnouncementTemplateItem) => (prev: GlobalAdminConfig): GlobalAdminConfig => ({
    ...prev,
    broadcastEnabled: true,
    broadcastId: `tpl-${tpl.id}-${Date.now()}`,
    broadcastSeverity: tpl.severity,
    broadcastStyle: tpl.style,
    broadcastIcon: tpl.icon,
    broadcastBadgeText: tpl.badge,
    broadcastTitle: tpl.titleAr,
    broadcastBody: tpl.bodyAr,
    broadcastTitleAr: tpl.titleAr,
    broadcastTitleFr: tpl.titleFr,
    broadcastTitleEn: tpl.titleEn,
    broadcastBodyAr: tpl.bodyAr,
    broadcastBodyFr: tpl.bodyFr,
    broadcastBodyEn: tpl.bodyEn,
    broadcastCtaLabelAr: tpl.ctaLabelAr,
    broadcastCtaLabelFr: tpl.ctaLabelFr,
    broadcastCtaLabelEn: tpl.ctaLabelEn,
    broadcastCtaAction: tpl.ctaAction,
    broadcastCtaTarget: tpl.ctaTarget,
    broadcastStartAt: null,
    broadcastExpiresAt: Date.now() + tpl.durationHours * 3600 * 1000,
    broadcastDismissible: tpl.dismissible,
    broadcastRequireAcknowledge: Boolean(tpl.requireAcknowledge),
  });

  const buildMaintenancePatch = (tpl: MaintenanceTemplateItem) => (prev: GlobalAdminConfig): GlobalAdminConfig => {
    const now = Date.now();
    const startAt = tpl.countdownLeadMinutes ? now + tpl.countdownLeadMinutes * 60_000 : null;
    const endAt = tpl.enable && tpl.durationMinutes > 0
      ? (startAt ?? now) + tpl.durationMinutes * 60_000
      : null;

    return {
      ...prev,
      maintenanceMode: tpl.enable,
      maintenanceModeType: tpl.modeType,
      maintenanceTheme: tpl.theme,
      maintenanceIcon: tpl.icon,
      maintenanceTitleAr: tpl.titleAr,
      maintenanceTitleFr: tpl.titleFr,
      maintenanceTitleEn: tpl.titleEn,
      maintenanceMessageAr: tpl.messageAr,
      maintenanceMessageFr: tpl.messageFr,
      maintenanceMessageEn: tpl.messageEn,
      maintenanceScheduledStartAt: startAt,
      maintenanceEstimatedEndAt: endAt,
      maintenanceProgressPercent: tpl.progressPercent,
      maintenanceProgressLabelAr: tpl.progressLabelAr,
      maintenanceProgressLabelFr: tpl.progressLabelFr,
      maintenanceProgressLabelEn: tpl.progressLabelEn,
      maintenanceAllowOfflineBypass: tpl.allowOfflineBypass,
      maintenanceChecklist: tpl.checklist,
    };
  };

  const MODULE_SWITCHES: Array<{
    key: keyof SiteControlConfig;
    label: string;
    desc: string;
  }> = [
    { key: 'quranEnabled', label: L('المصحف الشريف', 'Coran', 'Quran Mushaf'), desc: L('فتح وقراءة المصحف', 'Lecture du Coran', 'Mushaf reader') },
    { key: 'hifzEnabled', label: L('الحفظ والمراجعة', 'Hifz SM-2', 'Hifz Studio'), desc: L('استوديو الحفظ والمتشابهات', 'Studio de mémorisation', 'Memorization studio') },
    { key: 'khatmahEnabled', label: L('مخطط الختمة', 'Plan Khatmah', 'Khatmah Planner'), desc: L('متابعة الختمة اليومية', 'Suivi Khatmah', 'Daily Khatmah') },
    { key: 'qiblaEnabled', label: L('بوصلة القبلة AR', 'Qibla AR', 'AR Qibla'), desc: L('تحديد اتجاه القبلة', 'Boussole Qibla', 'Qibla compass') },
    { key: 'worshipEnabled', label: L('العبادات والأذكار', 'Adoration', 'Worship & Athkar'), desc: L('الأذكار وحصن المسلم', 'Adhkar & Hisn', 'Athkar & companion') },
    { key: 'muezzinEnabled', label: L('المؤذن والمواقيت', 'Muezzin', 'Muezzin & Adhan'), desc: L('إعدادات الأذان والحساب', 'Réglages Adhan', 'Adhan & calculation') },
    { key: 'sunnahEnabled', label: L('السنن والمناسك', 'Sunnah', 'Sunnah & Manasik'), desc: L('مكتبة الأحاديث والمناسك', 'Hadiths & Manasik', 'Hadith & rituals') },
    { key: 'insightsEnabled', label: L('الإحصائيات والإرث', 'Statistiques', 'Insights & Legacy'), desc: L('التحليلات والزكاة والمواريث', 'Stats, Zakat & Mirath', 'Analytics & Mirath') },
    { key: 'nightHijriEnabled', label: L('الليالي والهجري', 'Nuits & Hijri', 'Night & Hijri'), desc: L('الثلث الأخير والتقويم', 'Tiers de nuit & Hijri', 'Night & Hijri calendar') },
    { key: 'backdropStudioEnabled', label: L('استوديو الخلفيات', 'Fonds d’écran', 'Backdrop Studio'), desc: L('تخصيص الخلفية والزجاج', 'Personnalisation fond', 'Custom backgrounds') },
    { key: 'googleSyncEnabled', label: L('المزامنة السحابية', 'Synchro Google', 'Cloud Sync'), desc: L('تسجيل Google والمزامنة', 'Compte Google & Sync', 'Google cloud sync') },
    { key: 'spotlightEnabled', label: L('البحث الشامل', 'Spotlight', 'Global Spotlight'), desc: L('محرك البحث السريع', 'Recherche globale', 'Quick spotlight search') },
    { key: 'tasbihEnabled', label: L('التسبيح بالعدسة', 'Tasbih Lentille', 'Lens Tasbih'), desc: L('التفاعل مع العدسة الوسطى', 'Compteur central', 'Central lens counter') },
    { key: 'showBottomDock', label: L('الشريط السفلي', 'Barre Dock', 'Bottom Dock'), desc: L('إظهار شريط التنقل السفلي', 'Afficher le dock', 'Show bottom navigation') },
    { key: 'showDailyReflection', label: L('بطاقة التأمل اليومي', 'Réflexion Jour', 'Daily Reflection'), desc: L('بطاقة الحكمة في الرئيسية', 'Carte réflexion', 'Home reflection card') },
    { key: 'showPrayerStrip', label: L('شريط المواقيت', 'Barre Prières', 'Prayer Strip'), desc: L('عرض أوقات الصلاة اليومية', 'Afficher horaires', 'Daily prayer times bar') },
  ];

  const enabledModulesCount = MODULE_SWITCHES.filter((m) => Boolean(sc[m.key])).length;

  return (
    <div className="space-y-5">
      {/* Top Studio Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2 rounded-2xl bg-slate-950/65 border border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['control', Globe, L('التحكم الشامل بالموقع', 'Contrôle Total du Site', 'Full Site Control')],
              ['announcement_templates', Megaphone, L(`قوالب الإعلانات (${ANNOUNCEMENT_TEMPLATES.length})`, `Modèles Annonces (${ANNOUNCEMENT_TEMPLATES.length})`, `Announcement Templates (${ANNOUNCEMENT_TEMPLATES.length})`)],
              ['maintenance_templates', Wrench, L(`قوالب الصيانة (${MAINTENANCE_TEMPLATES.length})`, `Modèles Maintenance (${MAINTENANCE_TEMPLATES.length})`, `Maintenance Templates (${MAINTENANCE_TEMPLATES.length})`)],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition ${
                section === id
                  ? 'bg-gradient-to-r from-amber-400/25 via-emerald-400/15 to-sky-400/20 border border-amber-300/45 text-white shadow'
                  : 'text-white/65 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {section === 'control' && canManageConfig && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={configSaving}
              onClick={() => updateSiteControl({ ...DEFAULT_SITE_CONTROL_CONFIG })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-bold text-white/80 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {L('افتراضي', 'Défaut', 'Reset')}
            </button>
            <button
              type="button"
              disabled={configSaving}
              onClick={() => void onSaveFullConfig()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500/30 to-teal-500/30 hover:from-emerald-500/40 hover:to-teal-500/40 border border-emerald-300/45 text-xs font-black text-emerald-50 shadow-lg transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {configSaving
                ? L('جاري النشر...', 'Publication...', 'Publishing...')
                : L('حفظ ونشر التحكم الشامل', 'Publier sur tout le site', 'Save & Publish Live')}
            </button>
          </div>
        )}
      </div>

      {/* ==================== SECTION 1: FULL SITE CONTROL ==================== */}
      {section === 'control' && (
        <div className="space-y-5">
          {/* 1.0 Ramadan Mega Edition Command Card (Dormant by default — Admin Activation Only) */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-amber-500/15 via-slate-950/75 to-emerald-500/10 border border-amber-300/35 shadow-lg space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <h3 className="text-sm sm:text-base font-black text-amber-100 flex items-center gap-2">
                  <MoonStar className="w-4 h-4 text-amber-300" />
                  {L('مركز قيادة نسخة رمضان الضخمة', 'Centre Édition Ramadan Géante', 'Ramadan Mega Edition Command Center')}
                </h3>
                <p className="text-[11px] text-white/65">
                  {L(
                    'النسخة متوقفة تماماً لدى المستخدمين افتراضياً ولا تظهر إلا عند تفعيلها من هنا. يمكنك معاينتها محلياً قبل النشر للجميع.',
                    'Désactivée par défaut pour tous les utilisateurs. Activez-la globalement ici ou testez en aperçu admin.',
                    'Strictly dormant for users by default. Activate globally here or test privately with Admin Preview.'
                  )}
                </p>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-[11px] font-black border whitespace-nowrap ${
                  sc.ramadanModeOverride === 'force_on'
                    ? 'bg-emerald-500/20 border-emerald-300/50 text-emerald-100'
                    : adminRamadanPreview
                      ? 'bg-rose-500/20 border-rose-300/50 text-rose-100'
                      : 'bg-white/10 border-white/15 text-white/75'
                }`}
              >
                {sc.ramadanModeOverride === 'force_on'
                  ? L('🟢 مُفعّلة للجميع (LIVE)', '🟢 ACTIVE POUR TOUS', '🟢 LIVE FOR ALL USERS')
                  : adminRamadanPreview
                    ? L('👁 معاينة المدير فقط', '👁 Aperçu Admin seul', '👁 Admin Preview Only')
                    : L('⚪ متوقفة حالياً', '⚪ En veille', '⚪ Dormant (Off)')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                disabled={!canManageConfig || configSaving}
                onClick={() =>
                  void onQuickApplyConfig(
                    (prev) => ({
                      ...prev,
                      siteControl: {
                        ...(prev.siteControl || DEFAULT_SITE_CONTROL_CONFIG),
                        ramadanModeOverride: 'force_on',
                        seasonalBadgeText: '🌙 رمضان كريم',
                        accentColorOverride: 'gold',
                        featuredDhikrAr: 'اللهم إنك عفو تحب العفو فاعفُ عنا',
                        featuredDhikrTarget: 33,
                      },
                    }),
                    L('تم تفعيل نسخة رمضان الضخمة لجميع المستخدمين 🌙', 'Édition Ramadan activée pour tous 🌙', 'Ramadan Mega Edition is now LIVE for all users 🌙')
                  )
                }
                className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/35 to-yellow-500/25 hover:from-amber-500/45 hover:to-yellow-500/35 border border-amber-300/55 text-amber-50 font-black transition disabled:opacity-50"
              >
                🌙 {L('تفعيل نسخة رمضان للجميع', 'Activer pour tous', 'Launch Ramadan (All)')}
              </button>

              <button
                type="button"
                disabled={!canManageConfig || configSaving}
                onClick={() =>
                  void onQuickApplyConfig(
                    (prev) => ({
                      ...prev,
                      siteControl: {
                        ...(prev.siteControl || DEFAULT_SITE_CONTROL_CONFIG),
                        ramadanModeOverride: 'force_on',
                        seasonalBadgeText: '✨ العشر الأواخر',
                        accentColorOverride: 'gold',
                        featuredDhikrAr: 'اللهم إنك عفو كريم تحب العفو فاعفُ عنا',
                        featuredDhikrTarget: 100,
                      },
                    }),
                    L('تم تفعيل وضع العشر الأواخر وليلة القدر ✨', 'Mode 10 dernières nuits activé ✨', 'Last 10 Nights / Al-Qadr mode LIVE ✨')
                  )
                }
                className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-violet-500/30 to-amber-500/25 hover:from-violet-500/40 hover:to-amber-500/35 border border-violet-300/50 text-violet-50 font-black transition disabled:opacity-50"
              >
                ✨ {L('وضع العشر الأواخر', '10 Dernières Nuits', 'Last 10 Nights Mode')}
              </button>

              <button
                type="button"
                disabled={!canManageConfig || configSaving}
                onClick={() =>
                  void onQuickApplyConfig(
                    (prev) => ({
                      ...prev,
                      siteControl: {
                        ...(prev.siteControl || DEFAULT_SITE_CONTROL_CONFIG),
                        ramadanModeOverride: 'auto',
                        seasonalBadgeText: '',
                        accentColorOverride: '',
                        featuredDhikrAr: '',
                      },
                    }),
                    L('تم إيقاف نسخة رمضان والعودة للوضع العادي', 'Édition Ramadan désactivée', 'Ramadan Edition disabled & reset to dormant')
                  )
                }
                className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-white/15 hover:border-rose-300/40 text-white/90 font-bold transition disabled:opacity-50"
              >
                ⏸ {L('إيقاف والعودة للعادي', 'Désactiver (Normal)', 'Disable / Reset')}
              </button>

              {onToggleAdminRamadanPreview && (
                <button
                  type="button"
                  onClick={onToggleAdminRamadanPreview}
                  className={`px-3.5 py-2.5 rounded-xl border font-black transition inline-flex items-center justify-center gap-1.5 ${
                    adminRamadanPreview
                      ? 'bg-rose-500/25 border-rose-300/55 text-rose-50'
                      : 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-300/40 text-sky-100'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {adminRamadanPreview
                    ? L('إيقاف المعاينة المحلية', 'Stopper l’aperçu', 'Stop Admin Preview')
                    : L('معاينة للمدير فقط', 'Aperçu Admin seul', 'Admin-Only Preview')}
                </button>
              )}
            </div>
          </div>

          {/* 1A. Branding, Seasonal Identity & Live Visual Atmosphere */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Branding & Seasonal Identity */}
            <div className="lg:col-span-7 rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  {L('الهوية والعلامة التجارية والشارة الموسمية الحية', 'Identité, Titre & Badge Saisonnier', 'Live Branding & Seasonal Identity')}
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-200 font-bold">
                  Real-time CMS
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('اسم الموقع (عربي)', 'Titre (AR)', 'Brand Title (AR)')}</span>
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    value={sc.brandTitleAr}
                    onChange={(e) => updateSiteControl({ brandTitleAr: e.target.value })}
                    placeholder="مِشكاة"
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('اسم الموقع (فرنسي)', 'Titre (FR)', 'Brand Title (FR)')}</span>
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    value={sc.brandTitleFr}
                    onChange={(e) => updateSiteControl({ brandTitleFr: e.target.value })}
                    placeholder="Mishkah"
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('اسم الموقع (إنجليزي)', 'Titre (EN)', 'Brand Title (EN)')}</span>
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    value={sc.brandTitleEn}
                    onChange={(e) => updateSiteControl({ brandTitleEn: e.target.value })}
                    placeholder="Mishkah"
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="block space-y-1">
                  <span className="text-white/70 font-semibold">{L('الشارة الموسمية المتوهجة أعلى الموقع', 'Badge Saisonnier en En-tête', 'Glowing Seasonal Header Badge')}</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      disabled={!canManageConfig}
                      value={sc.seasonalBadgeText}
                      onChange={(e) => updateSiteControl({ seasonalBadgeText: e.target.value })}
                      placeholder={L('مثال: 🌙 رمضان كريم (اتركه فارغاً للإخفاء)', 'Ex: 🌙 Ramadan Moubarak', 'e.g. 🌙 Ramadan Kareem (blank to hide)')}
                      className="flex-1 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                    />
                    {sc.seasonalBadgeText && (
                      <button
                        type="button"
                        disabled={!canManageConfig}
                        onClick={() => updateSiteControl({ seasonalBadgeText: '' })}
                        className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 font-bold"
                      >
                        {L('إزالة', 'Effacer', 'Clear')}
                      </button>
                    )}
                  </div>
                </label>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {SEASONAL_BADGE_PRESETS.map((badge) => (
                    <button
                      key={badge}
                      type="button"
                      disabled={!canManageConfig}
                      onClick={() => updateSiteControl({ seasonalBadgeText: badge })}
                      className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-amber-400/20 border border-white/15 text-[10px] font-bold text-amber-100 transition"
                    >
                      {badge}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('رسالة أسفل الموقع (عربي)', 'Notice pied de page (AR)', 'Global Footer Notice (AR)')}</span>
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    value={sc.footerNoticeAr}
                    onChange={(e) => updateSiteControl({ footerNoticeAr: e.target.value })}
                    placeholder={L('تظهر أسفل الشاشة الرئيسية لجميع الزوار...', 'Affichée en bas de l’accueil...', 'Optional global notice line...')}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('رابط الدعم والتواصل الرسمي', 'Lien Support Officiel', 'Official Support URL')}</span>
                  <input
                    type="url"
                    dir="ltr"
                    disabled={!canManageConfig}
                    value={sc.supportUrl}
                    onChange={(e) => updateSiteControl({ supportUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 font-mono text-white"
                  />
                </label>
              </div>
            </div>

            {/* Visual Atmosphere & Astronomical Controls */}
            <div className="lg:col-span-5 rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-sky-300" />
                {L('التحكم بالمظهر والأجواء والفلك', 'Atmosphère, Verre & Calendrier', 'Visual Atmosphere & Hijri Control')}
              </h3>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('تثبيت سماء الوقت', 'Forcer Phase Ciel', 'Force Sky Phase')}</span>
                  <select
                    disabled={!canManageConfig}
                    value={sc.forceThemePhase}
                    onChange={(e) => updateSiteControl({ forceThemePhase: e.target.value as SiteControlConfig['forceThemePhase'] })}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  >
                    <option value="auto">{L('تلقائي حسب الوقت', 'Auto (Circadien)', 'Auto (Circadian)')}</option>
                    <option value="fajr">{L('الفجر (Fajr)', 'Fajr', 'Fajr Dawn')}</option>
                    <option value="dhuhr">{L('الظهر (Dhuhr)', 'Dhuhr', 'Dhuhr Noon')}</option>
                    <option value="asr">{L('العصر (Asr)', 'Asr', 'Asr Golden')}</option>
                    <option value="maghrib">{L('المغرب (Maghrib)', 'Maghrib', 'Maghrib Dusk')}</option>
                    <option value="isha">{L('العشاء / ليل (Isha)', 'Isha (Nuit)', 'Isha Cosmos')}</option>
                    <option value="tahajjud">{L('التهجد (Tahajjud)', 'Tahajjud', 'Tahajjud')}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('نمط الزجاج السائل', 'Mode Verre Liquide', 'Glass Style Override')}</span>
                  <select
                    disabled={!canManageConfig}
                    value={sc.forceGlassMode}
                    onChange={(e) => updateSiteControl({ forceGlassMode: e.target.value as SiteControlConfig['forceGlassMode'] })}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  >
                    <option value="auto">{L('اختيار المستخدم', 'Choix utilisateur', 'User Preference')}</option>
                    <option value="clear">{L('كريستالي شفاف (Clear)', 'Cristal Clair', 'Force Clear Crystal')}</option>
                    <option value="tinted">{L('داكن فخم (Tinted)', 'Fumé Sombre', 'Force Smoked Tinted')}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('تعديل الهجري العام', 'Décalage Hijri Global', 'Global Hijri Offset')}</span>
                  <select
                    disabled={!canManageConfig}
                    value={sc.hijriGlobalOffset}
                    onChange={(e) => updateSiteControl({ hijriGlobalOffset: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 font-mono text-white"
                  >
                    <option value={-2}>-2 {L('يومان', 'jours', 'days')}</option>
                    <option value={-1}>-1 {L('يوم', 'jour', 'day')}</option>
                    <option value={0}>0 ({L('تلقائي', 'Auto', 'Default')})</option>
                    <option value={1}>+1 {L('يوم', 'jour', 'day')}</option>
                    <option value={2}>+2 {L('يومان', 'jours', 'days')}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-white/70 font-semibold">{L('وضع رمضان', 'Mode Ramadan', 'Ramadan Mode')}</span>
                  <select
                    disabled={!canManageConfig}
                    value={sc.ramadanModeOverride}
                    onChange={(e) => updateSiteControl({ ramadanModeOverride: e.target.value as SiteControlConfig['ramadanModeOverride'] })}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                  >
                    <option value="auto">{L('تلقائي هجرياً', 'Auto (Hijri)', 'Auto (Hijri)')}</option>
                    <option value="force_on">{L('تفعيل إجباري 🌙', 'Forcer Actif 🌙', 'Force On 🌙')}</option>
                    <option value="force_off">{L('إيقاف إجباري', 'Forcer Inactif', 'Force Off')}</option>
                  </select>
                </label>
              </div>

              {/* Access & Governance switches */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                <button
                  type="button"
                  disabled={!canManageConfig}
                  onClick={() => updateSiteControl({ allowGuestAccess: !sc.allowGuestAccess })}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border font-bold transition ${
                    sc.allowGuestAccess
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-400/35 text-rose-100'
                  }`}
                >
                  <span>{L('تصفح الزوار', 'Accès Invités', 'Guest Browsing')}</span>
                  <span className="font-mono text-[10px]">{sc.allowGuestAccess ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 1B. Live Spiritual CMS: Custom Daily Reflection & Featured Global Dhikr */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <MoonStar className="w-4 h-4 text-emerald-300" />
              {L('إدارة المحتوى الروحي الحي والذكر المميز في العدسة الوسطى', 'CMS Spirituel & Dhikr Vedette', 'Live Spiritual CMS & Featured Lens Dhikr')}
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
              <label className="lg:col-span-6 space-y-1">
                <span className="text-white/70 font-semibold">{L('تأمل أو آية اليوم المخصصة (عربي)', 'Réflexion du jour personnalisée (AR)', 'Custom Daily Reflection (AR)')}</span>
                <textarea
                  rows={2}
                  disabled={!canManageConfig}
                  value={sc.customReflectionAr}
                  onChange={(e) => updateSiteControl({ customReflectionAr: e.target.value })}
                  placeholder={L('اتركه فارغاً لاستخدام التأمل التلقائي حسب وقت الصلاة...', 'Laissez vide pour la réflexion automatique...', 'Leave blank for automatic phase reflection...')}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                />
              </label>

              <div className="lg:col-span-6 space-y-2">
                <div className="grid grid-cols-4 gap-2">
                  <label className="col-span-3 space-y-1">
                    <span className="text-white/70 font-semibold">{L('ذكر مميز يُضاف للعدسة الوسطى لكل المستخدمين', 'Dhikr vedette injecté dans la lentille', 'Featured Global Dhikr (Middle Lens)')}</span>
                    <input
                      type="text"
                      disabled={!canManageConfig}
                      value={sc.featuredDhikrAr}
                      onChange={(e) => updateSiteControl({ featuredDhikrAr: e.target.value })}
                      placeholder={L('مثال: اللهم صلِّ وسلم على نبينا محمد', 'Ex: Allahumma salli ala Muhammad', 'e.g. اللهم صل وسلم على نبينا محمد')}
                      className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                    />
                  </label>
                  <label className="col-span-1 space-y-1">
                    <span className="text-white/70 font-semibold">{L('العدد', 'Cible', 'Target')}</span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      disabled={!canManageConfig}
                      value={sc.featuredDhikrTarget}
                      onChange={(e) => updateSiteControl({ featuredDhikrTarget: Number(e.target.value) || 33 })}
                      className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 font-mono text-white"
                    />
                  </label>
                </div>
                <p className="text-[10px] text-white/55">
                  {L(
                    'عند ملء هذا الحقل سيظهر الذكر تلقائياً ضمن أذكار العدسة الوسطى لدى جميع المستخدمين فور النشر.',
                    'Une fois rempli, ce dhikr apparaît automatiquement dans la lentille centrale de tous les utilisateurs.',
                    'When populated, this dhikr is automatically injected into every user’s middle lens tasbih list.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* 1C. 16 Granular Site-Wide Module & UI Kill-Switches */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-amber-300" />
                {L(`مفاتيح التحكم الفوري بأقسام وواجهة الموقع (${enabledModulesCount}/${MODULE_SWITCHES.length})`, `Contrôle Modulaire du Site (${enabledModulesCount}/${MODULE_SWITCHES.length})`, `Granular Module & Layout Kill-Switches (${enabledModulesCount}/${MODULE_SWITCHES.length})`)}
              </h3>
              {canManageConfig && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateSiteControl({
                        quranEnabled: true,
                        hifzEnabled: true,
                        khatmahEnabled: true,
                        qiblaEnabled: true,
                        worshipEnabled: true,
                        muezzinEnabled: true,
                        sunnahEnabled: true,
                        insightsEnabled: true,
                        nightHijriEnabled: true,
                        backdropStudioEnabled: true,
                        googleSyncEnabled: true,
                        spotlightEnabled: true,
                        tasbihEnabled: true,
                        showBottomDock: true,
                        showDailyReflection: true,
                        showPrayerStrip: true,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[10px] font-bold text-emerald-200"
                  >
                    {L('تفعيل الكل ✓', 'Tout activer ✓', 'Enable All ✓')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSiteControl({
                        quranEnabled: true,
                        hifzEnabled: false,
                        khatmahEnabled: true,
                        qiblaEnabled: true,
                        worshipEnabled: true,
                        muezzinEnabled: true,
                        sunnahEnabled: false,
                        insightsEnabled: false,
                        nightHijriEnabled: false,
                        backdropStudioEnabled: false,
                        googleSyncEnabled: false,
                        spotlightEnabled: false,
                        tasbihEnabled: true,
                        showBottomDock: true,
                        showDailyReflection: true,
                        showPrayerStrip: true,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[10px] font-bold text-amber-200"
                  >
                    {L('وضع العبادة الخفيف', 'Mode Essentiel', 'Minimal Worship Mode')}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {MODULE_SWITCHES.map((m) => {
                const isOn = Boolean(sc[m.key]);
                return (
                  <button
                    key={String(m.key)}
                    type="button"
                    disabled={!canManageConfig}
                    onClick={() => updateSiteControl({ [m.key]: !isOn } as Partial<SiteControlConfig>)}
                    className={`p-3 rounded-xl border text-start transition flex items-start justify-between gap-2 ${
                      isOn
                        ? 'bg-emerald-500/[0.08] border-emerald-400/30 hover:bg-emerald-500/[0.14]'
                        : 'bg-rose-500/[0.08] border-rose-400/30 hover:bg-rose-500/[0.14]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate">{m.label}</p>
                      <p className="text-[10px] text-white/55 truncate mt-0.5">{m.desc}</p>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-mono font-black ${
                        isOn ? 'bg-emerald-400/25 text-emerald-100' : 'bg-rose-400/25 text-rose-100'
                      }`}
                    >
                      {isOn ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SECTION 2: 12 ANNOUNCEMENT TEMPLATES GALLERY ==================== */}
      {section === 'announcement_templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', L('الكل (12)', 'Tous (12)', 'All (12)')],
                  ['islamic', L('مواسم إسلامية (7)', 'Saisons Islamiques (7)', 'Islamic Seasons (7)')],
                  ['release', L('تحديثات (1)', 'Mises à jour (1)', 'Releases (1)')],
                  ['community', L('مجتمع وختمة (2)', 'Communauté (2)', 'Community (2)')],
                  ['security', L('أمان وتنبيهات (2)', 'Sécurité (2)', 'Security (2)')],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAnnCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    annCategory === cat
                      ? 'bg-amber-400/25 border-amber-300/45 text-amber-100'
                      : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {globalConfig.broadcastEnabled && canSendBroadcasts && (
              <button
                type="button"
                disabled={configSaving}
                onClick={() =>
                  void onQuickApplyConfig(
                    (c) => ({ ...c, broadcastEnabled: false }),
                    L('تم إيقاف البث الحالي ✓', 'Annonce désactivée ✓', 'Active broadcast stopped ✓')
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-bold text-rose-100"
              >
                {L('إيقاف الإعلان الحالي', 'Couper annonce active', 'Stop Active Broadcast')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredAnnouncements.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-2xl p-4 bg-gradient-to-br from-slate-900/90 to-slate-950/90 border border-white/12 flex flex-col justify-between gap-3.5 hover:border-amber-300/35 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-amber-200">
                      <span>{tpl.emoji}</span>
                      <span>{tpl.badge}</span>
                    </span>
                    <span className="text-[10px] font-mono text-white/50">
                      {tpl.style} • {tpl.durationHours}h
                    </span>
                  </div>
                  <h4 className="text-xs font-black text-white leading-snug">
                    {L(tpl.titleAr, tpl.titleFr, tpl.titleEn)}
                  </h4>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    {L(tpl.bodyAr, tpl.bodyFr, tpl.bodyEn)}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={!canSendBroadcasts || configSaving}
                    onClick={() =>
                      void onQuickApplyConfig(
                        buildAnnouncementPatch(tpl),
                        L(`تم نشر إعلان "${tpl.badge}" فوراً ✓`, `Annonce "${tpl.badge}" publiée ✓`, `Broadcast "${tpl.badge}" published ✓`)
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-black text-amber-100 transition disabled:opacity-45"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {L('نشر فوري', 'Publier', 'Publish Now')}
                  </button>
                  <button
                    type="button"
                    disabled={!canSendBroadcasts}
                    onClick={() => {
                      setGlobalConfig(buildAnnouncementPatch(tpl));
                      onJumpToConfigStudio();
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-[11px] font-bold text-white/85 transition disabled:opacity-45"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    {L('تخصيص', 'Éditer', 'Customize')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SECTION 3: 8 MAINTENANCE TEMPLATES GALLERY ==================== */}
      {section === 'maintenance_templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MAINTENANCE_TEMPLATES.map((tpl) => {
            const themeAccent =
              tpl.theme === 'crimson_emergency'
                ? 'border-rose-400/35 from-rose-950/35'
                : tpl.theme === 'emerald_serenity'
                  ? 'border-emerald-400/35 from-emerald-950/35'
                  : tpl.theme === 'indigo_cosmic'
                    ? 'border-indigo-400/35 from-indigo-950/35'
                    : 'border-amber-400/35 from-amber-950/35';

            return (
              <div
                key={tpl.id}
                className={`rounded-2xl p-4 bg-gradient-to-br ${themeAccent} to-slate-950/90 border flex flex-col justify-between gap-3.5`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>{tpl.emoji}</span>
                      <span>{L(tpl.labelAr, tpl.labelFr, tpl.labelEn)}</span>
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-white/80">
                      {tpl.enable ? tpl.modeType : 'RECOVERY'}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/75 leading-relaxed">
                    {L(tpl.descAr, tpl.descFr, tpl.descEn)}
                  </p>
                  {tpl.checklist.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-1">
                      {tpl.checklist.map((item) => (
                        <div key={item.id} className="flex items-center gap-1.5 text-[10px] text-white/80">
                          <CheckCircle2
                            className={`w-3 h-3 shrink-0 ${
                              item.status === 'done'
                                ? 'text-emerald-300'
                                : item.status === 'in_progress'
                                  ? 'text-amber-300'
                                  : 'text-white/35'
                            }`}
                          />
                          <span>{L(item.labelAr, item.labelFr || item.labelEn, item.labelEn)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={!canManageConfig || configSaving}
                    onClick={() =>
                      void onQuickApplyConfig(
                        buildMaintenancePatch(tpl),
                        L(`تم تطبيق قالب "${tpl.labelAr}" بنجاح ✓`, `Modèle "${tpl.labelFr}" appliqué ✓`, `Maintenance template "${tpl.labelEn}" applied ✓`)
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-black transition disabled:opacity-45 ${
                      !tpl.enable
                        ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400/45 text-emerald-100'
                        : tpl.theme === 'crimson_emergency'
                          ? 'bg-rose-500/25 hover:bg-rose-500/35 border-rose-400/45 text-rose-100'
                          : 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/40 text-amber-100'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {tpl.enable
                      ? L('تفعيل فوري الآن', 'Activer maintenant', 'Activate Immediately')
                      : L('استعادة الآن ✓', 'Restaurer ✓', 'Restore Now ✓')}
                  </button>
                  <button
                    type="button"
                    disabled={!canManageConfig}
                    onClick={() => {
                      setGlobalConfig(buildMaintenancePatch(tpl));
                      onJumpToConfigStudio();
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-[11px] font-bold text-white/85 transition disabled:opacity-45"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {L('تخصيص', 'Éditer', 'Customize')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
