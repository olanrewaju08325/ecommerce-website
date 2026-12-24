import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Zap,
  AlertTriangle,
  Image as ImageIcon,
  RefreshCcw,
  X,
  Minus,
  Clock,
} from 'lucide-react';
import { Product } from '../../data/products';
import { formatNaira } from '../../../lib/utils';
import { safeImageSrc } from '../../../lib/security';
import {
  adminCardClass,
  adminInputClass,
  adminLabelClass,
  PendingDelete,
} from './adminShared';

interface ProductFormState {
  name: string;
  price: string;
  sale_price: string;
  description: string;
  category: string;
  image_url: string;
  inStock: boolean;
  stock_quantity: string;
  is_flash_sale: boolean;
  flash_sale_ends_at: string;
  is_preorder: boolean;
  preorder_release_date: string;
  preorder_starts_at: string;
  preorder_max_per_user: string;
  tags: string;
}

interface AdminProductsListProps {
  products: Product[];
  categories: any[];
  selectedProductIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onBulkDelete: () => void;
  onAddNew: () => void;
  onEdit: (product: Product) => void;
  onQuickStockChange: (product: Product, nextQty: number) => Promise<void>;
  onRequestDelete: (item: PendingDelete) => void;
}

export function AdminProductsListPanel({
  products,
  categories,
  selectedProductIds,
  onToggleSelect,
  onSelectAll,
  onBulkDelete,
  onAddNew,
  onEdit,
  onQuickStockChange,
  onRequestDelete,
}: AdminProductsListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [updatingStockId, setUpdatingStockId] = useState<string | null>(null);

  const categoryNames = useMemo(() => {
    const names = new Set<string>();
    categories.forEach((c) => c?.name && names.add(c.name));
    products.forEach((p) => p?.category && names.add(p.category));
    return Array.from(names);
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      const qty = p.stock_quantity ?? 0;
      if (stockFilter === 'out' && qty > 0) return false;
      if (stockFilter === 'low' && (qty <= 0 || qty > 5)) return false;
      if (stockFilter === 'in' && qty <= 5) return false;

      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        (Array.isArray(p.tags) && p.tags.some((t) => String(t).toLowerCase().includes(q)))
      );
    });
  }, [products, searchQuery, categoryFilter, stockFilter]);

  const adjustStock = async (product: Product, delta: number) => {
    const current = Math.max(0, Number(product.stock_quantity ?? 0));
    const next = Math.max(0, current + delta);
    if (next === current) return;
    setUpdatingStockId(product.id);
    try {
      await onQuickStockChange(product, next);
    } finally {
      setUpdatingStockId(null);
    }
  };

  const renderStockBadge = (qty: number) => {
    if (qty <= 0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800">
          Out of Stock
        </span>
      );
    }
    if (qty <= 5) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700 tabular-nums">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          Low Stock ({qty})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800 tabular-nums">
        In Stock ({qty})
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Products &amp; Stock
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Add items, adjust prices, or quickly update stock quantities ({products.length} total)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedProductIds.length > 0 && (
            <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3.5 py-2">
              <span className="text-xs font-semibold text-rose-800 dark:text-rose-200 tabular-nums">
                {selectedProductIds.length} selected
              </span>
              <button
                type="button"
                onClick={onBulkDelete}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Delete Selected
              </button>
              <button
                type="button"
                onClick={() => onSelectAll([])}
                className="text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline px-1"
              >
                Clear
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Product
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className={`${adminCardClass} p-4 space-y-3`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by name, category, or tag..."
              aria-label="Search products"
              className={`${adminInputClass} pl-10 pr-10`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear product search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={adminInputClass}
          >
            <option value="all">All Categories</option>
            {categoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Stock' },
            { id: 'in', label: 'Well Stocked' },
            { id: 'low', label: 'Low Stock (1–5)' },
            { id: 'out', label: 'Out of Stock' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStockFilter(tab.id as any)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                stockFilter === tab.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-3`}>
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {products.length === 0 ? 'No products in your store yet' : 'No products match your search'}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {products.length === 0
              ? 'Add your first product so customers can start shopping.'
              : 'Try clearing your search or switching category/stock filters.'}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add First Product
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Cards (< lg) */}
          <div className="lg:hidden space-y-3">
            {filteredProducts.map((product) => {
              const qty = product.stock_quantity ?? 0;
              const isBusy = updatingStockId === product.id;
              return (
                <div key={product.id} className={`${adminCardClass} p-4 space-y-3`}>
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${product.name}`}
                      checked={selectedProductIds.includes(product.id)}
                      onChange={() => onToggleSelect(product.id)}
                      className="mt-1 w-5 h-5 rounded border-slate-300 text-primary shrink-0"
                    />
                    <img
                      src={safeImageSrc(product.image_url, '/lima-logo.jpg')}
                      alt={product.name}
                      className="w-16 h-16 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">
                          {product.name}
                        </h3>
                        {product.is_preorder && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 text-[11px] font-semibold shrink-0">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Pre-Order
                          </span>
                        )}
                        {product.is_flash_sale && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 text-[11px] font-semibold shrink-0">
                            <Zap className="w-3 h-3" aria-hidden="true" />
                            Sale
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{product.category}</p>
                      <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatNaira(product.sale_price ?? product.price)}
                        </span>
                        {product.sale_price && (
                          <span className="text-xs line-through text-slate-400">{formatNaira(product.price)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      {renderStockBadge(qty)}
                      <div className="inline-flex items-center rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden">
                        <button
                          type="button"
                          disabled={isBusy || qty <= 0}
                          aria-label={`Decrease stock for ${product.name}`}
                          onClick={() => adjustStock(product, -1)}
                          className="w-9 h-9 flex items-center justify-center bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Increase stock for ${product.name}`}
                          onClick={() => adjustStock(product, 1)}
                          className="w-9 h-9 flex items-center justify-center bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-slate-100 border-l border-slate-300 dark:border-slate-700 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => onRequestDelete({ kind: 'product', id: product.id, name: product.name })}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= lg) */}
          <div className={`hidden lg:block ${adminCardClass} overflow-hidden`}>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3.5 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={
                        filteredProducts.length > 0 &&
                        filteredProducts.every((p) => selectedProductIds.includes(p.id))
                      }
                      onChange={(e) =>
                        onSelectAll(e.target.checked ? filteredProducts.map((p) => p.id) : [])
                      }
                      className="w-4 h-4 rounded border-slate-300 text-primary"
                    />
                  </th>
                  <th className="px-4 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Product</th>
                  <th className="px-4 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Price</th>
                  <th className="px-4 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Stock &amp; Quick Adjust</th>
                  <th className="px-4 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredProducts.map((product) => {
                  const qty = product.stock_quantity ?? 0;
                  const isBusy = updatingStockId === product.id;
                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        selectedProductIds.includes(product.id) ? 'bg-primary/[0.04]' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={selectedProductIds.includes(product.id)}
                          onChange={() => onToggleSelect(product.id)}
                          className="w-4 h-4 rounded border-slate-300 text-primary"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={safeImageSrc(product.image_url, '/lima-logo.jpg')}
                            alt={product.name}
                            className="w-12 h-12 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                {product.name}
                              </span>
                              {product.is_preorder && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 text-[11px] font-semibold">
                                  <Clock className="w-3 h-3" aria-hidden="true" /> Pre-Order
                                </span>
                              )}
                              {product.is_flash_sale && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 text-[11px] font-semibold">
                                  <Zap className="w-3 h-3" aria-hidden="true" /> Flash Sale
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {product.category}
                              {product.tags?.length ? ` · ${product.tags.slice(0, 2).join(', ')}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatNaira(product.price)}
                        </div>
                        {product.sale_price && (
                          <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                            Sale: {formatNaira(product.sale_price)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          {renderStockBadge(qty)}
                          <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden">
                            <button
                              type="button"
                              disabled={isBusy || qty <= 0}
                              aria-label={`Decrease stock for ${product.name}`}
                              onClick={() => adjustStock(product, -1)}
                              className="w-7 h-7 flex items-center justify-center bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 disabled:opacity-40"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Increase stock for ${product.name}`}
                              onClick={() => adjustStock(product, 1)}
                              className="w-7 h-7 flex items-center justify-center bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border-l border-slate-300 dark:border-slate-700 disabled:opacity-40"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEdit(product)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                          >
                            <Edit className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${product.name}`}
                            onClick={() =>
                              onRequestDelete({ kind: 'product', id: product.id, name: product.name })
                            }
                            className="p-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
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

interface AdminProductFormProps {
  editingId: string | null;
  product: ProductFormState;
  categories: any[];
  uploading: boolean;
  onChange: (next: ProductFormState) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onCancelEdit: () => void;
}

export function AdminProductFormPanel({
  editingId,
  product,
  categories,
  uploading,
  onChange,
  onImageUpload,
  onSubmit,
  onCancelEdit,
}: AdminProductFormProps) {
  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {editingId ? 'Edit Product' : 'Add New Product'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {editingId
              ? 'Update details, price, or stock count and save your changes.'
              : 'Fill in the details below to publish a new product in your online store.'}
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 text-sm font-semibold hover:bg-rose-100 self-start"
          >
            Cancel Editing
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} className="grid lg:grid-cols-3 gap-6">
        {/* Left Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-5`}>
            <div>
              <label htmlFor="prod-name" className={adminLabelClass}>
                Product Name
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={product.name}
                onChange={(e) => onChange({ ...product, name: e.target.value })}
                placeholder="e.g. Electric Kettle 2L Stainless Steel"
                className={adminInputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-price" className={adminLabelClass}>
                  Regular Price (₦)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={product.price}
                  onChange={(e) => onChange({ ...product, price: e.target.value })}
                  placeholder="15000"
                  className={adminInputClass}
                />
              </div>
              <div>
                <label htmlFor="prod-sale-price" className={adminLabelClass}>
                  Discount / Sale Price (Optional, ₦)
                </label>
                <input
                  id="prod-sale-price"
                  type="number"
                  min="0"
                  step="any"
                  value={product.sale_price}
                  onChange={(e) => onChange({ ...product, sale_price: e.target.value })}
                  placeholder="Leave blank if no discount"
                  className={adminInputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className={adminLabelClass}>
                Product Description
              </label>
              <textarea
                id="prod-desc"
                rows={5}
                required
                value={product.description}
                onChange={(e) => onChange({ ...product, description: e.target.value })}
                placeholder="Tell customers what the item is, size/specs, and why they will love it..."
                className={`${adminInputClass} resize-y`}
              />
            </div>

            <div>
              <label htmlFor="prod-tags" className={adminLabelClass}>
                Highlight Labels (Optional, separated by commas)
              </label>
              <input
                id="prod-tags"
                type="text"
                value={product.tags}
                onChange={(e) => onChange({ ...product, tags: e.target.value })}
                placeholder="e.g. Featured, New, Best Seller"
                className={adminInputClass}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Adding &ldquo;Featured&rdquo; or &ldquo;Best Seller&rdquo; helps highlight this item on the home page.
              </p>
            </div>
          </div>
        </div>

        {/* Right Photo & Category/Stock */}
        <div className="space-y-6">
          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <span className={adminLabelClass}>Product Photo</span>
            <div className="aspect-square bg-slate-50 dark:bg-slate-950 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center p-4 relative overflow-hidden group">
              {product.image_url ? (
                <>
                  <img
                    src={safeImageSrc(product.image_url)}
                    alt="Product preview"
                    className="w-full h-full object-contain rounded-xl"
                  />
                  <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shadow">
                    <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Tap to change photo
                  </span>
                </>
              ) : (
                <div className="text-center space-y-2">
                  <div className="w-14 h-14 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto">
                    <ImageIcon className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Tap to upload product photo
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    JPG, PNG, or WebP (max 5 MB)
                  </p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                aria-label="Upload product photo"
                onChange={onImageUpload}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </div>

            {uploading && (
              <p className="text-xs font-semibold text-primary dark:text-blue-400 text-center">
                Uploading photo, please wait...
              </p>
            )}

            <div>
              <label htmlFor="prod-image-url" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Or paste image link
              </label>
              <input
                id="prod-image-url"
                type="text"
                value={product.image_url}
                onChange={(e) => onChange({ ...product, image_url: e.target.value })}
                placeholder="https://..."
                className={adminInputClass}
              />
            </div>
          </div>

          <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
            <div>
              <label htmlFor="prod-cat" className={adminLabelClass}>
                Category
              </label>
              <select
                id="prod-cat"
                value={product.category}
                onChange={(e) => onChange({ ...product, category: e.target.value })}
                className={adminInputClass}
              >
                {categories.length > 0 ? (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))
                ) : (
                  <option value={product.category || 'General'}>{product.category || 'General'}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="prod-stock" className={adminLabelClass}>
                Quantity Available (Stock)
              </label>
              <input
                id="prod-stock"
                type="number"
                min="0"
                required
                value={product.stock_quantity}
                onChange={(e) => onChange({ ...product, stock_quantity: e.target.value })}
                className={adminInputClass}
              />
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-rose-600" aria-hidden="true" />
                    Limited-Time Flash Sale
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Feature this item in the Flash Sales countdown
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    aria-label="Enable limited-time flash sale"
                    className="sr-only peer"
                    checked={product.is_flash_sale}
                    onChange={(e) => onChange({ ...product, is_flash_sale: e.target.checked })}
                  />
                  <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-rose-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              {product.is_flash_sale && (
                <div>
                  <label htmlFor="prod-flash-end" className={adminLabelClass}>
                    Flash Sale End Date &amp; Time
                  </label>
                  <input
                    id="prod-flash-end"
                    type="datetime-local"
                    required={product.is_flash_sale}
                    value={product.flash_sale_ends_at}
                    onChange={(e) => onChange({ ...product, flash_sale_ends_at: e.target.value })}
                    className={adminInputClass}
                  />
                </div>
              )}
            </div>

            {/* Pre-Order / Early Release Drop Toggle */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    Pre-Order / Early Release Item
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Buyers tap fast to reserve before release day
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    aria-label="Enable early-release pre-order"
                    className="sr-only peer"
                    checked={product.is_preorder}
                    onChange={(e) => onChange({ ...product, is_preorder: e.target.checked })}
                  />
                  <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-amber-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              {product.is_preorder && (
                <div className="space-y-3 pt-1">
                  <div>
                    <label htmlFor="prod-po-release" className={adminLabelClass}>
                      Release / Shipping Date
                    </label>
                    <input
                      id="prod-po-release"
                      type="date"
                      required={product.is_preorder}
                      value={product.preorder_release_date}
                      onChange={(e) =>
                        onChange({ ...product, preorder_release_date: e.target.value })
                      }
                      className={adminInputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prod-po-start" className={adminLabelClass}>
                      Drop Opening Time (Optional)
                    </label>
                    <input
                      id="prod-po-start"
                      type="datetime-local"
                      value={product.preorder_starts_at}
                      onChange={(e) =>
                        onChange({ ...product, preorder_starts_at: e.target.value })
                      }
                      className={adminInputClass}
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Leave blank to allow fastest-tap pre-orders immediately.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="prod-po-limit" className={adminLabelClass}>
                      Max Units Per Customer
                    </label>
                    <input
                      id="prod-po-limit"
                      type="number"
                      min="1"
                      max="20"
                      value={product.preorder_max_per_user}
                      onChange={(e) =>
                        onChange({ ...product, preorder_max_per_user: e.target.value })
                      }
                      className={adminInputClass}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] py-3 px-5 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-xl shadow-sm transition-colors text-sm"
          >
            {editingId ? 'Save Product Changes' : 'Publish Product to Store'}
          </button>
        </div>
      </form>
    </div>
  );
}
