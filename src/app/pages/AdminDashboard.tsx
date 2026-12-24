import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  Plus,
  Settings as SettingsIcon,
  LogOut,
  ShoppingBag,
  Mail,
  MessageSquare,
  Percent,
  Users,
  Image as ImageIcon,
  Menu,
  X,
  Bell,
  Star,
  RefreshCcw,
  Truck,
  LayoutTemplate,
  AlertTriangle,
  ExternalLink,
  FolderOpen,
  RotateCcw,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchProducts,
  createProduct,
  deleteProduct,
  fetchAllOrders,
  updateOrderStatus,
  updateOrderPaymentStatus,
  updateOrderAdminNote,
  updateProduct,
  fetchSiteSettings,
  saveSiteSettingsBulk,
  fetchDiscountCodes,
  toggleDiscountCode,
  createDiscountCode,
  deleteDiscountCode,
  fetchNewsletterSubscribers,
  fetchContactMessages,
  markContactMessageRead,
  updateContactMessageNote,
  deleteContactMessage,
  fetchRevenueData,
  uploadProductImage,
  uploadSiteAsset,
  createCategory,
  updateCategory,
  deleteCategory,
  getSignedReceiptUrl,
  fetchAllReviews,
  moderateReview,
  deleteReview,
  fetchAdminLogs,
  logAdminAction,
  fetchAllRefundRequests,
  updateRefundRequest,
  fetchAllPreorderClaims,
  releaseExpiredPreorderHolds,
  type ReviewRecord,
  type ReviewStatus,
  type RefundRequestRecord,
  type RefundStatus,
  type PreorderClaimRecord,
} from '../../lib/api';
import { Product } from '../data/products';
import { toast } from 'sonner';
import { formatNaira, formatOrderCode } from '../../lib/utils';
import { useSiteSettingsContext } from '../context/SiteSettingsContext';
import { format } from 'date-fns';
import { supabase, isUsingMockSupabase } from '../../lib/supabase';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { AdminShippingPaymentPanel } from '../components/AdminShippingPaymentPanel';
import { AdminLandingEditor } from '../components/AdminLandingEditor';
import { safeImageSrc } from '../../lib/security';
import {
  AdminView,
  PendingDelete,
  downloadCsv,
  safeFormatDate,
} from '../components/admin/adminShared';
import { AdminOverviewPanel } from '../components/admin/AdminOverviewPanel';
import { AdminOrdersPanel } from '../components/admin/AdminOrdersPanel';
import {
  AdminProductsListPanel,
  AdminProductFormPanel,
} from '../components/admin/AdminProductsPanel';
import { AdminMessagesPanel } from '../components/admin/AdminMessagesPanel';
import { AdminStoreSettingsPanel } from '../components/admin/AdminStoreSettingsPanel';
import {
  AdminCategoriesPanel,
  AdminDiscountsPanel,
  AdminCustomersPanel,
  AdminNewsletterPanel,
  AdminBrandingPanel,
  AdminReviewsPanel,
} from '../components/admin/AdminCatalogSupportPanels';
import { AdminRefundsPanel } from '../components/admin/AdminRefundsPanel';
import { AdminPreOrdersPanel } from '../components/admin/AdminPreOrdersPanel';

export function AdminDashboard() {
  const { user, signOut } = useAuth();
  const { refreshSettings } = useSiteSettingsContext();
  const [activeView, setActiveView] = useState<AdminView>('dashboard');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [revenueData, setRevenueData] = useState<Array<{ date: string; amount: number }>>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [refundRequests, setRefundRequests] = useState<RefundRequestRecord[]>([]);
  const [preorderClaims, setPreorderClaims] = useState<PreorderClaimRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptPreviewOrderId, setReceiptPreviewOrderId] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [savingLanding, setSavingLanding] = useState(false);
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  // Realtime listener for new orders & deleted products
  useEffect(() => {
    const channel = supabase
      .channel('admin-orders-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        const newOrder = payload.new as any;
        toast(`New order received! ${formatOrderCode(newOrder)}`, {
          description: `${formatNaira(newOrder.total_amount || 0)} — Waiting for confirmation`,
          duration: 8000,
        });
        setOrders((prev) => [newOrder, ...prev]);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'products' }, (payload) => {
        const deletedId = (payload.old as any)?.id;
        if (deletedId) {
          setProducts((prev) => prev.filter((p) => p.id !== deletedId));
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const errors: string[] = [];
      const [
        prodRes,
        ordRes,
        discRes,
        subRes,
        msgRes,
        settsRes,
        revRes,
        catRes,
        profilesRes,
        reviewsRes,
        logsRes,
        refundsRes,
        preorderClaimsRes,
      ] = await Promise.allSettled([
        fetchProducts({ limit: 200 }),
        fetchAllOrders(),
        fetchDiscountCodes(),
        fetchNewsletterSubscribers(),
        fetchContactMessages(),
        fetchSiteSettings(),
        fetchRevenueData(),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        fetchAllReviews(),
        fetchAdminLogs(),
        fetchAllRefundRequests(),
        fetchAllPreorderClaims().catch(() => []),
      ]);

      if (prodRes.status === 'fulfilled') setProducts(prodRes.value.data || []);
      else errors.push(`Products: ${prodRes.reason?.message || 'Failed to load'}`);

      if (ordRes.status === 'fulfilled') setOrders(ordRes.value || []);
      else errors.push(`Orders: ${ordRes.reason?.message || 'Failed to load'}`);

      if (discRes.status === 'fulfilled') setDiscounts(discRes.value || []);
      else errors.push(`Promotions: ${discRes.reason?.message || 'Failed to load'}`);

      if (subRes.status === 'fulfilled') setSubscribers(subRes.value || []);
      else errors.push(`Subscribers: ${subRes.reason?.message || 'Failed to load'}`);

      if (msgRes.status === 'fulfilled') setMessages(msgRes.value || []);
      else errors.push(`Messages: ${msgRes.reason?.message || 'Failed to load'}`);

      if (catRes.status === 'fulfilled') {
        if (catRes.value.error) errors.push(`Categories: ${catRes.value.error.message}`);
        else setCategories(catRes.value.data || []);
      } else {
        errors.push(`Categories: ${catRes.reason?.message || 'Failed to load'}`);
      }

      if (profilesRes.status === 'fulfilled') {
        if (profilesRes.value.error) errors.push(`Customers: ${profilesRes.value.error.message}`);
        else setCustomers(profilesRes.value.data || []);
      } else {
        errors.push(`Customers: ${profilesRes.reason?.message || 'Failed to load'}`);
      }

      if (reviewsRes.status === 'fulfilled') setReviews(reviewsRes.value || []);
      else errors.push(`Reviews: ${reviewsRes.reason?.message || 'Failed to load'}`);

      if (logsRes.status === 'fulfilled') setAdminLogs(logsRes.value || []);

      if (refundsRes.status === 'fulfilled') {
        setRefundRequests(refundsRes.value || []);
      } else {
        setRefundRequests([]);
      }

      if (preorderClaimsRes.status === 'fulfilled') {
        setPreorderClaims(preorderClaimsRes.value || []);
      } else {
        setPreorderClaims([]);
      }

      const revRows = revRes.status === 'fulfilled' ? revRes.value || [] : [];
      if (revRes.status === 'rejected') {
        errors.push(`Sales chart: ${revRes.reason?.message || 'Failed to load'}`);
      }
      setRevenueData(
        revRows
          .map((r: any) => ({
            date: safeFormatDate(r.created_at, 'MMM dd', '—'),
            amount: Number(r.total_amount || 0),
          }))
          .slice(-15)
      );

      if (settsRes.status === 'fulfilled') {
        const sMap: Record<string, string> = {};
        (settsRes.value || []).forEach((r: any) => {
          sMap[r.key] = String(r.value ?? '');
        });
        setSettings(sMap);
      } else {
        errors.push(`Settings: ${settsRes.reason?.message || 'Failed to load'}`);
      }

      setLoadErrors(errors);
    } catch (e: any) {
      setLoadErrors([e?.message || 'Failed to load store data.']);
      toast.error('Failed to load store data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const defaultCategoryName = categories[0]?.name || 'General';

  const [newProduct, setNewProduct] = useState({
    name: '',
    price: '',
    sale_price: '',
    description: '',
    category: 'General',
    image_url: '',
    inStock: true,
    stock_quantity: '50',
    is_flash_sale: false,
    flash_sale_ends_at: '',
    is_preorder: false,
    preorder_release_date: '',
    preorder_starts_at: '',
    preorder_max_per_user: '1',
    tags: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const resetProductForm = () => {
    setEditingId(null);
    setNewProduct({
      name: '',
      price: '',
      sale_price: '',
      description: '',
      category: defaultCategoryName,
      image_url: '',
      inStock: true,
      stock_quantity: '50',
      is_flash_sale: false,
      flash_sale_ends_at: '',
      is_preorder: false,
      preorder_release_date: '',
      preorder_starts_at: '',
      preorder_max_per_user: '1',
      tags: '',
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(file, `${Date.now()}-${file.name}`);
      setNewProduct((prev) => ({ ...prev, image_url: url }));
      toast.success('Photo uploaded!');
    } catch (err: any) {
      toast.error(`Photo upload failed: ${err?.message || 'Try another image'}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const priceVal = parseFloat(newProduct.price);
      if (!Number.isFinite(priceVal) || priceVal < 0) {
        toast.error('Please enter a valid price.');
        return;
      }
      const salePriceVal = newProduct.sale_price ? parseFloat(newProduct.sale_price) : null;
      if (salePriceVal !== null && (!Number.isFinite(salePriceVal) || salePriceVal < 0 || salePriceVal >= priceVal)) {
        toast.error('Sale price must be lower than the regular price.');
        return;
      }
      const stockQty = Math.max(0, parseInt(newProduct.stock_quantity || '0', 10) || 0);
      const flashEndsIso =
        newProduct.is_flash_sale && newProduct.flash_sale_ends_at
          ? new Date(newProduct.flash_sale_ends_at).toISOString()
          : null;
      const preorderStartsIso =
        newProduct.is_preorder && newProduct.preorder_starts_at
          ? new Date(newProduct.preorder_starts_at).toISOString()
          : null;
      const preorderMaxUser = Math.max(1, parseInt(newProduct.preorder_max_per_user || '1', 10) || 1);

      const payload: Record<string, any> = {
        name: newProduct.name.trim(),
        description: newProduct.description.trim(),
        category: newProduct.category || defaultCategoryName,
        image_url: newProduct.image_url.trim(),
        in_stock: stockQty > 0,
        is_flash_sale: newProduct.is_flash_sale,
        flash_sale_ends_at: flashEndsIso,
        price: priceVal,
        sale_price: salePriceVal,
        stock_quantity: stockQty,
        tags: newProduct.tags
          ? newProduct.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
      };

      // Only include pre-order columns when enabled or already defined on the product row
      const editingProduct = editingId ? products.find((item) => item.id === editingId) : null;
      if (newProduct.is_preorder || (editingProduct && (editingProduct as any).is_preorder !== undefined)) {
        payload.is_preorder = Boolean(newProduct.is_preorder);
        payload.preorder_release_date = newProduct.is_preorder
          ? newProduct.preorder_release_date || null
          : null;
        payload.preorder_starts_at = newProduct.is_preorder ? preorderStartsIso : null;
        payload.preorder_max_per_user = newProduct.is_preorder ? preorderMaxUser : 1;
      }

      if (editingId) {
        await updateProduct(editingId, payload);
        await logAdminAction(`Updated product: ${payload.name}`, 'products', editingId).catch(() => {});
        toast.success('Product updated!');
      } else {
        const created = await createProduct({ ...payload, rating: 5, review_count: 0 });
        await logAdminAction(`Added product: ${payload.name}`, 'products', created?.id).catch(() => {});
        toast.success('Product added to your store!');
      }

      resetProductForm();
      await loadData();
      setActiveView('manage-products');
    } catch (err: any) {
      toast.error(`Could not save product: ${err?.message || 'Please check your permissions.'}`);
    }
  };

  const handleEditProductClick = (p: Product) => {
    setEditingId(p.id);
    const toLocalInput = (raw?: string | null) => {
      if (!raw) return '';
      const dt = new Date(raw);
      if (Number.isNaN(dt.getTime())) return '';
      const offset = dt.getTimezoneOffset() * 60000;
      return new Date(dt.getTime() - offset).toISOString().slice(0, 16);
    };
    setNewProduct({
      name: p.name,
      price: String(p.price ?? ''),
      sale_price: p.sale_price != null ? String(p.sale_price) : '',
      description: p.description || '',
      category: p.category || defaultCategoryName,
      image_url: p.image_url || '',
      inStock: (p as any).in_stock ?? p.inStock ?? (p.stock_quantity ?? 0) > 0,
      stock_quantity: String(p.stock_quantity ?? 0),
      is_flash_sale: Boolean(p.is_flash_sale),
      flash_sale_ends_at: toLocalInput((p as any).flash_sale_ends_at),
      is_preorder: Boolean((p as any).is_preorder),
      preorder_release_date: (p as any).preorder_release_date
        ? String((p as any).preorder_release_date).slice(0, 10)
        : '',
      preorder_starts_at: toLocalInput((p as any).preorder_starts_at),
      preorder_max_per_user: String((p as any).preorder_max_per_user ?? 1),
      tags: Array.isArray(p.tags) ? p.tags.join(', ') : '',
    });
    setActiveView('add-product');
  };

  const handleQuickStockChange = async (product: Product, nextQty: number) => {
    try {
      await updateProduct(product.id, { stock_quantity: nextQty, in_stock: nextQty > 0 });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock_quantity: nextQty, inStock: nextQty > 0 } : p))
      );
      toast.success(`Updated "${product.name}" stock to ${nextQty}`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not update stock.');
    }
  };

  const handleOrderStatus = async (id: string, status: string) => {
    try {
      await updateOrderStatus(id, status);
      const targetOrder = orders.find((o) => o.id === id);
      const code = formatOrderCode(targetOrder, id);
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
      await logAdminAction(`Changed order ${code} to ${status}`, 'orders', id).catch(() => {});
      toast.success('Order status updated!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update order status');
    }
  };

  const handlePaymentStatus = async (id: string, paymentStatus: string) => {
    try {
      await updateOrderPaymentStatus(id, paymentStatus);
      const targetOrder = orders.find((o) => o.id === id);
      const code = formatOrderCode(targetOrder, id);
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, payment_status: paymentStatus } : o)));
      await logAdminAction(
        `${paymentStatus === 'confirmed' ? 'Confirmed payment' : 'Unconfirmed payment'} for ${code}`,
        'orders',
        id
      ).catch(() => {});
      toast.success(paymentStatus === 'confirmed' ? 'Payment confirmed!' : 'Marked as waiting confirmation');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update payment status');
    }
  };

  const handleSaveOrderNote = async (id: string, note: string) => {
    try {
      await updateOrderAdminNote(id, note);
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, admin_note: note.trim() || null } : o)));
      toast.success('Order note saved!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not save order note.');
    }
  };

  const handleSaveBulkSettings = async (updates: Array<[string, string]>, message = 'Changes saved!') => {
    setSavingSettings(true);
    setSavingLanding(true);
    try {
      await saveSiteSettingsBulk(updates);
      setSettings((prev) => {
        const next = { ...prev };
        updates.forEach(([k, v]) => {
          next[k] = v;
        });
        return next;
      });
      await refreshSettings();
      await logAdminAction('Updated store settings', 'site_settings').catch(() => {});
      toast.success(message);
    } catch (err: any) {
      toast.error(err?.message || 'Could not save settings. Check admin permissions.');
    } finally {
      setSavingSettings(false);
      setSavingLanding(false);
    }
  };

  const handleViewReceipt = async (orderId: string, receiptPath: string) => {
    setLoadingReceiptId(orderId);
    try {
      const url = await getSignedReceiptUrl(receiptPath);
      setReceiptPreviewUrl(url);
      setReceiptPreviewOrderId(orderId);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load receipt image.');
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeletingItem(true);
    try {
      if (pendingDelete.kind === 'product') {
        await deleteProduct(pendingDelete.id);
        setProducts((prev) => prev.filter((p) => p.id !== pendingDelete.id));
        setSelectedProductIds((prev) => prev.filter((x) => x !== pendingDelete.id));
        toast.success('Product removed');
      } else if (pendingDelete.kind === 'bulk-products') {
        await Promise.all(pendingDelete.ids.map((id) => deleteProduct(id)));
        setProducts((prev) => prev.filter((p) => !pendingDelete.ids.includes(p.id)));
        setSelectedProductIds([]);
        toast.success(`${pendingDelete.ids.length} products removed.`);
      } else if (pendingDelete.kind === 'discount') {
        await deleteDiscountCode(pendingDelete.id);
        setDiscounts((prev) => prev.filter((d) => d.id !== pendingDelete.id));
        toast.success('Promo code deleted');
      } else if (pendingDelete.kind === 'category') {
        await deleteCategory(pendingDelete.id);
        setCategories((prev) => prev.filter((c) => c.id !== pendingDelete.id));
        toast.success('Category deleted');
      } else if (pendingDelete.kind === 'review') {
        await deleteReview(pendingDelete.id);
        setReviews((prev) => prev.filter((r) => r.id !== pendingDelete.id));
        toast.success('Review deleted');
      } else if (pendingDelete.kind === 'message') {
        await deleteContactMessage(pendingDelete.id);
        setMessages((prev) => prev.filter((m) => m.id !== pendingDelete.id));
        toast.success('Message deleted');
      }
      setPendingDelete(null);
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed. Make sure Section 16 SQL has been applied.');
    } finally {
      setDeletingItem(false);
    }
  };

  const handleExportOrdersCsv = () => {
    if (orders.length === 0) {
      toast.error('No orders to export yet.');
      return;
    }
    const headers = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'Area',
      'Address',
      'Payment Method',
      'Payment Status',
      'Transfer Ref',
      'Order Status',
      'Total (NGN)',
      'Team Note',
    ];
    const rows = orders.map((ord) => [
      formatOrderCode(ord),
      safeFormatDate(ord.created_at, 'yyyy-MM-dd HH:mm', ''),
      ord.customer_name || 'Customer',
      ord.customer_phone || '',
      ord.shipping_location || '',
      ord.delivery_address || '',
      ord.payment_method || 'Manual Bank Transfer',
      ord.payment_status || 'pending_verification',
      ord.payment_reference || '',
      ord.status || 'pending',
      Number(ord.total_amount || 0),
      ord.admin_note || '',
    ]);
    downloadCsv(`lima-orders-${format(new Date(), 'yyyy-MM-dd')}.csv`, headers, rows);
    toast.success(`Downloaded ${orders.length} orders.`);
  };

  const handleExportSubscribersCsv = () => {
    if (subscribers.length === 0) {
      toast.error('No subscribers to export yet.');
      return;
    }
    const headers = ['#', 'Email', 'Joined Date'];
    const rows = subscribers.map((sub, idx) => [
      idx + 1,
      sub.email || '',
      safeFormatDate(sub.subscribed_at, 'yyyy-MM-dd', ''),
    ]);
    downloadCsv(`lima-subscribers-${format(new Date(), 'yyyy-MM-dd')}.csv`, headers, rows);
    toast.success(`Downloaded ${subscribers.length} subscribers.`);
  };

  const handleModerateReview = async (
    id: string,
    updates: { status?: ReviewStatus; show_on_home?: boolean },
    successMessage: string
  ) => {
    setModeratingReviewId(id);
    try {
      const updated = await moderateReview(id, updates);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: (updated.status ?? r.status) as ReviewStatus,
                show_on_home: updated.show_on_home ?? r.show_on_home,
                reviewed_at: updated.reviewed_at ?? r.reviewed_at,
              }
            : r
        )
      );
      await logAdminAction(
        updates.show_on_home
          ? 'Featured customer review on Home Page'
          : updates.status === 'approved'
          ? 'Approved customer review'
          : 'Updated customer review visibility',
        'reviews',
        id
      ).catch(() => {});
      toast.success(successMessage);
    } catch (err: any) {
      toast.error(err?.message || 'Could not update review status. Make sure the latest Supabase SQL is applied.');
    } finally {
      setModeratingReviewId(null);
    }
  };

  const handleUpdateRefund = async (
    id: string,
    updates: {
      status?: RefundStatus;
      approved_amount?: number | null;
      refund_reference?: string | null;
      admin_note?: string | null;
    }
  ) => {
    try {
      const updated = await updateRefundRequest(id, updates);
      setRefundRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updated } : r))
      );
      await logAdminAction(
        `Updated refund request #${id.slice(0, 8).toUpperCase()} (${updates.status || 'updated'})`,
        'refund_requests',
        id
      ).catch(() => {});
      toast.success('Refund request updated!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not update refund request. Make sure Section 18 SQL is applied.');
      throw err;
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const unreadMessagesCount = messages.filter((m) => !m.is_read).length;
  const pendingReviewsCount = reviews.filter((r) => (r.status || 'pending') === 'pending').length;
  const pendingRefundsCount = refundRequests.filter(
    (r) => r.status === 'pending' || r.status === 'under_review'
  ).length;
  const activePreordersCount = preorderClaims.filter(
    (c) => c.status === 'reserved' || c.status === 'payment_submitted'
  ).length;
  const totalAlertsCount =
    pendingOrdersCount + unreadMessagesCount + pendingReviewsCount + pendingRefundsCount;

  const navGroups: Array<{
    title: string;
    items: Array<{ id: AdminView; label: string; icon: any; badge?: number }>;
  }> = [
    {
      title: 'Daily Operations',
      items: [
        { id: 'dashboard', label: 'Store Overview', icon: LayoutDashboard },
        { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: pendingOrdersCount },
        { id: 'preorders', label: 'Pre-Orders', icon: Clock, badge: activePreordersCount },
        { id: 'refunds', label: 'Refunds & Returns', icon: RotateCcw, badge: pendingRefundsCount },
        { id: 'messages', label: 'Customer Messages', icon: MessageSquare, badge: unreadMessagesCount },
        { id: 'reviews', label: 'Reviews & Testimonials', icon: Star, badge: pendingReviewsCount },
      ],
    },
    {
      title: 'Catalog & Stock',
      items: [
        { id: 'manage-products', label: 'Products & Stock', icon: Package },
        { id: 'add-product', label: editingId ? 'Edit Product' : 'Add New Product', icon: Plus },
        { id: 'categories', label: 'Categories', icon: FolderOpen },
        { id: 'discounts', label: 'Discounts & Sales', icon: Percent },
      ],
    },
    {
      title: 'Delivery & Customers',
      items: [
        { id: 'shipping-payment', label: 'Delivery & Bank Accounts', icon: Truck },
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'newsletter', label: 'Newsletter Emails', icon: Mail },
      ],
    },
    {
      title: 'Website & Settings',
      items: [
        { id: 'branding', label: 'Logo & Colors', icon: ImageIcon },
        { id: 'landing', label: 'Homepage Editor', icon: LayoutTemplate },
        { id: 'settings', label: 'Store Settings', icon: SettingsIcon },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentViewTitle = allNavItems.find((i) => i.id === activeView)?.label || 'Admin Panel';

  const renderContent = () => {
    if (loading) {
      return (
        <div className="space-y-6 animate-pulse">
          <div className="h-9 w-56 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5" />
            ))}
          </div>
          <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl" />
        </div>
      );
    }

    switch (activeView) {
      case 'dashboard':
        return (
          <AdminOverviewPanel
            products={products}
            orders={orders}
            messages={messages}
            subscribers={subscribers}
            customers={customers}
            reviews={reviews}
            refundRequests={refundRequests}
            revenueData={revenueData}
            adminLogs={adminLogs}
            onNavigate={(view) => {
              if (view === 'add-product') resetProductForm();
              setActiveView(view);
            }}
          />
        );

      case 'orders':
        return (
          <AdminOrdersPanel
            orders={orders}
            loadingReceiptId={loadingReceiptId}
            onOrderStatusChange={handleOrderStatus}
            onPaymentStatusChange={handlePaymentStatus}
            onSaveAdminNote={handleSaveOrderNote}
            onViewReceipt={handleViewReceipt}
            onExportCsv={handleExportOrdersCsv}
          />
        );

      case 'preorders':
        return (
          <AdminPreOrdersPanel
            products={products}
            claims={preorderClaims}
            onRefresh={loadData}
            onReleaseExpired={async () => {
              try {
                const count = await releaseExpiredPreorderHolds();
                toast.success(
                  count > 0
                    ? `Released ${count} expired pre-order hold${count === 1 ? '' : 's'}.`
                    : 'No expired pre-order holds found.'
                );
                await loadData();
              } catch (err: any) {
                toast.error(err?.message || 'Could not release holds. Make sure Section 19 SQL is applied.');
              }
            }}
            onAddPreorderProduct={() => {
              resetProductForm();
              setNewProduct((prev) => ({
                ...prev,
                is_preorder: true,
                preorder_max_per_user: '1',
              }));
              setActiveView('add-product');
            }}
            onEditProduct={handleEditProductClick}
            onNavigate={setActiveView}
          />
        );

      case 'refunds':
        return (
          <AdminRefundsPanel
            refundRequests={refundRequests}
            onRefresh={loadData}
            onUpdateRefund={handleUpdateRefund}
          />
        );

      case 'manage-products':
        return (
          <AdminProductsListPanel
            products={products}
            categories={categories}
            selectedProductIds={selectedProductIds}
            onToggleSelect={(id) =>
              setSelectedProductIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            onSelectAll={setSelectedProductIds}
            onBulkDelete={() =>
              selectedProductIds.length > 0 &&
              setPendingDelete({
                kind: 'bulk-products',
                ids: [...selectedProductIds],
                name: `${selectedProductIds.length} selected product${selectedProductIds.length === 1 ? '' : 's'}`,
              })
            }
            onAddNew={() => {
              resetProductForm();
              setActiveView('add-product');
            }}
            onEdit={handleEditProductClick}
            onQuickStockChange={handleQuickStockChange}
            onRequestDelete={setPendingDelete}
          />
        );

      case 'add-product':
        return (
          <AdminProductFormPanel
            editingId={editingId}
            product={newProduct}
            categories={categories}
            uploading={uploading}
            onChange={setNewProduct}
            onImageUpload={handleImageUpload}
            onSubmit={handleSaveProduct}
            onCancelEdit={() => {
              resetProductForm();
              setActiveView('manage-products');
            }}
          />
        );

      case 'categories':
        return (
          <AdminCategoriesPanel
            categories={categories}
            onCreateCategory={async (data) => {
              try {
                await createCategory(data);
                await logAdminAction(`Created category: ${data.name}`, 'categories').catch(() => {});
                toast.success('Category added!');
                await loadData();
              } catch (err: any) {
                toast.error(err?.message || 'Could not create category.');
                throw err;
              }
            }}
            onUpdateCategory={async (id, data) => {
              try {
                await updateCategory(id, data);
                await logAdminAction(`Updated category: ${data.name}`, 'categories', id).catch(() => {});
                toast.success('Category updated!');
                await loadData();
              } catch (err: any) {
                toast.error(err?.message || 'Could not update category.');
                throw err;
              }
            }}
            onRequestDelete={setPendingDelete}
          />
        );

      case 'discounts':
        return (
          <AdminDiscountsPanel
            settings={settings}
            savingSettings={savingSettings}
            discounts={discounts}
            onChangeSetting={(key, val) => setSettings((prev) => ({ ...prev, [key]: val }))}
            onSaveCampaign={() =>
              handleSaveBulkSettings(
                [
                  ['promo_enabled', settings.promo_enabled || 'false'],
                  ['promo_badge', settings.promo_badge || ''],
                  ['promo_title', settings.promo_title || ''],
                  ['promo_highlight', settings.promo_highlight || ''],
                  ['promo_banner_text', settings.promo_banner_text || ''],
                  ['promo_ends_at', settings.promo_ends_at || ''],
                  ['promo_subtitle', settings.promo_subtitle || ''],
                ],
                'Seasonal sale banner saved!'
              )
            }
            onCreateDiscount={async (data) => {
              try {
                await createDiscountCode(data);
                await logAdminAction(`Created promo code: ${data.code}`, 'discount_codes').catch(() => {});
                toast.success('Promo code created!');
                await loadData();
              } catch (err: any) {
                toast.error(err?.message || 'Could not create promo code.');
                throw err;
              }
            }}
            onToggleDiscount={async (id, nextActive) => {
              try {
                await toggleDiscountCode(id, nextActive);
                setDiscounts((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, active: nextActive } : d))
                );
                await logAdminAction(
                  `${nextActive ? 'Enabled' : 'Disabled'} promo code`,
                  'discount_codes',
                  id
                ).catch(() => {});
                toast.success(nextActive ? 'Promo code turned on' : 'Promo code turned off');
              } catch (err: any) {
                toast.error(err?.message || 'Could not update promo code.');
              }
            }}
            onRequestDelete={setPendingDelete}
          />
        );

      case 'shipping-payment':
        return <AdminShippingPaymentPanel />;

      case 'messages':
        return (
          <AdminMessagesPanel
            messages={messages}
            onToggleRead={async (id, nextRead) => {
              try {
                await markContactMessageRead(id, nextRead);
                setMessages((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, is_read: nextRead } : m))
                );
                toast.success(nextRead ? 'Marked as read' : 'Marked as unread');
              } catch (err: any) {
                toast.error(err?.message || 'Could not update message status.');
              }
            }}
            onSaveNote={async (id, note) => {
              try {
                await updateContactMessageNote(id, note);
                setMessages((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, admin_reply_note: note.trim() || null } : m))
                );
                toast.success('Reply note saved!');
              } catch (err: any) {
                toast.error(err?.message || 'Could not save reply note.');
              }
            }}
            onRequestDelete={setPendingDelete}
          />
        );

      case 'reviews':
        return (
          <AdminReviewsPanel
            reviews={reviews}
            moderatingReviewId={moderatingReviewId}
            onRefresh={loadData}
            onModerate={handleModerateReview}
            onRequestDelete={setPendingDelete}
          />
        );

      case 'customers':
        return <AdminCustomersPanel customers={customers} orders={orders} />;

      case 'newsletter':
        return (
          <AdminNewsletterPanel
            subscribers={subscribers}
            onExportCsv={handleExportSubscribersCsv}
          />
        );

      case 'branding':
        return (
          <AdminBrandingPanel
            settings={settings}
            saving={savingSettings}
            onChange={(key, val) => setSettings((prev) => ({ ...prev, [key]: val }))}
            onUploadAsset={async (file, prefix, targetKey) => {
              const tid = toast.loading('Uploading image...');
              try {
                const url = await uploadSiteAsset(file, `${prefix}-${Date.now()}`);
                setSettings((prev) => ({ ...prev, [targetKey]: url }));
                toast.success('Image uploaded! Click Save Brand Changes to publish.', { id: tid });
              } catch (err: any) {
                toast.error(err?.message || 'Upload failed', { id: tid });
              }
            }}
            onSave={() =>
              handleSaveBulkSettings(
                [
                  ['logo_url', settings.logo_url || '/lima-logo.jpg'],
                  ['logo_text', settings.logo_text || 'Lima Essential Variety Store'],
                  ['brand_motto', settings.brand_motto || ''],
                  ['hero_image_url', settings.hero_image_url || ''],
                  ['primary_color', settings.primary_color || '#1e3a8a'],
                  ['accent_color', settings.accent_color || '#c2410c'],
                  ['footer_tagline', settings.footer_tagline || ''],
                  ['footer_copyright', settings.footer_copyright || ''],
                ],
                'Brand and colors updated!'
              )
            }
          />
        );

      case 'landing':
        return (
          <AdminLandingEditor
            settings={settings}
            onChange={(key, value) => setSettings((prev) => ({ ...prev, [key]: value }))}
            onSaveBulk={(updates) => handleSaveBulkSettings(updates, 'Homepage updated live!')}
            saving={savingLanding}
          />
        );

      case 'settings':
        return (
          <AdminStoreSettingsPanel
            settings={settings}
            saving={savingSettings}
            onChange={(key, value) => setSettings((prev) => ({ ...prev, [key]: value }))}
            onSave={(entries) => handleSaveBulkSettings(entries, 'Store settings saved!')}
            onNavigate={setActiveView}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 xl:w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col sticky top-0 h-screen shrink-0">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <img
            src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
            alt="Store logo"
            className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div className="min-w-0">
            <span className="font-bold text-sm text-slate-900 dark:text-white block truncate">
              {settings.logo_text || 'Lima Essential'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block">Store Manager</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5 custom-scrollbar" aria-label="Admin navigation">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'add-product' && activeView !== 'add-product') {
                        resetProductForm();
                      }
                      setActiveView(item.id);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
              <span className={`w-2 h-2 rounded-full ${isUsingMockSupabase ? 'bg-amber-500' : 'bg-emerald-500'}`} />
              <span>{isUsingMockSupabase ? 'Demo Mode' : 'Live Store Connected'}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="w-full min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-semibold text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                Store Admin /{' '}
              </span>
              <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {currentViewTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              aria-label="Refresh store data"
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <RefreshCcw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-primary/10 text-primary dark:text-blue-300 text-xs font-semibold hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Visit Store</span>
            </Link>

            {/* Alerts Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${totalAlertsCount} pending)`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 relative"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {totalAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {totalAlertsCount > 9 ? '9+' : totalAlertsCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotificationsOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-1.5rem))] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-4 z-50 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Updates Needed</span>
                      <button
                        type="button"
                        aria-label="Close notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('orders');
                        setNotificationsOpen(false);
                      }}
                      className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ShoppingBag className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {pendingOrdersCount} Pending Order{pendingOrdersCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">Tap to review orders</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('messages');
                        setNotificationsOpen(false);
                      }}
                      className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <MessageSquare className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {unreadMessagesCount} Unread Message{unreadMessagesCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">Customer questions</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('refunds');
                        setNotificationsOpen(false);
                      }}
                      className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {pendingRefundsCount} Refund Request{pendingRefundsCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">Verify &amp; process refunds</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('reviews');
                        setNotificationsOpen(false);
                      }}
                      className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Star className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {pendingReviewsCount} Pending Review{pendingReviewsCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">Approve testimonials</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                {user?.email?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="text-xs max-w-[140px] truncate font-medium text-slate-700 dark:text-slate-200">
                {user?.email}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-12 max-w-7xl w-full mx-auto space-y-5">
          {isUsingMockSupabase && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 flex items-start gap-3 text-xs sm:text-sm"
            >
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="font-bold block">Demo Mode Active — Changes Will Not Save Permanently</strong>
                <span>
                  Add your Supabase URL and key in your hosting settings so products, orders, and store changes stay saved.
                </span>
              </div>
            </div>
          )}

          {loadErrors.length > 0 && !isUsingMockSupabase && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle className="w-5 h-5 shrink-0 text-rose-700 dark:text-rose-300 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <strong className="font-bold block">Some store sections could not load</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 break-words">
                    {loadErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={loadData}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shrink-0 self-start sm:self-auto"
              >
                Try Again
              </button>
            </div>
          )}

          {renderContent()}
        </main>
      </div>

      {/* Mobile Bottom Quick Nav (< lg) */}
      <nav
        aria-label="Quick admin mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 h-15 items-center">
          {[
            { id: 'dashboard' as AdminView, label: 'Home', icon: LayoutDashboard },
            { id: 'orders' as AdminView, label: 'Orders', icon: ShoppingBag, badge: pendingOrdersCount },
            { id: 'manage-products' as AdminView, label: 'Products', icon: Package },
            { id: 'messages' as AdminView, label: 'Inbox', icon: MessageSquare, badge: unreadMessagesCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`relative flex flex-col items-center justify-center h-full text-[11px] font-medium ${
                  active ? 'text-primary dark:text-blue-400 font-semibold' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {tab.badge > 9 ? '9+' : tab.badge}
                    </span>
                  )}
                </div>
                <span className="mt-0.5">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center h-full text-[11px] font-medium text-slate-600 dark:text-slate-300"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
            <span className="mt-0.5">All Tools</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Menu Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-[200] flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative w-[min(310px,86vw)] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                    alt="Store logo"
                    className="w-9 h-9 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="font-bold text-sm text-slate-900 dark:text-white block truncate">
                      {settings.logo_text || 'Lima Essential'}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Admin Menu</span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close admin menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto p-3 space-y-4" aria-label="Mobile admin navigation">
                {navGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.id === 'add-product' && activeView !== 'add-product') {
                              resetProductForm();
                            }
                            setActiveView(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground font-semibold'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{item.label}</span>
                          </span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  Open Storefront
                </Link>
                <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 truncate">
                  Signed in as <strong>{user?.email}</strong>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Receipt Preview Modal */}
      <AnimatePresence>
        {receiptPreviewUrl && (
          <div
            className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Payment receipt preview"
            onClick={() => {
              setReceiptPreviewUrl(null);
              setReceiptPreviewOrderId(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    Customer Transfer Receipt
                  </h3>
                  {receiptPreviewOrderId && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Order {formatOrderCode(orders.find((o) => o.id === receiptPreviewOrderId), receiptPreviewOrderId)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close receipt preview"
                  onClick={() => {
                    setReceiptPreviewUrl(null);
                    setReceiptPreviewOrderId(null);
                  }}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-auto">
                <img
                  src={safeImageSrc(receiptPreviewUrl)}
                  alt="Customer uploaded transfer receipt"
                  className="max-w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
                <a
                  href={safeImageSrc(receiptPreviewUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-primary dark:text-blue-400 hover:underline"
                >
                  Open full image
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptPreviewUrl(null);
                    setReceiptPreviewOrderId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-app Delete Confirmation Modal */}
      <AnimatePresence>
        {pendingDelete && (
          <div
            className="fixed inset-0 z-[270] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm deletion"
            onClick={() => !deletingItem && setPendingDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4"
            >
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Confirm Delete
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to delete <strong>{pendingDelete.name}</strong>? This cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingItem}
                  onClick={() => setPendingDelete(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingItem}
                  onClick={handleConfirmDelete}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {deletingItem ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}