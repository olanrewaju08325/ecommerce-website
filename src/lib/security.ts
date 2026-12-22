// Security helpers for URL sanitization, file upload validation, and WCAG contrast computation

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates that a dynamic href URL uses a safe scheme (http, https, mailto, tel, or relative path).
 * Blocks javascript:, vbscript:, data:, and malformed URLs.
 */
export function safeHref(raw: string | null | undefined, fallback = '#'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '#') return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Validates that a dynamic image src URL uses https:, http:, blob:, or a safe relative path.
 * Blocks javascript: and unexpected schemes.
 */
export function safeImageSrc(raw: string | null | undefined, fallback = ''): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('blob:')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Validates uploaded image files before sending to Supabase Storage.
 * Prevents oversized files and disallowed MIME types / SVG script payloads.
 */
export function validateImageUpload(
  file: File,
  options: { receiptOnly?: boolean; maxBytes?: number } = {}
): { ok: true; ext: string } | { ok: false; error: string } {
  const maxBytes = options.maxBytes ?? MAX_IMAGE_SIZE_BYTES;
  const allowed = options.receiptOnly ? ALLOWED_RECEIPT_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;

  if (!allowed.has(file.type)) {
    return {
      ok: false,
      error: options.receiptOnly
        ? 'Please upload a JPG, PNG, or WebP screenshot of your receipt.'
        : 'Please upload a valid image file (JPG, PNG, WebP, or GIF).',
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'Selected file appears to be empty.' };
  }

  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `File is too large. Maximum allowed size is ${mb} MB.` };
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };

  return { ok: true, ext: extMap[file.type] || 'jpg' };
}

/**
 * Sanitizes a user-supplied filename stem for safe storage paths.
 */
export function sanitizeStorageFileName(prefix: string, ext: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'asset';
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
  const randomSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}-${Date.now()}-${randomSuffix}.${cleanExt}`;
}

/**
 * Computes WCAG-compliant foreground color (#0f172a or #ffffff) for any hex background color.
 * Prevents unreadable white-on-light or dark-on-dark buttons even when admins customize theme colors.
 */
export function getAccessibleForeground(hexColor: string): '#ffffff' | '#0f172a' {
  if (!hexColor || typeof hexColor !== 'string') return '#ffffff';
  const hex = hexColor.replace('#', '').trim();
  const fullHex =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(fullHex)) return '#ffffff';

  const r = parseInt(fullHex.slice(0, 2), 16) / 255;
  const g = parseInt(fullHex.slice(2, 4), 16) / 255;
  const b = parseInt(fullHex.slice(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  // Contrast with white vs #0f172a (luminance ~0.008)
  const contrastWhite = 1.05 / (luminance + 0.05);
  const contrastDark = (luminance + 0.05) / (0.008 + 0.05);
  return contrastWhite >= contrastDark ? '#ffffff' : '#0f172a';
}

/**
 * Safely sanitizes phone numbers for WhatsApp wa.me links.
 */
export function sanitizeWhatsAppNumber(phone: string | null | undefined): string {
  return (phone || '').replace(/[^0-9]/g, '');
}
