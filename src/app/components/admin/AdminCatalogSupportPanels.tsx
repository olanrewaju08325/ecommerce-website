import { useState, useMemo } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  Check,
  X,
  Percent,
  Sparkles,
  Search,
  Star,
  Download,
  RotateCcw,
  Image as ImageIcon,
  FolderOpen,
  RefreshCcw,
  CheckCircle2,
  Mail,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatNaira } from '../../../lib/utils';
import { getAccessibleForeground, safeImageSrc } from '../../../lib/security';
import { ReviewRecord, ReviewStatus } from '../../../lib/api';
import {
  adminCardClass,
  adminInputClass,
  adminLabelClass,
  PendingDelete,
  safeFormatDate,
} from './adminShared';

/* ============================================================
 * CATEGORIES PANEL (Add + Edit + Delete)
 * ============================================================ */
interface AdminCategoriesPanelProps {
  categories: any[];
  onCreateCategory: (data: { name: string; slug: string; icon: string; sort_order: number }) => Promise<void>;
  onUpdateCategory: (id: string, data: { name: string; slug: string; icon: string; sort_order: number }) => Promise<void>;
  onRequestDelete: (item: PendingDelete) => void;
}

export function AdminCategoriesPanel({
  categories,
  onCreateCategory,
  onUpdateCategory,
  onRequestDelete,
}: AdminCategoriesPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setIcon('');
    setSortOrder('0');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = name.trim();
    if (!rawName) return;
    const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const payload = {
      name: rawName,
      slug,
      icon: icon.trim(),
      sort_order: parseInt(sortOrder || '0', 10) || 0,
    };
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateCategory(editingId, payload);
      } else {
        await onCreateCategory(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Product Categories
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Organize your items into clear sections so shoppers can browse easily.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <form onSubmit={handleSubmit} className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Category' : 'Add Category'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <div>
              <label htmlFor="cat-name" className={adminLabelClass}>
                Category Name
              </label>
              <input
                id="cat-name"
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Home & Kitchen"
                className={adminInputClass}
              />
            </div>

            <div>
              <label htmlFor="cat-icon" className={adminLabelClass}>
                Icon Name (Optional)
              </label>
              <input
                id="cat-icon"
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="e.g. Home, Laptop, Watch"
                className={adminInputClass}
              />
            </div>

            <div>
              <label htmlFor="cat-order" className={adminLabelClass}>
                Display Order (0 shows first)
              </label>
              <input
                id="cat-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className={adminInputClass}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] py-2.5 px-4 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving ? 'Saving...' : editingId ? 'Save Category' : 'Add Category'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Store Categories ({categories.length})
            </h2>

            {categories.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No categories created yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                        <FolderOpen className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {cat.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Display order: {cat.sort_order ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit category ${cat.name}`}
                        onClick={() => {
                          setEditingId(cat.id);
                          setName(cat.name || '');
                          setIcon(cat.icon || '');
                          setSortOrder(String(cat.sort_order ?? 0));
                        }}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete category ${cat.name}`}
                        onClick={() =>
                          onRequestDelete({ kind: 'category', id: cat.id, name: cat.name })
                        }
                        className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * DISCOUNTS & SEASONAL BANNER PANEL
 * ============================================================ */
interface AdminDiscountsPanelProps {
  settings: Record<string, string>;
  savingSettings: boolean;
  discounts: any[];
  onChangeSetting: (key: string, val: string) => void;
  onSaveCampaign: () => Promise<void>;
  onCreateDiscount: (data: { code: string; type: string; value: number; active: boolean; min_order: number }) => Promise<void>;
  onToggleDiscount: (id: string, nextActive: boolean) => Promise<void>;
  onRequestDelete: (item: PendingDelete) => void;
}

export function AdminDiscountsPanel({
  settings,
  savingSettings,
  discounts,
  onChangeSetting,
  onSaveCampaign,
  onCreateDiscount,
  onToggleDiscount,
  onRequestDelete,
}: AdminDiscountsPanelProps) {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Discounts &amp; Seasonal Sales
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Run a storewide holiday banner and create promo codes customers can apply in their cart.
        </p>
      </div>

      {/* Seasonal Sale Banner */}
      <div className={`${adminCardClass} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Seasonal Sale Announcement Bar
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Display a promotion bar across the top of your website and on the Flash Sales page.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-3 cursor-pointer shrink-0">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {settings.promo_enabled === 'true' ? 'Showing on Store' : 'Hidden'}
            </span>
            <input
              type="checkbox"
              aria-label="Enable seasonal sale banner"
              className="sr-only peer"
              checked={settings.promo_enabled === 'true'}
              onChange={(e) => onChangeSetting('promo_enabled', e.target.checked ? 'true' : 'false')}
            />
            <div className="w-12 h-6 bg-slate-300 dark:bg-slate-700 rounded-full relative peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-6" />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="promo-badge" className={adminLabelClass}>Short Tag / Badge</label>
            <input
              id="promo-badge"
              type="text"
              value={settings.promo_badge || ''}
              onChange={(e) => onChangeSetting('promo_badge', e.target.value)}
              placeholder="New Year Sale"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="promo-title" className={adminLabelClass}>Big Headline</label>
            <input
              id="promo-title"
              type="text"
              value={settings.promo_title || ''}
              onChange={(e) => onChangeSetting('promo_title', e.target.value)}
              placeholder="NEW YEAR"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="promo-hi" className={adminLabelClass}>Highlight Text</label>
            <input
              id="promo-hi"
              type="text"
              value={settings.promo_highlight || ''}
              onChange={(e) => onChangeSetting('promo_highlight', e.target.value)}
              placeholder="MEGA SALE"
              className={adminInputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="promo-banner" className={adminLabelClass}>Top Bar Message</label>
            <input
              id="promo-banner"
              type="text"
              value={settings.promo_banner_text || ''}
              onChange={(e) => onChangeSetting('promo_banner_text', e.target.value)}
              placeholder="New Year Sale is live — shop deals now!"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="promo-end" className={adminLabelClass}>Sale End Date (Optional)</label>
            <input
              id="promo-end"
              type="datetime-local"
              value={settings.promo_ends_at || ''}
              onChange={(e) => onChangeSetting('promo_ends_at', e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="promo-sub" className={adminLabelClass}>Description on Deals Page</label>
            <input
              id="promo-sub"
              type="text"
              value={settings.promo_subtitle || ''}
              onChange={(e) => onChangeSetting('promo_subtitle', e.target.value)}
              placeholder="Enjoy special seasonal discounts on everyday essentials!"
              className={adminInputClass}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={savingSettings}
          onClick={onSaveCampaign}
          className="min-h-[44px] px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50"
        >
          {savingSettings ? 'Saving...' : 'Save Banner Changes'}
        </button>
      </div>

      {/* Discount Codes */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Create Promo Code
            </h2>
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                const code = String(fd.get('code') || '').trim().toUpperCase();
                const val = parseFloat(String(fd.get('value') || '0'));
                const minOrder = parseFloat(String(fd.get('min_order') || '0'));
                if (!code || !Number.isFinite(val) || val <= 0) return;
                await onCreateDiscount({
                  code,
                  type: String(fd.get('type') || 'percentage'),
                  value: val,
                  active: true,
                  min_order: Number.isFinite(minOrder) && minOrder >= 0 ? minOrder : 0,
                });
                form.reset();
              }}
            >
              <div>
                <label htmlFor="dc-code" className={adminLabelClass}>Promo Code</label>
                <input
                  id="dc-code"
                  name="code"
                  required
                  type="text"
                  placeholder="e.g. LIMA10"
                  className={`${adminInputClass} uppercase`}
                />
              </div>
              <div>
                <label htmlFor="dc-type" className={adminLabelClass}>Discount Type</label>
                <select id="dc-type" name="type" className={adminInputClass}>
                  <option value="percentage">Percentage Off (%)</option>
                  <option value="fixed">Fixed Naira Amount Off (₦)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dc-val" className={adminLabelClass}>Amount / %</label>
                  <input
                    id="dc-val"
                    name="value"
                    required
                    min="1"
                    step="any"
                    type="number"
                    placeholder="10"
                    className={adminInputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dc-min" className={adminLabelClass}>Min. Order (₦)</label>
                  <input
                    id="dc-min"
                    name="min_order"
                    min="0"
                    step="any"
                    type="number"
                    placeholder="0"
                    className={adminInputClass}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90"
              >
                Create Promo Code
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Promo Codes ({discounts.length})
            </h2>
            {discounts.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No promo codes created yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {discounts.map((disc) => (
                  <div key={disc.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          disc.active
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        <Percent className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900 dark:text-white">{disc.code}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {disc.type === 'percentage' ? `${disc.value}% off` : `${formatNaira(disc.value)} off`}
                          {Number(disc.min_order || 0) > 0 ? ` · Min ${formatNaira(disc.min_order)}` : ''}
                          {` · Used ${disc.uses_count || 0} time${disc.uses_count === 1 ? '' : 's'}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          aria-label={`Enable or disable ${disc.code}`}
                          className="sr-only peer"
                          checked={Boolean(disc.active)}
                          onChange={(e) => onToggleDiscount(disc.id, e.target.checked)}
                        />
                        <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
                      </label>
                      <button
                        type="button"
                        aria-label={`Delete promo code ${disc.code}`}
                        onClick={() =>
                          onRequestDelete({ kind: 'discount', id: disc.id, name: disc.code })
                        }
                        className="p-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * CUSTOMERS PANEL (Search + Order Stats)
 * ============================================================ */
export function AdminCustomersPanel({ customers, orders }: { customers: any[]; orders: any[] }) {
  const [searchQuery, setSearchQuery] = useState('');

  const orderStatsByCustomer = useMemo(() => {
    const map: Record<string, { count: number; totalSpent: number }> = {};
    orders.forEach((o) => {
      if (!o.customer_id) return;
      if (!map[o.customer_id]) map[o.customer_id] = { count: 0, totalSpent: 0 };
      if (o.status !== 'cancelled') {
        map[o.customer_id].count += 1;
        map[o.customer_id].totalSpent += Number(o.total_amount || 0);
      }
    });
    return map;
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        String(c.full_name || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.phone || '').toLowerCase().includes(q) ||
        String(c.address || '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Registered Customers
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          View customer contact details, order history, and total spend ({customers.length} accounts)
        </p>
      </div>

      <div className={`${adminCardClass} p-4`}>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customers by name, email, phone, or address..."
            aria-label="Search customers"
            className={`${adminInputClass} pl-10`}
          />
        </div>
      </div>

      {filteredCustomers.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center text-sm text-slate-500 dark:text-slate-400`}>
          No customer profiles found.
        </div>
      ) : (
        <>
          <div className="lg:hidden space-y-3">
            {filteredCustomers.map((cust) => {
              const stats = orderStatsByCustomer[cust.id] || { count: 0, totalSpent: 0 };
              return (
                <div key={cust.id} className={`${adminCardClass} p-4 space-y-2.5`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center shrink-0">
                        {(cust.full_name?.charAt(0) || cust.email?.charAt(0) || '?').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {cust.full_name || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{cust.email || '—'}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                      {formatNaira(stats.totalSpent)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <p>Phone: {cust.phone || 'Not added'}</p>
                    {cust.address && <p>Address: {cust.address}</p>}
                    <p className="tabular-nums font-medium text-slate-800 dark:text-slate-200">
                      {stats.count} order{stats.count === 1 ? '' : 's'} &middot; Joined {safeFormatDate(cust.created_at, 'MMM dd, yyyy')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`hidden lg:block ${adminCardClass} overflow-hidden`}>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Customer</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Contact &amp; Address</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Orders &amp; Spend</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredCustomers.map((cust) => {
                  const stats = orderStatsByCustomer[cust.id] || { count: 0, totalSpent: 0 };
                  return (
                    <tr key={cust.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center shrink-0">
                            {(cust.full_name?.charAt(0) || cust.email?.charAt(0) || '?').toUpperCase()}
                          </div>
                          <span className="font-semibold text-sm text-slate-900 dark:text-white">
                            {cust.full_name || 'Customer'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-sm text-slate-800 dark:text-slate-200">{cust.email || '—'}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {cust.phone || 'No phone saved'}
                          {cust.address ? ` · ${cust.address}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-4 tabular-nums">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {formatNaira(stats.totalSpent)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {stats.count} order{stats.count === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {safeFormatDate(cust.created_at, 'MMM dd, yyyy')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================
 * NEWSLETTER SUBSCRIBERS PANEL
 * ============================================================ */
export function AdminNewsletterPanel({
  subscribers,
  onExportCsv,
}: {
  subscribers: any[];
  onExportCsv: () => void;
}) {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Newsletter Subscribers
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Shoppers who signed up to hear about restocks and deals ({subscribers.length} total)
          </p>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:bg-primary/90 self-start"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Download Email List
        </button>
      </div>

      {subscribers.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-2`}>
          <Mail className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-slate-900 dark:text-white">No subscribers yet</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Emails entered in the store newsletter box will be saved here.
          </p>
        </div>
      ) : (
        <div className={`${adminCardClass} overflow-hidden`}>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {subscribers.map((sub, idx) => (
              <div key={sub.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-semibold text-slate-400 tabular-nums w-7">#{idx + 1}</span>
                  <span className="text-sm font-medium text-slate-900 dark:text-white break-all">{sub.email}</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Joined {safeFormatDate(sub.subscribed_at, 'MMM dd, yyyy', 'Recently')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
 * BRANDING & LOGO PANEL
 * ============================================================ */
interface AdminBrandingPanelProps {
  settings: Record<string, string>;
  saving: boolean;
  onChange: (key: string, val: string) => void;
  onUploadAsset: (file: File, prefix: string, targetKey: string) => Promise<void>;
  onSave: () => Promise<void>;
}

export function AdminBrandingPanel({
  settings,
  saving,
  onChange,
  onUploadAsset,
  onSave,
}: AdminBrandingPanelProps) {
  const previewPrimary = settings.primary_color || '#1e3a8a';
  const previewAccent = settings.accent_color || '#c2410c';
  const primaryText = getAccessibleForeground(previewPrimary);
  const accentText = getAccessibleForeground(previewAccent);

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Logo, Store Name &amp; Colors
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Customize how your brand looks across the store, buttons, and footer.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="min-h-[44px] px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 self-start"
        >
          {saving ? 'Saving...' : 'Save Brand Changes'}
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className={`${adminCardClass} p-5 sm:p-6 space-y-5`}>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Store Logo &amp; Banner Image
          </h2>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Store Logo</span>
              <div className="flex items-center gap-3">
                <a
                  href={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                  download="lima-essential-logo.jpg"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => onChange('logo_url', '/lima-logo.jpg')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-blue-400 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Use Default
                </button>
              </div>
            </div>
            <div className="aspect-[3/1] bg-slate-50 dark:bg-slate-950 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 relative flex items-center justify-center p-4 overflow-hidden">
              <img
                src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                alt="Store Logo Preview"
                className="max-h-full max-w-full object-contain rounded-lg"
              />
              <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-slate-900/90 text-white text-[11px] font-semibold">
                Tap to change
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                aria-label="Upload store logo image"
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadAsset(file, 'logo', 'logo_url');
                }}
              />
            </div>
            <input
              type="text"
              value={settings.logo_url || ''}
              onChange={(e) => onChange('logo_url', e.target.value)}
              placeholder="/lima-logo.jpg or https://..."
              className={adminInputClass}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="brand-name" className={adminLabelClass}>Store Name</label>
              <input
                id="brand-name"
                type="text"
                value={settings.logo_text || ''}
                onChange={(e) => onChange('logo_text', e.target.value)}
                placeholder="Lima Essential Variety Store"
                className={adminInputClass}
              />
            </div>
            <div>
              <label htmlFor="brand-motto" className={adminLabelClass}>Store Motto / Slogan</label>
              <input
                id="brand-motto"
                type="text"
                value={settings.brand_motto || ''}
                onChange={(e) => onChange('brand_motto', e.target.value)}
                placeholder="Everyday Essentials, Delivered with Care"
                className={adminInputClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Homepage Background Photo (Optional)
              </span>
              {settings.hero_image_url && (
                <button
                  type="button"
                  onClick={() => onChange('hero_image_url', '')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove Photo
                </button>
              )}
            </div>
            <div className="aspect-video bg-slate-50 dark:bg-slate-950 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 relative flex items-center justify-center overflow-hidden">
              {settings.hero_image_url ? (
                <>
                  <img src={safeImageSrc(settings.hero_image_url)} alt="Hero Preview" className="w-full h-full object-cover" />
                  <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-slate-900/90 text-white text-[11px] font-semibold">
                    Tap to change
                  </span>
                </>
              ) : (
                <div className="text-center space-y-1">
                  <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                  <p className="text-xs text-slate-500">Tap to upload banner photo</p>
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload hero backdrop image"
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadAsset(file, 'hero', 'hero_image_url');
                }}
              />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Store Theme Colors
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Text contrast is adjusted automatically so buttons always stay easy to read.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <input
                  type="color"
                  aria-label="Main brand color"
                  value={previewPrimary}
                  onChange={(e) => onChange('primary_color', e.target.value)}
                  className="w-12 h-12 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent shrink-0"
                />
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Main Color</div>
                  <div
                    className="mt-1 inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold"
                    style={{ backgroundColor: previewPrimary, color: primaryText }}
                  >
                    Button Preview
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <input
                  type="color"
                  aria-label="Highlight color"
                  value={previewAccent}
                  onChange={(e) => onChange('accent_color', e.target.value)}
                  className="w-12 h-12 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent shrink-0"
                />
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Highlight Color</div>
                  <div
                    className="mt-1 inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold"
                    style={{ backgroundColor: previewAccent, color: accentText }}
                  >
                    Badge Preview
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Footer Text
            </h2>
            <div>
              <label htmlFor="footer-tag" className={adminLabelClass}>Short Store Description</label>
              <textarea
                id="footer-tag"
                rows={3}
                value={settings.footer_tagline || ''}
                onChange={(e) => onChange('footer_tagline', e.target.value)}
                placeholder="Your trusted shop for quality everyday essentials..."
                className={`${adminInputClass} resize-none`}
              />
            </div>
            <div>
              <label htmlFor="footer-copy" className={adminLabelClass}>Copyright Line</label>
              <input
                id="footer-copy"
                type="text"
                value={settings.footer_copyright || ''}
                onChange={(e) => onChange('footer_copyright', e.target.value)}
                placeholder="Lima Essential Variety Store. All rights reserved."
                className={adminInputClass}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * REVIEWS & TESTIMONIALS MODERATION PANEL
 * ============================================================ */
interface AdminReviewsPanelProps {
  reviews: ReviewRecord[];
  moderatingReviewId: string | null;
  onRefresh: () => void;
  onModerate: (
    id: string,
    updates: { status?: ReviewStatus; show_on_home?: boolean },
    msg: string
  ) => Promise<void>;
  onRequestDelete: (item: PendingDelete) => void;
}

export function AdminReviewsPanel({
  reviews,
  moderatingReviewId,
  onRefresh,
  onModerate,
  onRequestDelete,
}: AdminReviewsPanelProps) {
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewStatus>('all');

  const counts = {
    all: reviews.length,
    pending: reviews.filter((r) => (r.status || 'pending') === 'pending').length,
    approved: reviews.filter((r) => r.status === 'approved').length,
    rejected: reviews.filter((r) => r.status === 'rejected').length,
  };

  const visibleReviews =
    reviewFilter === 'all'
      ? reviews
      : reviews.filter((r) => (r.status || 'pending') === reviewFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Reviews &amp; Testimonials
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Approve reviews for{' '}
            <Link to="/testimonials" target="_blank" rel="noopener noreferrer" className="text-primary dark:text-blue-400 font-semibold hover:underline">
              All Testimonials
            </Link>{' '}
            or mark them <strong>Feature on Home</strong> to display on your{' '}
            <Link to="/" target="_blank" rel="noopener noreferrer" className="text-primary dark:text-blue-400 font-semibold hover:underline">
              Home Page
            </Link>.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
        >
          <RefreshCcw className="w-4 h-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-950 dark:text-blue-100 leading-relaxed">
        <strong>How Home Page reviews work:</strong> When at least one customer review is marked <strong>Feature on Home</strong>, those live customer reviews replace the starter quotes from Homepage Editor on your landing page.
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          { id: 'all', label: 'All' },
          { id: 'pending', label: 'Waiting Approval' },
          { id: 'approved', label: 'Approved' },
          { id: 'rejected', label: 'Hidden' },
        ] as const).map((tab) => {
          const active = reviewFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReviewFilter(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
              }`}
            >
              {tab.label} ({counts[tab.id]})
            </button>
          );
        })}
      </div>

      {visibleReviews.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-2`}>
          <Star className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No {reviewFilter === 'all' ? '' : `${reviewFilter} `}reviews yet
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            New reviews submitted by customers will wait here until you approve them.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleReviews.map((rev) => {
            const status: ReviewStatus = rev.status || 'pending';
            const isBusy = moderatingReviewId === rev.id;
            const badgeClass =
              status === 'approved'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
                : status === 'rejected'
                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                : 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700';

            return (
              <div key={rev.id} className={`${adminCardClass} p-5 flex flex-col gap-3.5`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {rev.customer_name || 'Customer'}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${badgeClass}`}>
                        {status === 'pending' ? 'Waiting Approval' : status === 'rejected' ? 'Hidden' : 'Approved'}
                      </span>
                      {rev.show_on_home && status === 'approved' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-800">
                          Shown on Home Page
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {rev.product?.name ? `Product: ${rev.product.name}` : 'Store Testimonial'} &middot;{' '}
                      {safeFormatDate(rev.created_at, 'MMM dd, yyyy')}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0" aria-label={`Rated ${rev.rating} out of 5 stars`}>
                    {[...Array(5)].map((_, j) => (
                      <Star
                        key={j}
                        className={`w-4 h-4 ${
                          j < Number(rev.rating || 0)
                            ? 'text-amber-500 fill-amber-400'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 break-words leading-relaxed">
                  &ldquo;{rev.body}&rdquo;
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
                  {!(status === 'approved' && rev.show_on_home) && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onModerate(
                          rev.id,
                          { status: 'approved', show_on_home: true },
                          'Approved and featured on the home page!'
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      Feature on Home
                    </button>
                  )}

                  {status !== 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onModerate(
                          rev.id,
                          { status: 'approved', show_on_home: false },
                          'Approved and added to All Testimonials!'
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve
                    </button>
                  )}

                  {status === 'approved' && rev.show_on_home && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onModerate(
                          rev.id,
                          { show_on_home: false },
                          'Removed from home page (kept on All Testimonials).'
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold"
                    >
                      Remove from Home
                    </button>
                  )}

                  {status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onModerate(
                          rev.id,
                          { status: 'rejected', show_on_home: false },
                          'Review hidden from storefront.'
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-semibold"
                    >
                      Hide
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Delete review by ${rev.customer_name || 'Customer'}`}
                    onClick={() =>
                      onRequestDelete({
                        kind: 'review',
                        id: rev.id,
                        name: `review by ${rev.customer_name || 'Customer'}`,
                      })
                    }
                    className="ml-auto min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
