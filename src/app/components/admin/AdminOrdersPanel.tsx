import { useState, useMemo } from 'react';
import {
  Search,
  CheckCircle2,
  FileImage,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  Package,
  Save,
  X,
} from 'lucide-react';
import { WhatsAppIcon } from '../WhatsAppIcon';
import { formatNaira } from '../../../lib/utils';
import { sanitizeWhatsAppNumber, safeImageSrc } from '../../../lib/security';
import {
  adminCardClass,
  adminInputClass,
  getOrderStatusBadge,
  safeFormatDate,
} from './adminShared';

interface AdminOrdersPanelProps {
  orders: any[];
  loadingReceiptId: string | null;
  onOrderStatusChange: (id: string, status: string) => Promise<void>;
  onPaymentStatusChange: (id: string, paymentStatus: string) => Promise<void>;
  onSaveAdminNote: (id: string, note: string) => Promise<void>;
  onViewReceipt: (orderId: string, receiptPath: string) => Promise<void>;
  onExportCsv: () => void;
}

export function AdminOrdersPanel({
  orders,
  loadingReceiptId,
  onOrderStatusChange,
  onPaymentStatusChange,
  onSaveAdminNote,
  onViewReceipt,
  onExportCsv,
}: AdminOrdersPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((o) => (o.status || 'pending') === 'pending').length,
      processing: orders.filter((o) => o.status === 'processing').length,
      shipped: orders.filter((o) => o.status === 'shipped').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      unconfirmed_pay: orders.filter((o) => o.status !== 'cancelled' && o.payment_status !== 'confirmed').length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (statusFilter === 'unconfirmed_pay') {
        if (ord.status === 'cancelled' || ord.payment_status === 'confirmed') return false;
      } else if (statusFilter !== 'all' && (ord.status || 'pending') !== statusFilter) {
        return false;
      }

      if (!q) return true;
      const orderRef = String(ord.id || '').toLowerCase();
      const shortCode = `ord-${orderRef.slice(0, 8)}`;
      return (
        orderRef.includes(q) ||
        shortCode.includes(q) ||
        String(ord.customer_name || '').toLowerCase().includes(q) ||
        String(ord.customer_phone || '').toLowerCase().includes(q) ||
        String(ord.payment_reference || '').toLowerCase().includes(q) ||
        String(ord.shipping_location || '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const handleSaveNote = async (orderId: string, currentValue: string) => {
    setSavingNoteId(orderId);
    try {
      await onSaveAdminNote(orderId, currentValue);
    } finally {
      setSavingNoteId(null);
    }
  };

  const renderOrderItems = (ord: any) => {
    const items = Array.isArray(ord.order_items) ? ord.order_items : [];
    const currentNote = noteDrafts[ord.id] ?? (ord.admin_note || '');
    const buyerPhone = sanitizeWhatsAppNumber(ord.customer_phone);
    const waLink = buyerPhone
      ? `https://wa.me/${buyerPhone}?text=${encodeURIComponent(
          `Hello ${ord.customer_name || ''}, here is an update on your Lima Essential order #${String(ord.id || '')
            .slice(0, 8)
            .toUpperCase()} (${formatNaira(ord.total_amount)}):`
        )}`
      : null;

    return (
      <div className="bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Ordered Items */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Package className="w-4 h-4 text-primary" aria-hidden="true" />
              Items Ordered ({items.length})
            </h4>
            {items.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No item breakdown found for this order.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item: any) => {
                  const itemName = item.product?.name || item.product_name || 'Product';
                  const imgSrc = item.product?.image_url ? safeImageSrc(item.product.image_url) : '';
                  return (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {imgSrc ? (
                          <img src={imgSrc} alt={itemName} className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{itemName}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.quantity} &times; {formatNaira(item.unit_price)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {formatNaira(Number(item.unit_price || 0) * Number(item.quantity || 1))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 dark:divide-slate-800 text-xs space-y-1">
              {Number(ord.shipping_fee || 0) > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400 tabular-nums">
                  <span>Delivery fee ({ord.shipping_location || 'Standard'})</span>
                  <span>{formatNaira(ord.shipping_fee)}</span>
                </div>
              )}
              {ord.discount_code && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount code</span>
                  <span className="font-semibold">{ord.discount_code}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 dark:text-white tabular-nums pt-1">
                <span>Order Total</span>
                <span>{formatNaira(ord.total_amount)}</span>
              </div>
            </div>
          </div>

          {/* Delivery Info & Internal Team Note */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                Delivery &amp; Buyer Details
              </h4>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {ord.customer_name || 'Customer'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {ord.delivery_address || 'No street address provided'}
                {ord.shipping_location ? ` (${ord.shipping_location})` : ''}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {ord.customer_phone && (
                  <a
                    href={`tel:${ord.customer_phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    Call {ord.customer_phone}
                  </a>
                )}
                {waLink && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                    Message on WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label
                htmlFor={`order-note-${ord.id}`}
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                Internal Team / Rider Note (Saved in Database)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id={`order-note-${ord.id}`}
                  type="text"
                  value={currentNote}
                  onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                  placeholder="e.g. Sent with dispatch rider at 2:30 PM..."
                  className={adminInputClass}
                />
                <button
                  type="button"
                  disabled={savingNoteId === ord.id}
                  onClick={() => handleSaveNote(ord.id, currentNote)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 shrink-0"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {savingNoteId === ord.id ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Customer Orders
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Check bank transfers, see ordered items, and update delivery progress ({orders.length} total)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print List
          </button>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className={`${adminCardClass} p-4 space-y-3`}>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order number, customer name, phone, transfer reference, or location..."
            aria-label="Search orders"
            className={`${adminInputClass} pl-10 pr-10`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'unconfirmed_pay', label: `Needs Payment Check (${counts.unconfirmed_pay})` },
            { id: 'processing', label: `Preparing (${counts.processing})` },
            { id: 'shipped', label: `Out for Delivery (${counts.shipped})` },
            { id: 'delivered', label: `Delivered (${counts.delivered})` },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-2`}>
          <p className="text-base font-bold text-slate-900 dark:text-white">No matching orders</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {orders.length === 0
              ? 'Customer orders will appear here as soon as someone completes checkout.'
              : 'Try clearing your search or choosing a different status filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile & Tablet Card View (< lg) */}
          <div className="lg:hidden space-y-4">
            {filteredOrders.map((ord) => {
              const isConfirmed = ord.payment_status === 'confirmed';
              const isExpanded = expandedOrderId === ord.id;
              const badge = getOrderStatusBadge(ord.status);
              const itemCount = Array.isArray(ord.order_items) ? ord.order_items.length : 0;

              return (
                <div key={ord.id} className={`${adminCardClass} overflow-hidden`}>
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-base text-slate-900 dark:text-white tabular-nums">
                            #{String(ord.id || '').slice(0, 8).toUpperCase()}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {safeFormatDate(ord.created_at, 'MMM dd, yyyy · h:mm a')}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatNaira(ord.total_amount)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {itemCount} item{itemCount === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>

                    <div className="text-sm text-slate-800 dark:text-slate-200 space-y-0.5">
                      <p className="font-semibold">{ord.customer_name || 'Customer'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {ord.customer_phone || 'No phone'} &middot; {ord.shipping_location || 'Berger'}
                      </p>
                      {ord.payment_reference && (
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                          Transfer ref: {ord.payment_reference}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onPaymentStatusChange(ord.id, isConfirmed ? 'pending_verification' : 'confirmed')
                        }
                        className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border ${
                          isConfirmed
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {isConfirmed ? 'Payment Confirmed' : 'Confirm Payment'}
                      </button>

                      {ord.payment_receipt_url && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(ord.id, ord.payment_receipt_url)}
                          disabled={loadingReceiptId === ord.id}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-blue-50 text-blue-800 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800 disabled:opacity-60"
                        >
                          <FileImage className="w-3.5 h-3.5" aria-hidden="true" />
                          {loadingReceiptId === ord.id ? 'Loading...' : 'View Receipt'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <select
                        aria-label={`Delivery status for order ${String(ord.id || '').slice(0, 8)}`}
                        value={ord.status || 'pending'}
                        onChange={(e) => onOrderStatusChange(ord.id, e.target.value)}
                        className="flex-1 min-h-[42px] px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Preparing Order</option>
                        <option value="shipped">Out for Delivery</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1"
                      >
                        <span>{isExpanded ? 'Hide Details' : 'Items & Note'}</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && renderOrderItems(ord)}
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= lg) */}
          <div className={`hidden lg:block ${adminCardClass} overflow-hidden`}>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Order</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Customer &amp; Area</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Payment</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Total</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Delivery Status</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredOrders.map((ord) => {
                  const isConfirmed = ord.payment_status === 'confirmed';
                  const isExpanded = expandedOrderId === ord.id;
                  const itemCount = Array.isArray(ord.order_items) ? ord.order_items.length : 0;

                  return (
                    <>
                      <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-4 align-top">
                          <div className="font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                            #{String(ord.id || '').slice(0, 8).toUpperCase()}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {safeFormatDate(ord.created_at, 'MMM dd, h:mm a')}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {itemCount} item{itemCount === 1 ? '' : 's'}
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {ord.customer_name || 'Customer'}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            {ord.customer_phone || 'No phone'}
                          </div>
                          <div className="text-xs text-primary dark:text-blue-400 mt-0.5">
                            {ord.shipping_location || 'Berger'}
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top space-y-1.5">
                          <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            {ord.payment_method || 'Manual Bank Transfer'}
                          </div>
                          {ord.payment_reference && (
                            <div className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                              Ref: {ord.payment_reference}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onPaymentStatusChange(ord.id, isConfirmed ? 'pending_verification' : 'confirmed')
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                isConfirmed
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
                                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {isConfirmed ? 'Paid' : 'Confirm Paid'}
                            </button>
                            {ord.payment_receipt_url && (
                              <button
                                type="button"
                                onClick={() => onViewReceipt(ord.id, ord.payment_receipt_url)}
                                disabled={loadingReceiptId === ord.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800 disabled:opacity-60"
                              >
                                <FileImage className="w-3.5 h-3.5" aria-hidden="true" />
                                {loadingReceiptId === ord.id ? '...' : 'Receipt'}
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatNaira(ord.total_amount)}
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <select
                            aria-label={`Order status for ${String(ord.id || '').slice(0, 8)}`}
                            value={ord.status || 'pending'}
                            onChange={(e) => onOrderStatusChange(ord.id, e.target.value)}
                            className="px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white"
                          >
                            <option value="pending">Pending</option>
                            <option value="processing">Preparing Order</option>
                            <option value="shipped">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>

                        <td className="px-5 py-4 align-top text-right">
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <span>{isExpanded ? 'Close' : 'View'}</span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${ord.id}-details`}>
                          <td colSpan={6} className="p-0">
                            {renderOrderItems(ord)}
                          </td>
                        </tr>
                      )}
                    </>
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
