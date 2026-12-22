import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { fetchOrders, updateOrderStatus, buildWhatsAppOrderUrl, getSignedReceiptUrl } from '../../lib/api';
import { formatNaira } from '../../lib/utils';
import { Package, ChevronDown, ChevronUp, Clock, Truck, CheckCircle, ExternalLink, Zap, X, ShoppingCart, AlertTriangle, Image as ImageIcon, Copy } from 'lucide-react';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { format } from 'date-fns';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function AccountOrders() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const settings = useSiteSettings();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrders, setExpandedOrders] = useState<string[]>([]);
  const [cancelConfirm, setCancelConfirm] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchOrders(user.id)
        .then(setOrders)
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [user]);

  const toggleOrder = (id: string) => {
    setExpandedOrders(prev =>
      prev.includes(id) ? prev.filter(oid => oid !== id) : [...prev, id]
    );
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancelling(true);
    try {
      await updateOrderStatus(orderId, 'cancelled');
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'cancelled' } : o));
      toast.success('Order cancelled successfully.');
    } catch {
      toast.error('Failed to cancel order. Please try again.');
    } finally {
      setCancelling(false);
      setCancelConfirm(null);
    }
  };

  const handleRepurchase = (order: any) => {
    if (!order.order_items?.length) return;
    let count = 0;
    order.order_items.forEach((item: any) => {
      if (item.product) {
        addToCart({ ...item.product, price: item.unit_price }, item.quantity);
        count++;
      }
    });
    toast.success(`${count} item${count !== 1 ? 's' : ''} added to cart!`);
    navigate('/cart');
  };

  const getStatusConfig = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending': return { color: 'bg-amber-100 text-amber-700', icon: Clock };
      case 'processing': return { color: 'bg-blue-100 text-blue-700', icon: Package };
      case 'shipped': return { color: 'bg-indigo-100 text-indigo-700', icon: Truck };
      case 'delivered': return { color: 'bg-green-100 text-green-700', icon: CheckCircle };
      case 'cancelled': return { color: 'bg-red-100 text-red-600', icon: X };
      default: return { color: 'bg-gray-100 text-gray-700', icon: Clock };
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-gray-100 rounded-lg"></div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-40 bg-gray-50 rounded-2xl"></div>
        ))}
      </div>
    );
  }

  const openReceipt = async (orderId: string, path: string) => {
    setLoadingReceiptId(orderId);
    try {
      const url = await getSignedReceiptUrl(path);
      setReceiptPreviewUrl(url);
    } catch {
      toast.error('Could not load receipt image.');
    } finally {
      setLoadingReceiptId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Receipt Preview Modal */}
      {receiptPreviewUrl && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            className="bg-white rounded-3xl p-4 max-w-lg w-full shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-gray-900">Uploaded Payment Receipt</h3>
              <button
                type="button"
                aria-label="Close receipt preview"
                onClick={() => setReceiptPreviewUrl(null)}
                className="p-2 rounded-xl hover:bg-gray-100 text-gray-700"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={receiptPreviewUrl}
              alt="Payment receipt"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-gray-100 border border-gray-200"
            />
          </div>
        </div>
      )}
      {/* Cancel Confirmation Dialog */}
      {cancelConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl">
            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-lg font-black text-gray-900 mb-2">Cancel this order?</h3>
            <p className="text-sm text-gray-500 font-medium mb-6">This action cannot be undone. Your order will be marked as cancelled.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setCancelConfirm(null)}
                className="flex-1 px-4 py-3 border border-gray-200 text-gray-700 rounded-2xl font-bold hover:bg-gray-50 transition-all"
              >
                Keep Order
              </button>
              <button
                onClick={() => handleCancelOrder(cancelConfirm)}
                disabled={cancelling}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 transition-all disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-3xl font-black text-gray-900 tracking-tight leading-none mb-2">Order History</h2>
        <p className="text-sm font-medium text-gray-600">Track and manage your recent purchases</p>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-24 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-200">
          <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Package className="w-10 h-10 text-gray-400" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">No orders found</h3>
          <p className="text-gray-600 font-medium mb-8">You haven't placed any orders yet.</p>
          <Link to="/shop" className="inline-block px-8 py-4 bg-primary text-primary-foreground rounded-2xl font-bold hover:bg-primary/90 transition-all">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const isExpanded = expandedOrders.includes(order.id);
            const statusCfg = getStatusConfig(order.status);
            const StatusIcon = statusCfg.icon;
            const isPending = order.status?.toLowerCase() === 'pending';

            return (
              <div
                key={order.id}
                className={`group border transition-all duration-300 overflow-hidden ${isExpanded ? 'bg-white border-primary/20 shadow-2xl shadow-primary/5 rounded-[32px]' : 'bg-white border-gray-100 hover:border-gray-200 rounded-2xl hover:shadow-lg'}`}
              >
                {/* Header Strip */}
                <div
                  onClick={() => toggleOrder(order.id)}
                  className="p-4 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl flex items-center justify-center transition-colors ${isExpanded ? 'bg-primary text-primary-foreground' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 group-hover:bg-gray-200 dark:group-hover:bg-gray-700'}`}>
                      <Package className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-0.5">
                        <span className="truncate">Order #{String(order.id || '').slice(0, 8).toUpperCase()}</span>
                        <button
                          type="button"
                          aria-label={`Copy order number ${String(order.id || '').slice(0, 8).toUpperCase()}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(order.id).then(() => toast.success('Full order ID copied!'));
                          }}
                          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 hover:text-primary shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                        {order.created_at && !Number.isNaN(new Date(order.created_at).getTime())
                          ? format(new Date(order.created_at), 'MMM dd, yyyy')
                          : 'Recent Order'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto">
                    <div className="hidden lg:flex items-center -space-x-3">
                      {order.order_items?.slice(0, 3).map((item: any, i: number) => (
                        <div key={item.id} className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-900 bg-gray-50 overflow-hidden shadow-sm" style={{ zIndex: 3 - i }}>
                          <img src={item.product?.image_url} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {order.order_items?.length > 3 && (
                        <div className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-900 bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-bold text-gray-700 dark:text-gray-200 z-0">
                          +{order.order_items.length - 3}
                        </div>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0">
                      <div className="font-black text-gray-900 dark:text-white text-sm sm:text-base">{formatNaira(order.total_amount)}</div>
                      <div className={`flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight sm:mt-1 ${statusCfg.color}`}>
                        <StatusIcon className="w-3 h-3 mr-1" aria-hidden="true" />
                        {order.status}
                      </div>
                    </div>

                    <div className="text-gray-500 dark:text-gray-400 shrink-0">
                      {isExpanded ? <ChevronUp className="w-5 h-5" aria-hidden="true" /> : <ChevronDown className="w-5 h-5" aria-hidden="true" />}
                    </div>
                  </div>
                </div>

                {/* Details Section */}
                {isExpanded && (
                  <div className="px-4 sm:px-6 pb-5 sm:pb-6">
                    <div className="h-px bg-gray-100 dark:bg-gray-800 mb-5" />

                    <div className="grid lg:grid-cols-3 gap-8 mb-8">
                      <div className="lg:col-span-2 space-y-4 min-w-0">
                        <h4 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 mb-3">Order Items</h4>
                        {order.order_items?.map((item: any) => (
                          <div key={item.id} className="flex items-center gap-3 sm:gap-4 group/item min-w-0">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gray-50 dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700 shrink-0">
                              <img src={item.product?.image_url} alt="" className="w-full h-full object-cover transition-transform group-hover/item:scale-110" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h5 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base truncate">{item.product?.name}</h5>
                              <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">{item.quantity} unit{item.quantity > 1 ? 's' : ''} × {formatNaira(item.unit_price)}</div>
                            </div>
                            <div className="text-sm font-black text-gray-900 dark:text-white shrink-0">{formatNaira(item.unit_price * item.quantity)}</div>
                          </div>
                        ))}

                        {(order.customer_name || order.customer_phone || order.delivery_address || order.shipping_location) && (
                          <div className="mt-5 p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 space-y-1.5 text-xs sm:text-sm">
                            <div className="text-[11px] font-black uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1">
                              Delivery Details
                            </div>
                            {order.customer_name && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Recipient: <span className="font-bold text-gray-900 dark:text-white">{order.customer_name}</span>
                              </div>
                            )}
                            {order.customer_phone && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Phone: <span className="font-bold text-gray-900 dark:text-white">{order.customer_phone}</span>
                              </div>
                            )}
                            {order.shipping_location && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Zone: <span className="font-bold text-gray-900 dark:text-white">{order.shipping_location}</span>
                              </div>
                            )}
                            {order.delivery_address && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Address: <span className="font-bold text-gray-900 dark:text-white">{order.delivery_address}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-5 sm:p-6 border border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-black uppercase tracking-widest text-gray-600 mb-4">Payment Summary</h4>
                        <div className="space-y-3">
                          <div className="flex justify-between text-sm font-medium text-gray-500">
                            <span>Order Subtotal</span>
                            <span>{formatNaira(order.total_amount - (order.shipping_fee || 0))}</span>
                          </div>
                          <div className="flex justify-between text-sm font-medium text-gray-500">
                            <span>Shipping{order.shipping_location ? ` (${order.shipping_location})` : ''}</span>
                            <span>{formatNaira(order.shipping_fee || 0)}</span>
                          </div>
                          {order.payment_method && (
                            <div className="flex justify-between text-xs font-semibold text-gray-500">
                              <span>Payment</span>
                              <span className="text-gray-800">{order.payment_method}</span>
                            </div>
                          )}
                          {order.payment_status && (
                            <div className="flex justify-between text-xs font-semibold text-gray-600">
                              <span>Payment Status</span>
                              <span className={order.payment_status === 'confirmed' ? 'text-green-700 font-bold' : 'text-amber-800 font-bold'}>
                                {order.payment_status === 'confirmed' ? 'Confirmed' : 'Pending Verification'}
                              </span>
                            </div>
                          )}
                          {order.payment_receipt_url && (
                            <div className="flex items-center justify-between text-xs font-semibold text-gray-600 pt-1">
                              <span>Transfer Receipt</span>
                              <button
                                type="button"
                                disabled={loadingReceiptId === order.id}
                                onClick={() => openReceipt(order.id, order.payment_receipt_url)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary text-primary-foreground rounded-lg font-bold hover:bg-primary/90 disabled:opacity-50"
                              >
                                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                {loadingReceiptId === order.id ? 'Loading...' : 'View Receipt'}
                              </button>
                            </div>
                          )}
                          {order.points_redeemed > 0 && (
                            <div className="flex justify-between text-sm font-bold text-amber-600">
                              <span>Points Redeemed</span>
                              <span>-{order.points_redeemed}pts</span>
                            </div>
                          )}
                          {order.discount_code && (
                            <div className="flex justify-between text-sm font-bold text-rose-500">
                              <span>Voucher ({order.discount_code})</span>
                              <Zap className="w-3.5 h-3.5 inline ml-1 fill-rose-500" />
                            </div>
                          )}
                          <div className="h-px bg-gray-200 my-2" />
                          <div className="flex justify-between items-center">
                            <span className="font-black text-gray-900">Order Total</span>
                            <span className="text-xl font-black text-primary">{formatNaira(order.total_amount)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-6 border-t border-gray-50 gap-4">
                      <Link
                        to={`/track-order?id=${order.id}`}
                        className="inline-flex items-center text-xs font-bold text-primary hover:underline"
                      >
                        View Public Tracking Page
                        <ExternalLink className="w-3 h-3 ml-1" />
                      </Link>
                      <div className="flex flex-wrap gap-3">
                        {isPending && (
                          <a
                            href={buildWhatsAppOrderUrl(
                              settings.whatsapp_number,
                              {
                                id: order.id,
                                customerName: order.customer_name,
                                customerPhone: order.customer_phone,
                                shippingLocation: order.shipping_location,
                                deliveryAddress: order.delivery_address,
                                paymentMethod: order.payment_method,
                                paymentReference: order.payment_reference,
                                shippingFee: order.shipping_fee,
                                totalAmount: order.total_amount,
                              },
                              (order.order_items || []).map((it: any) => ({
                                name: it.product?.name || 'Item',
                                quantity: it.quantity,
                                unitPrice: it.unit_price,
                              }))
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5"
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                            Confirm on WhatsApp
                          </a>
                        )}
                        {isPending && (
                          <button
                            onClick={() => setCancelConfirm(order.id)}
                            className="px-5 py-2 border border-red-200 text-red-600 rounded-xl text-xs font-bold hover:bg-red-50 transition-all"
                          >
                            Cancel Order
                          </button>
                        )}
                        <button
                          onClick={() => handleRepurchase(order)}
                          className="px-6 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                          Repurchase Items
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
