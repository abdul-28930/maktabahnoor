// These three are just the starting/seed values. The live, editable lists
// (which admins can add new options to from the admin panel) are stored in
// Redis under 'mn_taxonomy' and served via /api/taxonomy. These DEFAULT_
// exports are used only as the initial seed and as an offline/loading
// fallback — the source of truth once the app has loaded is the taxonomy
// fetched from the API.
export const DEFAULT_CATEGORIES = [
  'Aqeedah', 'Fiqh', 'Hadith', 'Tafsir', 'Seerah',
  'Manners & Character', 'History', 'Arabic Language',
  'Dua & Dhikr', 'Quran & Tajweed', 'General',
];

export const CAT_AR = {
  'Aqeedah': 'عقيدة',
  'ʿAqīdah': 'عقيدة',
  'Fiqh': 'فقه',
  'Hadith': 'حديث',
  'Tafsir': 'تفسير',
  'Tafsīr': 'تفسير',
  'Seerah': 'سيرة',
  'Manners & Character': 'أخلاق',
  'Manners': 'أخلاق',
  'History': 'تاريخ',
  'Arabic Language': 'لغة',
  'Arabic': 'لغة',
  'Dua & Dhikr': 'دعاء',
  'Duʿā & Dhikr': 'دعاء',
  'Dua & Adhkar': 'أذكار',
  'Dua': 'دعاء',
  'Adhkar': 'أذكار',
  'Quran & Tajweed': 'قرآن',
  'Quran': 'قرآن',
  'Tajweed': 'تجويد',
  'General': 'عام',
  'Tazkiyah': 'تزكية',
  'Islamic Studies': 'دراسات',
};

export function getCategoryArabic(name) {
  if (!name || typeof name !== 'string') return 'كتاب';
  const clean = name.trim();
  if (CAT_AR[clean]) return CAT_AR[clean];
  const lower = clean.toLowerCase();
  for (const [k, v] of Object.entries(CAT_AR)) {
    if (k.toLowerCase() === lower) return v;
  }
  if (lower.includes('dua') || lower.includes('dhikr') || lower.includes('adhkar')) return 'أذكار';
  if (lower.includes('quran') || lower.includes('tajweed')) return 'قرآن';
  if (lower.includes('hadith')) return 'حديث';
  if (lower.includes('fiqh')) return 'فقه';
  if (lower.includes('aqeedah') || lower.includes('aqidah')) return 'عقيدة';
  if (lower.includes('tafsir')) return 'تفسير';
  if (lower.includes('seerah') || lower.includes('sira')) return 'سيرة';
  if (lower.includes('manners') || lower.includes('character') || lower.includes('akhlaq')) return 'أخلاق';
  if (lower.includes('history') || lower.includes('tareekh') || lower.includes('tarikh')) return 'تاريخ';
  if (lower.includes('arabic')) return 'لغة';
  if (lower.includes('tazkiyah')) return 'تزكية';
  return 'كتاب';
}

export const DEFAULT_LANGUAGES   = ['Arabic', 'Urdu', 'English', 'Bilingual'];
export const DEFAULT_OFFER_TYPES = ['Sale', 'Limited Edition', 'Limited Deal', 'Limited Time Offer'];

export const BINDINGS = ['Hardcover', 'Paperback'];
export const TAGS     = ['New Arrival', 'Bestseller', 'Featured', 'Recommended'];

// Which book fields are required vs optional — shared by the admin form
// (for validation + the "*" markers) and the API routes (server-side check).
export const MANDATORY_BOOK_FIELDS = ['title', 'category', 'language', 'price', 'stockCount', 'binding'];
export const OPTIONAL_BOOK_FIELDS  = [
  'translator', 'sku', 'description', 'volumes',
  'pages', 'edition', 'dimensions', 'weight',
  'mrp', 'offerType', 'tags', 'coverUrl', 'gallery', 'comingSoon',
];

export const IG_HANDLE = '@maktabahannoor';
export const IG_URL    = 'https://www.instagram.com/maktabahannoor';

// Featured Instagram posts are now managed from the admin panel (Homepage
// tab) rather than here — see components/InstagramEmbed.jsx.

// WhatsApp number in international format without + or spaces (e.g. 919876543210)
export const WA_NUMBER = '918825901086';

export const EMAIL         = 'maktabahannoor@gmail.com';
export const PHONE_DISPLAY = '+91 88259 01086';

export function slugify(title, author = '') {
  return `${title}-${author}`.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

export function sanitizeSlug(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// For author/publisher/translator page URLs — turns "Mohammed Thajammul
// Hussain Manna" into "mohammed-thajammul-hussain-manna" instead of the raw
// name with %20s in it. These pages have no stored record of their own
// (they're just books grouped by a shared field value), so matching happens
// by comparing this same slug form on both sides.
// Author field allows multiple names, comma-separated (e.g. "A. Rahman, B. Khan").
// This splits and trims them into a clean array, dropping empties.
export function splitAuthors(str = '') {
  return String(str || '').split(',').map(s => s.trim()).filter(Boolean);
}

export function splitTranslators(str = '') {
  return String(str || '').split(',').map(s => s.trim()).filter(Boolean);
}

export function nameSlug(name = '') {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function fmtPrice(n) {
  return n ? `₹${Number(n).toLocaleString('en-IN')}` : '';
}

// Helper to normalize book categories whether saved as array `categories` or legacy single `category` string.
export function getBookCategories(book) {
  if (!book) return [];
  if (Array.isArray(book.categories) && book.categories.length > 0) {
    return book.categories.filter(Boolean);
  }
  if (typeof book.category === 'string' && book.category.trim()) {
    return book.category.split(',').map(c => c.trim()).filter(Boolean);
  }
  if (Array.isArray(book.category) && book.category.length > 0) {
    return book.category.filter(Boolean);
  }
  return [];
}

// mn_books_meta is ONE shared Redis value holding a summary of every book —
// it's fetched in full on the homepage, /books, category pages, etc. If a
// book's cover is an uploaded (base64) image, duplicating it into that
// shared list can make the whole thing big enough to blow past Redis's
// per-request size limit, breaking saves for every book, not just this one.
// Small covers (a plain URL, or a small base64 image) are cheap and safe to
// keep here for listing thumbnails. Oversized base64 blobs get dropped from
// the shared list — the book's own page is unaffected, since that reads the
// full record directly — falling back to the placeholder gradient on
// listing pages until it's re-uploaded (new uploads are auto-compressed).
export const META_COVER_MAX_CHARS = 40000; // ~30KB raw / ~40KB base64 max per thumbnail in shared list
export function metaSafeCoverUrl(coverUrl) {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('data:') && coverUrl.length > META_COVER_MAX_CHARS) return '';
  return coverUrl;
}
