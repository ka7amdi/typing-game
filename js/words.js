// Banque de mots commune. Les niveaux sont recalculés selon la disposition
// clavier active : un mot apparaît au premier niveau où toutes ses lettres
// sont déjà introduites (méthode dactylo : rangée du milieu d'abord).

import { LAYOUTS } from './layout.js';

export const WORD_POOL = [
  // Courts / rangée du milieu
  'من', 'ما', 'لا', 'بل', 'كم', 'لك', 'ست',
  'بيت', 'باب', 'شمس', 'سمك', 'كلب', 'لبن', 'تين', 'ليل',
  'مال', 'نام', 'ملك', 'بنت', 'كتب', 'لمس', 'سبت',
  'نمل', 'كسل', 'تلال', 'بلبل', 'سلام', 'كتاب',
  'كلام', 'مكتب', 'شباك', 'لسان', 'بنات', 'شمال',
  'سالم', 'باسم', 'نبيل', 'سليم', 'مشمش', 'سمسم',
  'ياسمين', 'مكتبات',
  // Mots avec ط (rangée du milieu sur PC, rangée du bas sur mac)
  'طب', 'طين', 'بطل', 'طبل', 'طالب', 'طبيب', 'سلطان', 'طماطم', 'بطاطا',
  // Rangée du haut
  'في', 'هل', 'قد', 'عم', 'صف', 'ضد', 'دم', 'خد',
  'قلم', 'فيل', 'عين', 'جمل', 'جبل', 'عنب', 'غيم', 'عسل',
  'نجم', 'علم', 'قدم', 'فهم', 'عقل', 'حقل', 'صحن', 'سقف',
  'ضيف', 'صيف', 'كهف', 'قلب', 'هلال', 'حليب', 'تفاح', 'قفل',
  'عالم', 'معلم', 'سعيد', 'جميل', 'صديق', 'ثعلب', 'دجاج', 'حصان',
  'ضفدع', 'حديد', 'جديد', 'بعيد', 'قديم', 'عجيب', 'لطيف', 'خفيف',
  'ثقيل', 'طعام', 'حساب', 'مطبخ', 'مسجد', 'مقعد', 'صحيح', 'مصباح',
  'مفتاح', 'فستان', 'فلفل', 'سحاب', 'جبال', 'خيال',
  // Rangée du bas / tout l'alphabet sans hamza
  'دب', 'رز', 'ثور', 'حوت', 'نمر', 'قرد', 'ذهب', 'ذئب',
  'ظرف', 'بحر', 'مطر', 'نور', 'موز', 'جزر', 'سكر', 'كرة',
  'قمر', 'خبز', 'ورد', 'زهرة', 'وردة', 'شجرة', 'صورة', 'قهوة',
  'ماء', 'سماء', 'مساء', 'ضوء', 'هواء', 'دواء', 'ساعة', 'سؤال',
  'شاطئ', 'غزال', 'خروف', 'عصير', 'قطار', 'مدرسة', 'سيارة', 'زرافة',
  'عصفور', 'صاروخ', 'طائرة', 'فراشة', 'حذاء', 'نافذة', 'مروحة', 'مظلة',
  'سفينة', 'جزيرة', 'صحراء', 'نظارة', 'دقيقة', 'ثانية', 'زيتون', 'مسؤول',
  'برتقال', 'موسيقى',
  // Hamza + phrases
  'أب', 'أخ', 'أكل', 'أمل', 'رأس', 'قرأ', 'بدأ', 'سأل',
  'فأر', 'أسد', 'أرنب', 'أزرق', 'أصفر', 'أخضر', 'أبيض', 'أحمر',
  'أسبوع', 'أستاذ', 'إنسان', 'إجازة', 'آفاق', 'آمال', 'مبدأ', 'مرفأ',
  'عائلة', 'مسألة', 'مكافأة', 'أصدقاء', 'أشجار', 'أقلام',
  'كل عام', 'لا بأس', 'صباح الخير', 'مساء النور', 'مع السلامة',
  'ليلة سعيدة', 'شكرا جزيلا', 'أهلا وسهلا',
];

const LEVEL_DEFS = [
  { id: 1, ar: 'الصفّ الأوسط', fr: 'Rangée du milieu', row: 'middle' },
  { id: 2, ar: 'الصفّ العلوي', fr: '+ Rangée du haut', row: 'top' },
  { id: 3, ar: 'الصفّ السفلي', fr: '+ Rangée du bas', row: 'bottom' },
  { id: 4, ar: 'كلمات وجمل', fr: 'Hamza et phrases', row: 'shifted' },
];

// Construit les 4 niveaux pour une disposition donnée ('mac' | 'win').
export function levelsFor(layoutId) {
  const rows = LAYOUTS[layoutId].rows;
  const allowed = new Set();
  const used = new Set();
  return LEVEL_DEFS.map((def) => {
    const letters = def.row === 'shifted' ? [...rows.shifted, ' '] : rows[def.row];
    letters.forEach((ch) => allowed.add(ch));
    const words = WORD_POOL.filter(
      (w) => !used.has(w) && [...w].every((ch) => allowed.has(ch)),
    );
    words.forEach((w) => used.add(w));
    return {
      id: def.id,
      ar: def.ar,
      fr: def.fr,
      letters: letters.filter((c) => c !== ' ').join(' '),
      words,
    };
  });
}

// Score à atteindre dans un niveau pour débloquer le suivant.
export const UNLOCK_SCORE = 350;
