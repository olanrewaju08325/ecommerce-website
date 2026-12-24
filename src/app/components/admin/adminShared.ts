import { format } from 'date-fns';

export type AdminView =
  | 'dashboard'
  | 'orders'
  | 'preorders'
  | 'refunds'
  | 'shipping-payment'
  | 'manage-products'
  | 'add-product'
  | 'categories'
  | 'discounts'
  | 'messages'
  | 'reviews'
  | 'customers'
  | 'newsletter'
  | 'branding'
  | 'landing'
  | 'settings';

export type PendingDelete =
  | { kind: 'product'; id: string; name: string }
  | { kind: 'bulk-products'; ids: string[]; name: string }
  | { kind: 'discount'; id: string; name: string }
  | { kind: 'category'; id: string; name: string }
  | { kind: 'review'; id: string; name: string }
  | { kind: 'message'; id: string; name: string };

export function safeFormatDate(value: string | null | undefined, pattern: string, fallback = 'N/A'): string {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  return format(d, pattern);
}

export function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getOrderStatusBadge(status?: string | null): { label: string; className: string } {
  switch ((status || 'pending').toLowerCase()) {
    case 'delivered':
      return {
        label: 'Delivered',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
      };
    case 'shipped':
      return {
        label: 'Out for Delivery',
        className: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
      };
    case 'processing':
      return {
        label: 'Preparing Order',
        className: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
      };
    default:
      return {
        label: 'Pending',
        className: 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
      };
  }
}

export const adminCardClass =
  'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800';

export const adminInputClass =
  'w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-colors';

export const adminLabelClass =
  'block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5';
