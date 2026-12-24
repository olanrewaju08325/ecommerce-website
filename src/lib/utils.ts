export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function validateNigerianPhone(phone: string): boolean {
  // Supports formats: 08012345678, +2348012345678, 2348012345678, 070, 090, 081, etc.
  const regex = /^(?:\+234|234|0)?(?:70|80|81|90|91|70|80|81|90|91)\d{8}$/;
  return regex.test(phone.replace(/\s/g, ''));
}

function deriveFallbackLiCode(seed: string): string {
  const clean = seed.trim();
  if (!clean) return 'LI0000';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = ((hash >>> 0) % 9000) + 1000;
  return `LI${num}`;
}

export function generateMockTrackingNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `LI${num}`;
}

export function formatOrderCode(
  orderOrCode?:
    | string
    | { id?: string | null; tracking_number?: string | null }
    | null,
  fallbackId?: string | null
): string {
  if (orderOrCode && typeof orderOrCode === 'object') {
    const tn = String(orderOrCode.tracking_number || '').trim().toUpperCase();
    if (/^LI[0-9]{4}$/.test(tn)) return tn;
    const oid = String(orderOrCode.id || fallbackId || tn || '').trim();
    return deriveFallbackLiCode(oid);
  }
  const raw = String(orderOrCode || fallbackId || '').trim();
  if (!raw) return 'LI0000';
  const compact = raw.toUpperCase().replace(/[\s#-]+/g, '');
  if (/^LI[0-9]{4}$/.test(compact)) return compact;
  return deriveFallbackLiCode(raw);
}

