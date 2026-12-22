import { useState, useEffect } from 'react';
import { LayoutDashboard, Package, Plus, Settings as SettingsIcon, LogOut, Trash2, ShoppingBag, Edit, Mail, MessageSquare, Percent, TrendingUp, DollarSign, Users, Eye, Image as ImageIcon, Zap, CheckCircle, AlertTriangle, Menu, X, Bell, Star, ChevronDown, RefreshCcw, Quote, Truck, Sparkles, LayoutTemplate, FileImage, RotateCcw, Download } from 'lucide-react';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { useAuth } from '../context/AuthContext';
import { fetchProducts, createProduct, deleteProduct, fetchAllOrders, updateOrderStatus, updateOrderPaymentStatus, updateProduct, fetchSiteSettings, updateSiteSettings, fetchDiscountCodes, toggleDiscountCode, createDiscountCode, deleteDiscountCode, fetchNewsletterSubscribers, fetchContactMessages, markContactMessageRead, fetchRevenueData, uploadProductImage, uploadSiteAsset, createCategory, deleteCategory, getSignedReceiptUrl, fetchAllReviews, moderateReview, deleteReview, type ReviewRecord, type ReviewStatus } from '../../lib/api';
import { Product } from '../data/products';
import { toast } from 'sonner';
import { formatNaira } from '../../lib/utils';
import { useSiteSettingsContext } from '../context/SiteSettingsContext';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';
import { supabase, isUsingMockSupabase } from '../../lib/supabase';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router';
import { AdminShippingPaymentPanel } from '../components/AdminShippingPaymentPanel';
import { AdminLandingEditor } from '../components/AdminLandingEditor';
import { safeImageSrc, getAccessibleForeground, sanitizeWhatsAppNumber } from '../../lib/security';

type AdminView = 'dashboard' | 'add-product' | 'manage-products' | 'orders' | 'discounts' | 'shipping-payment' | 'newsletter' | 'messages' | 'reviews' | 'settings' | 'branding' | 'landing' | 'categories' | 'customers';

type PendingDelete =
  | { kind: 'product'; id: string; name: string }
  | { kind: 'bulk-products'; ids: string[]; name: string }
  | { kind: 'discount'; id: string; name: string }
  | { kind: 'category'; id: string; name: string }
  | { kind: 'review'; id: string; name: string };

function safeFormatDate(value: string | null | undefined, pattern: string, fallback = 'N/A'): string {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  return format(d, pattern);
}

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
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

export function AdminDashboard() {
  const { user, signOut } = useAuth();
  const { refreshSettings } = useSiteSettingsContext();
  const [activeView, setActiveView] = useState<AdminView>('dashboard');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewStatus>('all');
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  // Bulk selection (Flow 11)
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  // Receipt preview modal & landing save state
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptPreviewOrderId, setReceiptPreviewOrderId] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [savingLanding, setSavingLanding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  // Real-time Order & Product Subscription
  useEffect(() => {
    const channel = supabase
      .channel('admin-orders-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        const newOrder = payload.new as any;
        toast(`New order received! #${String(newOrder.id || '').slice(0, 8)}`, {
          description: `₦${Number(newOrder.total_amount || 0).toLocaleString()} — Status: ${newOrder.status || 'pending'}`,
          duration: 8000,
        });
        setOrders(prev => [newOrder, ...prev]);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'products' }, (payload) => {
        const deletedId = (payload.old as any)?.id;
        if (deletedId) {
          setProducts(prev => prev.filter(p => p.id !== deletedId));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Load data — report real Supabase/RLS errors instead of hiding them
  const loadData = async () => {
    try {
      setLoading(true);
      const errors: string[] = [];
      const [prodRes, ordRes, discRes, subRes, msgRes, settsRes, revRes, catRes, profilesRes, reviewsRes] = await Promise.allSettled([
        fetchProducts({ limit: 200 }),
        fetchAllOrders(),
        fetchDiscountCodes(),
        fetchNewsletterSubscribers(),
        fetchContactMessages(),
        fetchSiteSettings(),
        fetchRevenueData(),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        fetchAllReviews()
      ]);

      if (prodRes.status === 'fulfilled') setProducts(prodRes.value.data || []);
      else errors.push(`Products: ${prodRes.reason?.message || 'Failed to load'}`);

      if (ordRes.status === 'fulfilled') setOrders(ordRes.value || []);
      else errors.push(`Orders: ${ordRes.reason?.message || 'Failed to load'}`);

      if (discRes.status === 'fulfilled') setDiscounts(discRes.value || []);
      else errors.push(`Discounts: ${discRes.reason?.message || 'Failed to load'}`);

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

      if (reviewsRes.status === 'fulfilled') {
        setReviews(reviewsRes.value || []);
      } else {
        errors.push(`Reviews: ${reviewsRes.reason?.message || 'Failed to load (run Section 14 SQL migration if needed)'}`);
      }

      // Process Revenue for Charts
      const revRows = revRes.status === 'fulfilled' ? (revRes.value || []) : [];
      if (revRes.status === 'rejected') {
        errors.push(`Revenue analytics: ${revRes.reason?.message || 'Failed to load'}`);
      }
      const chartData = revRows.map((r: any) => ({
        date: safeFormatDate(r.created_at, 'MMM dd', '—'),
        amount: Number(r.total_amount || 0)
      })).slice(-15);
      setRevenueData(chartData);

      if (settsRes.status === 'fulfilled') {
        const sMap: Record<string, string> = {};
        (settsRes.value || []).forEach((r: any) => { sMap[r.key] = String(r.value ?? ''); });
        setSettings(sMap);
      } else {
        errors.push(`Settings: ${settsRes.reason?.message || 'Failed to load'}`);
      }

      setLoadErrors(errors);
    } catch (e: any) {
      console.error(e);
      setLoadErrors([e?.message || 'Failed to load admin data.']);
      toast.error("Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeView]);

  const defaultCategoryName = categories[0]?.name || 'General';

  // Product logic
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
    tags: ''
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    try {
      const fileName = `${Date.now()}-${file.name}`;
      const url = await uploadProductImage(file, fileName);
      setNewProduct({ ...newProduct, image_url: url });
      toast.success("Image uploaded successfully");
    } catch (err: any) {
      toast.error(`Image upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setUploading(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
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

      const payload = {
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
          ? (typeof newProduct.tags === 'string'
              ? newProduct.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
              : newProduct.tags)
          : []
      };

      if (editingId) {
        await updateProduct(editingId, payload);
        toast.success("Product updated");
        setEditingId(null);
      } else {
        await createProduct({ ...payload, rating: 5, review_count: 0 });
        toast.success("Product created");
      }
      setNewProduct({ name: '', price: '', sale_price: '', description: '', category: defaultCategoryName, image_url: '', inStock: true, stock_quantity: '50', is_flash_sale: false, flash_sale_ends_at: '', tags: '' });
      loadData();
      setActiveView('manage-products');
    } catch (err: any) {
      console.error(err);
      toast.error(`Failed to save product: ${err?.message || 'Unknown error. Check console.'}`);
    }
  };

  const handleEditProductClick = (p: Product) => {
    setEditingId(p.id);
    const rawEnd = (p as any).flash_sale_ends_at;
    let formattedEnd = '';
    if (rawEnd) {
      const dt = new Date(rawEnd);
      if (!Number.isNaN(dt.getTime())) {
        const offset = dt.getTimezoneOffset() * 60000;
        formattedEnd = new Date(dt.getTime() - offset).toISOString().slice(0, 16);
      }
    }
    setNewProduct({ 
      name: p.name, 
      price: String(p.price ?? ''), 
      sale_price: p.sale_price != null ? String(p.sale_price) : '',
      description: p.description || '', 
      category: p.category || defaultCategoryName, 
      image_url: p.image_url || '', 
      inStock: (p as any).in_stock ?? p.inStock ?? ((p.stock_quantity ?? 0) > 0),
      stock_quantity: String(p.stock_quantity ?? 0),
      is_flash_sale: Boolean(p.is_flash_sale),
      flash_sale_ends_at: formattedEnd,
      tags: Array.isArray(p.tags) ? p.tags.join(', ') : ''
    });
    setActiveView('add-product');
  };

  // Status updates
  const handleOrderStatus = async (id: string, status: string) => {
    try {
      await updateOrderStatus(id, status);
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
      toast.success("Order status updated");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update order status");
    }
  };

  const handlePaymentStatus = async (id: string, paymentStatus: string) => {
    try {
      await updateOrderPaymentStatus(id, paymentStatus);
      setOrders(prev => prev.map(o => o.id === id ? { ...o, payment_status: paymentStatus } : o));
      toast.success(paymentStatus === 'confirmed' ? "Manual payment confirmed!" : "Marked pending verification");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update payment status");
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markContactMessageRead(id);
      setMessages(prev => prev.map(m => m.id === id ? { ...m, is_read: true } : m));
      toast.success("Marked as read");
    } catch (err: any) {
      toast.error(err?.message || "Error updating message status");
    }
  };

  // Site Settings update
  const handleSettingsUpdate = async (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const entries = Object.keys(settings).filter(Boolean).map((k) => [k, String(settings[k] ?? '')] as const);
      await Promise.all(entries.map(([k, v]) => updateSiteSettings(k, v)));
      toast.success("Settings updated");
      await refreshSettings();
    } catch (err: any) {
      toast.error(err?.message || "Error updating settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveBulkSettings = async (updates: Array<[string, string]>) => {
    setSavingLanding(true);
    try {
      await Promise.all(updates.map(([k, v]) => updateSiteSettings(k, v)));
      setSettings((prev: Record<string, string>) => {
        const next = { ...prev };
        updates.forEach(([k, v]) => { next[k] = v; });
        return next;
      });
      await refreshSettings();
      toast.success('Landing page updated live!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save landing page changes');
    } finally {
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

  // Bulk Delete (Flow 11) — uses in-app modal instead of blocked confirm()
  const handleBulkDelete = () => {
    if (selectedProductIds.length === 0) return;
    setPendingDelete({
      kind: 'bulk-products',
      ids: [...selectedProductIds],
      name: `${selectedProductIds.length} selected product${selectedProductIds.length === 1 ? '' : 's'}`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeletingItem(true);
    try {
      if (pendingDelete.kind === 'product') {
        await deleteProduct(pendingDelete.id);
        setProducts(prev => prev.filter(p => p.id !== pendingDelete.id));
        setSelectedProductIds(prev => prev.filter(x => x !== pendingDelete.id));
        toast.success('Product deleted');
      } else if (pendingDelete.kind === 'bulk-products') {
        await Promise.all(pendingDelete.ids.map(id => deleteProduct(id)));
        setProducts(prev => prev.filter(p => !pendingDelete.ids.includes(p.id)));
        setSelectedProductIds([]);
        toast.success(`${pendingDelete.ids.length} products deleted.`);
      } else if (pendingDelete.kind === 'discount') {
        await deleteDiscountCode(pendingDelete.id);
        setDiscounts(prev => prev.filter(d => d.id !== pendingDelete.id));
        toast.success('Discount code deleted');
      } else if (pendingDelete.kind === 'category') {
        await deleteCategory(pendingDelete.id);
        setCategories(prev => prev.filter(c => c.id !== pendingDelete.id));
        toast.success('Category deleted');
      } else if (pendingDelete.kind === 'review') {
        await deleteReview(pendingDelete.id);
        setReviews(prev => prev.filter(r => r.id !== pendingDelete.id));
        toast.success('Review deleted');
      }
      setPendingDelete(null);
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed. Check your admin permissions.');
    } finally {
      setDeletingItem(false);
    }
  };

  const handleExportOrdersCsv = () => {
    if (orders.length === 0) {
      toast.error('No orders to export yet.');
      return;
    }
    const headers = ['Order ID', 'Date', 'Customer', 'Phone', 'Location', 'Address', 'Payment Method', 'Payment Status', 'Payment Ref', 'Order Status', 'Total (NGN)'];
    const rows = orders.map((ord) => [
      `ORD-${String(ord.id || '').slice(0, 8).toUpperCase()}`,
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
    ]);
    downloadCsv(`lima-orders-${format(new Date(), 'yyyy-MM-dd')}.csv`, headers, rows);
    toast.success(`Exported ${orders.length} orders to CSV.`);
  };

  const handleExportSubscribersCsv = () => {
    if (subscribers.length === 0) {
      toast.error('No subscribers to export yet.');
      return;
    }
    const headers = ['#', 'Email', 'Subscribed Date'];
    const rows = subscribers.map((sub, idx) => [
      idx + 1,
      sub.email || '',
      safeFormatDate(sub.subscribed_at, 'yyyy-MM-dd', ''),
    ]);
    downloadCsv(`lima-subscribers-${format(new Date(), 'yyyy-MM-dd')}.csv`, headers, rows);
    toast.success(`Exported ${subscribers.length} subscribers to CSV.`);
  };

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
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
      toast.success(successMessage);
    } catch (err: any) {
      toast.error(err?.message || 'Could not update review status.');
    } finally {
      setModeratingReviewId(null);
    }
  };

  const menuItems = [
    { id: 'dashboard' as AdminView, label: 'Analytics', icon: LayoutDashboard },
    { id: 'orders' as AdminView, label: 'Orders', icon: ShoppingBag },
    { id: 'shipping-payment' as AdminView, label: 'Shipping & Pay', icon: Truck },
    { id: 'add-product' as AdminView, label: 'Product Lab', icon: Plus },
    { id: 'manage-products' as AdminView, label: 'Inventory', icon: Package },
    { id: 'discounts' as AdminView, label: 'Promotions', icon: Percent },
    { id: 'newsletter' as AdminView, label: 'Subscribers', icon: Mail },
    { id: 'messages' as AdminView, label: 'Support Hub', icon: MessageSquare },
    { id: 'reviews' as AdminView, label: 'Reviews', icon: Star },
    { id: 'branding' as AdminView, label: 'Branding', icon: ImageIcon },
    { id: 'landing' as AdminView, label: 'Landing Page', icon: LayoutTemplate },
    { id: 'categories' as AdminView, label: 'Categories', icon: Menu },
    { id: 'customers' as AdminView, label: 'Customers', icon: Users },
    { id: 'settings' as AdminView, label: 'Core Config', icon: SettingsIcon }
  ];

  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const totalRevenue = activeOrders.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0);
  const aov = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;
  const pendingOrdersCount = orders.filter(o => o.status === 'pending').length;
  const unreadMessagesCount = messages.filter(m => !m.is_read).length;
  const pendingReviewsCount = reviews.filter(r => r.status === 'pending').length;

  const renderContent = () => {
    if (loading) return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-primary/20 rounded-full"></div>
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
        </div>
        <div className="text-center">
          <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-[0.3em] mb-1">Synchronizing Mainframe</p>
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Accessing Secure Data Layers...</p>
        </div>
      </div>
    );

    switch (activeView) {
      case 'dashboard': {
        return (
          <div className="space-y-12 animate-in fade-in duration-700">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/5 dark:bg-primary/10 border border-primary/10 rounded-full">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className="text-[10px] font-black text-primary dark:text-blue-300 uppercase tracking-widest">Live Store Analytics</span>
                </div>
                <h1 className="text-4xl sm:text-5xl font-black text-gray-900 dark:text-white leading-none tracking-tighter">Command Center</h1>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Live overview of orders, inventory, customers, and messages.</p>
              </div>
              
              <div className="flex items-center gap-4">
                 <div className="px-5 py-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[28px] shadow-sm flex items-center gap-4">
                    <div className="text-right">
                       <p className="text-[10px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest leading-none mb-1">Registered Customers</p>
                       <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter">{customers.length} Users</p>
                    </div>
                    <div className="w-12 h-12 rounded-full border-4 border-primary/15 flex items-center justify-center">
                       <Users className="w-5 h-5 text-primary dark:text-blue-400" />
                    </div>
                 </div>
              </div>
            </div>

            {/* Matrix Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Gross Revenue', value: formatNaira(totalRevenue), secondary: `${activeOrders.length} Orders`, icon: DollarSign, trend: 'up' },
                { label: 'Avg Order Value', value: formatNaira(aov), secondary: 'Excl. Cancelled', icon: Zap, trend: 'neutral' },
                { label: 'Subscribers', value: subscribers.length, secondary: `${products.length} Products`, icon: TrendingUp, trend: 'up' },
                { label: 'Pending Orders', value: pendingOrdersCount, secondary: pendingOrdersCount > 0 ? 'Action Req' : 'All Clear', icon: ShoppingBag, trend: pendingOrdersCount > 0 ? 'down' : 'up' },
              ].map((stat, i) => {
                const Icon = stat.icon;
                return (
                  <div key={i} className="group bg-white dark:bg-gray-950 rounded-[40px] p-6 sm:p-8 border border-gray-200 dark:border-gray-800 hover:border-primary/20 transition-all shadow-sm hover:shadow-2xl hover:shadow-primary/5">
                    <div className="flex items-center justify-between mb-6">
                       <div className="p-4 bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-white rounded-3xl group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-500">
                          <Icon className="w-6 h-6" />
                       </div>
                       <div className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest ${stat.trend === 'up' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : stat.trend === 'down' ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                          {stat.secondary}
                       </div>
                    </div>
                    <div className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-600 dark:text-gray-300 mb-2">{stat.label}</div>
                    <div className="text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{stat.value}</div>
                  </div>
                );
              })}
            </div>

            {/* Visual Analytics */}
            <div className="grid lg:grid-cols-3 gap-8">
               <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[48px] border border-gray-200 dark:border-gray-800 shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between mb-10 relative z-10">
                     <div>
                        <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs mb-1">Financial Trajectory</h3>
                        <p className="text-[10px] text-gray-600 dark:text-gray-300 font-bold uppercase tracking-widest">Revenue Flow Over Last 15 Orders</p>
                     </div>
                     <div className="flex gap-2">
                        <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                        <div className="w-3 h-3 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
                     </div>
                  </div>
                  <div className="h-[300px] sm:h-[350px] w-full relative z-10">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueData}>
                        <defs>
                          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28}/>
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="6 6" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                        <XAxis 
                          dataKey="date" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fontSize: 10, fontWeight: 'bold', fill: '#64748b'}} 
                          dy={10}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fontSize: 10, fontWeight: 'bold', fill: '#64748b'}} 
                        />
                        <Tooltip 
                          contentStyle={{borderRadius: '20px', border: '1px solid #e2e8f0', background: '#fff', boxShadow: '0 20px 40px -12px rgba(0,0,0,0.18)', padding: '14px'}}
                          itemStyle={{fontWeight: '900', color: '#0f172a', fontSize: '14px'}}
                          labelStyle={{fontWeight: 'bold', marginBottom: '6px', color: '#475569', fontSize: '10px', textTransform: 'uppercase'}}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="amount" 
                          stroke="#2563eb" 
                          strokeWidth={3.5} 
                          fillOpacity={1} 
                          fill="url(#colorRev)" 
                          animationBegin={150}
                          animationDuration={1000}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/2 rounded-full translate-x-1/3 -translate-y-1/3 blur-3xl"></div>
               </div>

               <div className="space-y-8">
                  <div className="bg-gray-950 dark:bg-black p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[48px] shadow-2xl relative overflow-hidden flex flex-col justify-between group h-full">
                     <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full translate-x-1/2 -translate-y-1/2 blur-[100px] group-hover:bg-primary/30 transition-all duration-700"></div>
                      <div className="relative z-10">
                        <h3 className="text-[10px] uppercase font-black tracking-[0.3em] text-gray-300 mb-8">Inventory Health</h3>
                        {(() => {
                          const total = Math.max(products.length, 1);
                          const healthyCount = products.filter(p => (p.stock_quantity || 0) > 5).length;
                          const lowCount = products.filter(p => (p.stock_quantity || 0) > 0 && (p.stock_quantity || 0) <= 5).length;
                          const outCount = products.filter(p => (p.stock_quantity || 0) <= 0).length;
                          const criticalCount = lowCount + outCount;
                          const healthyPct = Math.round((healthyCount / total) * 100);
                          const criticalPct = Math.min(100, Math.round((criticalCount / total) * 100));
                          return (
                            <div className="space-y-8">
                              <div>
                                <div className="flex justify-between text-xs font-black mb-3 uppercase tracking-widest text-gray-200">
                                  <span>In Stock (&gt;5)</span>
                                  <span className="text-emerald-300">{healthyCount} Products</span>
                                </div>
                                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${healthyPct}%` }}
                                    transition={{ duration: 1.2, ease: 'easeOut' }}
                                    className="h-full bg-emerald-400 rounded-full"
                                  />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between text-xs font-black mb-3 uppercase tracking-widest text-gray-200">
                                  <span>Low / Out of Stock</span>
                                  <span className="text-amber-300">{lowCount} Low · {outCount} Out</span>
                                </div>
                                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${criticalPct}%` }}
                                    transition={{ duration: 1.2, ease: 'easeOut', delay: 0.15 }}
                                    className="h-full bg-amber-400 rounded-full"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="relative z-10 pt-10">
                        {(() => {
                          const lowOrOut = products.filter(p => (p.stock_quantity || 0) <= 5);
                          const affectedCats = Array.from(new Set(lowOrOut.map(p => p.category))).slice(0, 3);
                          return (
                            <button
                              type="button"
                              onClick={() => setActiveView('manage-products')}
                              className="w-full text-left flex items-center gap-4 p-5 bg-white/10 hover:bg-white/15 rounded-[28px] border border-white/10 transition-colors"
                            >
                              <div className="w-12 h-12 shrink-0 bg-amber-500/20 rounded-2xl flex items-center justify-center">
                                <Bell className="w-5 h-5 text-amber-300" />
                              </div>
                              <div>
                                <p className="text-[10px] font-black text-white uppercase tracking-widest">
                                  {lowOrOut.length > 0 ? `Stock Alert (${lowOrOut.length})` : 'All Stock Healthy'}
                                </p>
                                <p className="text-xs text-gray-200 font-medium leading-relaxed">
                                  {lowOrOut.length > 0
                                    ? `Restock recommended${affectedCats.length ? ` in: ${affectedCats.join(', ')}` : ''}. Click to view.`
                                    : 'Every product currently has more than 5 units available.'}
                                </p>
                              </div>
                            </button>
                          );
                        })()}
                      </div>
                  </div>
               </div>
            </div>

            {/* Recent Activity Grid */}
            <div className="grid lg:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[48px] border border-gray-100 dark:border-gray-800 shadow-sm transition-all hover:shadow-xl hover:shadow-primary/5">
                   <div className="flex items-center justify-between mb-10">
                      <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs">Transactional Feed</h3>
                      <button onClick={() => setActiveView('orders')} className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Full Audit →</button>
                   </div>
                   <div className="space-y-6">
                      {orders.slice(0, 5).map((ord, idx) => (
                        <div key={ord.id} className="flex items-center justify-between p-5 bg-gray-50/50 dark:bg-gray-900/50 rounded-[28px] border border-gray-50 dark:border-gray-800 group hover:border-primary/20 transition-all">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-gray-950 border border-gray-100 dark:border-gray-800 flex items-center justify-center text-[10px] font-black text-gray-400 uppercase tracking-tighter">
                                 O-{idx+1}
                              </div>
                               <div>
                                  <p className="text-sm font-black text-gray-900 dark:text-white mb-0.5">#{String(ord.id || '').slice(0, 8).toUpperCase()}</p>
                                  <p className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">{safeFormatDate(ord.created_at, 'MMM dd, HH:mm')} • {ord.shipping_location || 'Berger'}</p>
                               </div>
                            </div>
                            <div className="text-right">
                               <p className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{formatNaira(ord.total_amount)}</p>
                               <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${ord.status === 'pending' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'}`}>{ord.status}</span>
                            </div>
                         </div>
                       ))}
                      {orders.length === 0 && <p className="text-center text-gray-400 italic text-xs py-10">Waiting for first transaction...</p>}
                   </div>
                </div>

                <div className="bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[48px] border border-gray-100 dark:border-gray-800 shadow-sm transition-all hover:shadow-xl hover:shadow-primary/5">
                   <div className="flex items-center justify-between mb-10">
                      <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs">Customer Inquiries</h3>
                      <button onClick={() => setActiveView('messages')} className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Support Core →</button>
                   </div>
                   <div className="space-y-6">
                      {messages.filter(m => !m.is_read).slice(0, 5).map((msg) => (
                        <div key={msg.id} className="flex items-center justify-between p-5 bg-gray-50/50 dark:bg-gray-900/50 rounded-[28px] border border-gray-50 dark:border-gray-800">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-lg">
                                 {msg.name.charAt(0)}
                              </div>
                              <div>
                                 <p className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{msg.name}</p>
                                 <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest truncate max-w-[150px]">{msg.email}</p>
                              </div>
                           </div>
                           <div className="text-right">
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1">
                                 <MessageSquare className="w-3 h-3" />
                                 New Inbound
                              </p>
                           </div>
                        </div>
                      ))}
                      {messages.filter(m => !m.is_read).length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center py-20 opacity-30 grayscale">
                           <CheckCircle className="w-12 h-12 text-green-500 mb-4" />
                           <p className="text-xs font-black uppercase tracking-widest text-gray-400">Hub is 100% Normalized</p>
                        </div>
                      )}
                   </div>
                </div>
            </div>
          </div>
        );
      }
      case 'orders': {
        return (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Order Pipeline</h1>
                <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest mt-1">Total throughput management ({orders.length} orders)</p>
              </div>
              <div className="flex flex-wrap gap-2">
                 <button type="button" onClick={handleExportOrdersCsv} className="px-5 py-2.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-800 dark:text-gray-200 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">Export CSV</button>
                 <button type="button" onClick={() => window.print()} className="px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-colors">Print Orders</button>
              </div>
            </div>
            
            <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 border-b border-gray-200 dark:border-gray-800">
                    <tr>
                      <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Transaction ID</th>
                      <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Financials</th>
                      <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Customer</th>
                      <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Order Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {orders.map(ord => {
                      const buyerPhone = sanitizeWhatsAppNumber(ord.customer_phone);
                      const waLink = buyerPhone
                        ? `https://wa.me/${buyerPhone}?text=${encodeURIComponent(`Hello ${ord.customer_name || ''}, regarding your Lima Essential order #${String(ord.id || '').slice(0, 8).toUpperCase()} (${formatNaira(ord.total_amount)}):`)}`
                        : null;
                      const isConfirmed = ord.payment_status === 'confirmed';
                      return (
                      <tr key={ord.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors group">
                        <td className="p-4 sm:p-6 lg:p-8">
                           <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black text-gray-700 dark:text-gray-200">#</div>
                              <div>
                                 <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">ORD-{String(ord.id || '').slice(0, 8).toUpperCase()}</div>
                                 <div className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">{safeFormatDate(ord.created_at, 'MMM dd, HH:mm')}</div>
                                 {ord.shipping_location && (
                                   <div className="text-[10px] font-bold text-primary dark:text-blue-400 mt-0.5">{ord.shipping_location}</div>
                                 )}
                              </div>
                           </div>
                        </td>
                        <td className="p-6 sm:p-8">
                          <div className="text-lg font-black text-gray-900 dark:text-white tracking-tighter">{formatNaira(ord.total_amount)}</div>
                          <div className="text-[10px] font-bold text-gray-600 dark:text-gray-400 mt-0.5">{ord.payment_method || 'Manual Bank Transfer'}</div>
                          {ord.payment_reference && (
                            <div className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold mt-0.5">Ref: {ord.payment_reference}</div>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handlePaymentStatus(ord.id, isConfirmed ? 'pending_verification' : 'confirmed')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all ${
                                isConfirmed
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200'
                                  : 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200'
                              }`}
                            >
                              <CheckCircle className="w-3 h-3" />
                              {isConfirmed ? 'Payment Confirmed' : 'Confirm Payment'}
                            </button>
                            {ord.payment_receipt_url && (
                              <button
                                type="button"
                                onClick={() => handleViewReceipt(ord.id, ord.payment_receipt_url)}
                                disabled={loadingReceiptId === ord.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/40 dark:text-blue-200 transition-all disabled:opacity-60"
                              >
                                <FileImage className="w-3 h-3" />
                                {loadingReceiptId === ord.id ? 'Loading...' : 'View Receipt'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-6 sm:p-8">
                           <div className="text-sm font-bold text-gray-800 dark:text-gray-200 mb-0.5">{ord.customer_name || 'Customer'}</div>
                           <div className="text-[11px] font-medium text-gray-600 dark:text-gray-400">{ord.customer_phone || ord.email || 'No phone'}</div>
                           {ord.delivery_address && (
                             <div className="text-[10px] text-gray-500 dark:text-gray-400 max-w-[200px] truncate mt-0.5">{ord.delivery_address}</div>
                           )}
                           {waLink && (
                             <a
                               href={waLink}
                               target="_blank"
                               rel="noopener noreferrer"
                               className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                             >
                               <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" /> Chat Buyer
                             </a>
                           )}
                        </td>
                        <td className="p-6 sm:p-8">
                           <div className="relative inline-block w-full max-w-[160px]">
                            <select
                              aria-label={`Order status for ${ord.id.slice(0, 8)}`}
                              className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-[18px] text-[10px] font-black uppercase tracking-widest p-3 pr-8 appearance-none focus:ring-4 focus:ring-primary/10 outline-none text-gray-800 dark:text-gray-200"
                              value={ord.status || 'pending'}
                              onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                            >
                              <option value="pending">Pending</option>
                              <option value="processing">Processing</option>
                              <option value="shipped">Shipped</option>
                              <option value="delivered">Delivered</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                               <ChevronDown className="w-3 h-3 text-gray-400" />
                            </div>
                           </div>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
                {orders.length === 0 && (
                  <div className="py-16 px-6 text-center text-sm font-bold text-gray-600 dark:text-gray-300">
                    No orders received yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'add-product': {
        return (
          <div className="max-w-5xl space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">{editingId ? 'Modify SKU' : 'Product Studio'}</h1>
                <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">Global inventory entry point</p>
              </div>
              {editingId && (
                <button type="button" onClick={() => { setEditingId(null); setNewProduct({ name: '', price: '', sale_price: '', description: '', category: defaultCategoryName, image_url: '', inStock: true, stock_quantity: '50', is_flash_sale: false, flash_sale_ends_at: '', tags: '' }); setActiveView('manage-products'); }} className="h-12 px-5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-rose-600 hover:text-white">Cancel Edit</button>
              )}
            </div>
            
            <form onSubmit={handleAddProduct} className="grid lg:grid-cols-3 gap-8 lg:gap-10">
               <div className="lg:col-span-2 space-y-8">
                  <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] p-5 sm:p-8 lg:p-10 border border-gray-200 dark:border-gray-800 shadow-sm space-y-6 sm:space-y-10 relative overflow-hidden">
                     <div className="absolute top-0 right-0 w-32 h-32 bg-primary/2 rounded-full -translate-y-1/2 translate-x-1/2"></div>
                     <div className="space-y-6">
                        <div>
                           <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Product Name</label>
                           <input type="text" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 focus:ring-4 focus:ring-primary/10 transition-all outline-none rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500" placeholder="Product Name..." required />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-8">
                           <div>
                              <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Price (₦)</label>
                              <input type="number" min="0" step="any" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/10" required />
                           </div>
                           <div>
                              <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Sale Price (Optional)</label>
                              <input type="number" min="0" step="any" value={newProduct.sale_price} onChange={(e) => setNewProduct({ ...newProduct, sale_price: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10" placeholder="Sale Price..." />
                           </div>
                        </div>
                        <div>
                           <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Description</label>
                           <textarea value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-medium text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10 resize-none" rows={5} placeholder="Describe the product clearly..." required />
                        </div>
                        <div>
                           <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Tags (comma separated)</label>
                           <input type="text" value={newProduct.tags} onChange={(e) => setNewProduct({ ...newProduct, tags: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-medium text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10" placeholder="Featured, New, Best Seller..." />
                        </div>
                     </div>
                  </div>
               </div>

               <div className="space-y-8">
                  <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] p-5 sm:p-8 lg:p-10 border border-gray-100 dark:border-gray-800 shadow-sm relative group overflow-hidden">
                     <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-600 dark:text-gray-400 mb-6 text-center">Studio Visualization</label>
                     <div className="aspect-square bg-gray-50 dark:bg-gray-900 rounded-[28px] sm:rounded-[32px] border border-dashed border-gray-200 dark:border-gray-800 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-all group-hover:bg-gray-100/50 dark:group-hover:bg-gray-900/80">
                        {newProduct.image_url ? (
                          <>
                            <img src={safeImageSrc(newProduct.image_url)} alt="Product preview" className="w-full h-full object-contain mb-2 drop-shadow-2xl" />
                            <div className="hidden lg:flex absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex-col items-center justify-center gap-2">
                               <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-gray-900"><RefreshCcw className="w-6 h-6" /></div>
                               <span className="text-[10px] font-black text-white uppercase tracking-widest">Update Asset</span>
                            </div>
                            <span className="lg:hidden absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-gray-900/90 text-white text-[10px] font-black uppercase tracking-wider whitespace-nowrap flex items-center gap-1.5 shadow-lg">
                              <RefreshCcw className="w-3 h-3" aria-hidden="true" />
                              Tap to change
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="w-20 h-20 bg-primary/5 flex items-center justify-center rounded-3xl mb-4"><ImageIcon className="w-10 h-10 text-primary" /></div>
                            <p className="text-[10px] font-black text-gray-400 text-center uppercase tracking-widest max-w-[120px]">Upload High Res Studio Photo</p>
                          </>
                        )}
                        <input type="file" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" />
                     </div>
                     {uploading && (
                       <div className="mt-4 flex items-center gap-3 px-4 py-2 bg-primary/5 rounded-full border border-primary/10">
                          <div className="w-1.5 h-1.5 bg-primary rounded-full animate-ping"></div>
                          <p className="text-[9px] font-black text-primary uppercase tracking-widest">Transmitting Asset to Bucket...</p>
                       </div>
                     )}
                  </div>

                  <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] p-5 sm:p-8 lg:p-10 border border-gray-200 dark:border-gray-800 shadow-sm space-y-6 sm:space-y-8">
                     <div>
                        <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Category</label>
                        <div className="relative">
                          <select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-xs uppercase tracking-wider outline-none appearance-none text-gray-900 dark:text-white">
                            {categories.length > 0 ? (
                              categories.map((cat) => (
                                <option key={cat.id} value={cat.name}>{cat.name}</option>
                              ))
                            ) : (
                              <option value={newProduct.category || 'General'}>{newProduct.category || 'General'}</option>
                            )}
                          </select>
                          <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 dark:text-gray-300 pointer-events-none" />
                        </div>
                     </div>
                     <div>
                        <label className="block text-[11px] font-black uppercase tracking-[0.15em] text-gray-700 dark:text-gray-300 mb-2 ml-1">Stock Quantity</label>
                        <input type="number" min="0" value={newProduct.stock_quantity} onChange={(e) => setNewProduct({ ...newProduct, stock_quantity: e.target.value })} className="w-full px-5 py-4 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white outline-none" required />
                     </div>
                     
                     <div className="space-y-4">
                        <div className={`flex items-center justify-between p-6 rounded-[28px] border transition-all ${newProduct.is_flash_sale ? 'bg-rose-500/10 border-rose-500/20' : 'bg-gray-50 dark:bg-gray-900 border-gray-100 dark:border-gray-800'}`}>
                           <div className="flex items-center gap-4">
                              <Zap className={`w-5 h-5 ${newProduct.is_flash_sale ? 'text-rose-500' : 'text-gray-400'}`} />
                              <div>
                                 <span className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-widest block">Hyper-Sale Mode</span>
                                 <span className="text-[8px] font-bold text-gray-400 uppercase">Automatic Expiry Control</span>
                              </div>
                           </div>
                           <label className="relative inline-flex items-center cursor-pointer">
                              <input type="checkbox" className="sr-only peer" checked={newProduct.is_flash_sale} onChange={(e) => setNewProduct({...newProduct, is_flash_sale: e.target.checked})} />
                              <div className="w-11 h-6 bg-gray-200 dark:bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-500"></div>
                           </label>
                        </div>
                        
                        {newProduct.is_flash_sale && (
                           <div className="p-6 bg-white dark:bg-black rounded-[28px] border border-rose-500/10 animate-in zoom-in-95 duration-500">
                              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-3">Termination Timestamp</label>
                              <input 
                                 type="datetime-local" 
                                 value={newProduct.flash_sale_ends_at} 
                                 onChange={(e) => setNewProduct({...newProduct, flash_sale_ends_at: e.target.value})}
                                 className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[18px] font-black text-xs outline-none text-gray-900 dark:text-white"
                                 required={newProduct.is_flash_sale}
                              />
                           </div>
                        )}
                     </div>
                  </div>

                  <button type="submit" className="w-full py-6 bg-primary text-primary-foreground hover:bg-primary/90 font-black rounded-[32px] transition-all shadow-2xl hover:shadow-primary/30 uppercase tracking-[0.2em] text-sm active:scale-95">
                     {editingId ? 'Push Live Update' : 'Initialize SKU Vector'}
                  </button>
               </div>
            </form>
          </div>
        );
      }

      case 'manage-products': {
        return (
          <div className="space-y-10 animate-in fade-in slide-in-from-top-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Inventory Core</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Lifecycle control for all active units</p>
              </div>
              <div className="flex items-center gap-4">
                 {selectedProductIds.length > 0 && (
                  <div className="flex items-center gap-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/30 rounded-3xl px-6 py-3">
                    <span className="text-xs font-black text-rose-700 dark:text-rose-400">{selectedProductIds.length} Targeted</span>
                    <button onClick={handleBulkDelete} className="bg-rose-600 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-700 transition-all shadow-lg active:scale-95">Purge Selected</button>
                    <button onClick={() => setSelectedProductIds([])} className="text-[10px] font-black text-rose-400 uppercase tracking-widest hover:underline">Clear</button>
                  </div>
                )}
                <button onClick={() => setActiveView('add-product')} className="h-14 px-8 bg-primary text-primary-foreground hover:bg-primary/90 rounded-3xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center gap-3 active:scale-95"><Plus className="w-5 h-5" /> New Asset</button>
              </div>
            </div>
            
            <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-gray-50 dark:bg-gray-900/70 border-b border-gray-200 dark:border-gray-800">
                  <tr>
                    <th className="p-8 w-10">
                      <input type="checkbox"
                        checked={selectedProductIds.length === products.length && products.length > 0}
                        onChange={(e) => setSelectedProductIds(e.target.checked ? products.map(p => p.id) : [])}
                        className="w-5 h-5 rounded-[6px] text-primary border-gray-200 dark:border-gray-800 focus:ring-primary/20 bg-white dark:bg-gray-950"
                      />
                    </th>
                    <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Master Designation</th>
                    <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Valuation</th>
                    <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Availability Pulse</th>
                    <th className="p-8 text-right font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Control Hub</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-900">
                  {products.map(product => (
                    <tr key={product.id} className={`hover:bg-gray-50/50 dark:hover:bg-gray-900/50 group transition-all duration-300 ${selectedProductIds.includes(product.id) ? 'bg-primary/[0.03] dark:bg-primary/[0.03]' : ''}`}>
                      <td className="p-8">
                        <input type="checkbox"
                          checked={selectedProductIds.includes(product.id)}
                          onChange={() => toggleSelectProduct(product.id)}
                          className="w-5 h-5 rounded-[6px] text-primary border-gray-200 dark:border-gray-800 focus:ring-primary/20 bg-white dark:bg-gray-950"
                        />
                      </td>
                      <td className="p-8">
                        <div className="flex items-center space-x-6">
                           <div className="relative">
                              <img src={safeImageSrc(product.image_url)} alt={product.name} className="w-20 h-20 rounded-[28px] object-cover bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 transition-all group-hover:scale-105" />
                              {product.is_flash_sale && <div className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 rounded-full flex items-center justify-center border-2 border-white dark:border-gray-950"><Zap className="w-3 h-3 text-white fill-current" /></div>}
                           </div>
                           <div className="space-y-1">
                              <span className="font-black text-gray-900 dark:text-white block tracking-tighter text-lg leading-none">{product.name}</span>
                              <div className="flex items-center gap-3">
                                 <span className="text-[9px] font-black text-primary dark:text-blue-400 underline underline-offset-4 uppercase tracking-[0.2em]">{product.category}</span>
                                 <span className="w-1 h-1 bg-gray-300 dark:bg-gray-700 rounded-full"></span>
                                 <span className="text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{product.tags?.slice(0, 2).join(' • ')}</span>
                              </div>
                           </div>
                        </div>
                      </td>
                      <td className="p-8">
                         <div className="text-xl font-black text-gray-900 dark:text-white tracking-tighter mb-1">{formatNaira(product.price)}</div>
                         {product.sale_price && <div className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-widest">Active Flash: {formatNaira(product.sale_price)}</div>}
                      </td>
                      <td className="p-8">
                        {(() => {
                          const qty = product.stock_quantity ?? 0;
                          if (qty <= 0) {
                            return (
                              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-200">
                                <div className="w-2 h-2 rounded-full bg-rose-600" />
                                Sold Out
                              </div>
                            );
                          }
                          if (qty <= 5) {
                            return (
                              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-200">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Low Stock: {qty} left
                              </div>
                            );
                          }
                          return (
                            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-200">
                              <div className="w-2 h-2 rounded-full bg-emerald-600" />
                              In Stock: {qty}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="p-8 text-right">
                        <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              aria-label={`Edit ${product.name}`}
                              onClick={() => handleEditProductClick(product)}
                              className="w-11 h-11 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:text-primary hover:bg-primary/10 rounded-2xl transition-all border border-gray-200 dark:border-gray-700"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${product.name}`}
                              onClick={() => setPendingDelete({ kind: 'product', id: product.id, name: product.name })}
                              className="w-11 h-11 flex items-center justify-center text-rose-700 dark:text-rose-300 hover:text-white hover:bg-rose-600 rounded-2xl transition-all border border-rose-200 dark:border-rose-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {products.length === 0 && (
                <div className="py-16 px-6 text-center text-sm font-bold text-gray-600 dark:text-gray-300">
                  No products yet. Tap &ldquo;New Asset&rdquo; to add your first product.
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'messages': {
        return (
          <div className="max-w-4xl space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div>
               <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Support Core</h1>
               <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Active customer communication vectors</p>
            </div>
            <div className="grid gap-8">
              {messages.map(m => (
                <div key={m.id} className={`bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] shadow-sm border p-5 sm:p-8 lg:p-10 transition-all duration-500 relative overflow-hidden group ${m.is_read ? 'border-gray-100 dark:border-gray-900 opacity-60 grayscale' : 'border-primary ring-4 sm:ring-8 ring-primary/5 shadow-2xl shadow-primary/10'}`}>
                  {!m.is_read && <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2"></div>}
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-6 sm:mb-10 relative z-10">
                    <div className="flex items-center gap-4 sm:gap-6 min-w-0">
                       <div className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 bg-gray-100 dark:bg-gray-800 rounded-2xl sm:rounded-[28px] border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-700 dark:text-gray-200 font-black text-2xl sm:text-4xl group-hover:scale-105 transition-transform">
                          {String(m.name || '?').charAt(0)}
                       </div>
                       <div className="min-w-0">
                         <h3 className="font-black text-lg sm:text-xl text-gray-900 dark:text-white tracking-tight leading-none mb-2 truncate">{m.name}</h3>
                         <div className="text-sm font-black text-primary dark:text-blue-400 underline underline-offset-4 flex items-center gap-2 break-all">
                             <Mail className="w-4 h-4 shrink-0" />
                             {m.email}
                         </div>
                       </div>
                    </div>
                    {!m.is_read && (
                       <button type="button" onClick={() => handleMarkRead(m.id)} className="px-6 py-3 sm:px-8 sm:py-4 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-primary/90 transition-all shadow-xl active:scale-95 shrink-0">
                          Mark as Read
                       </button>
                    )}
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-900 p-5 sm:p-8 lg:p-10 rounded-2xl sm:rounded-[32px] border border-gray-200 dark:border-gray-800 text-base sm:text-lg font-medium text-gray-800 dark:text-gray-200 leading-relaxed italic relative z-10">
                     <Quote className="w-10 h-10 text-gray-200 dark:text-gray-700 absolute -top-4 -left-4 -z-10" />
                     "{m.message}"
                  </div>
                   <div className="mt-6 sm:mt-10 flex flex-wrap gap-3 justify-between items-center text-[10px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-[0.15em] border-t border-gray-100 dark:border-gray-800 pt-6">
                      <span>ID: {String(m.id || '').slice(0, 12)}</span>
                      <span className="flex items-center gap-2">
                         <div className="w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500 rounded-full"></div>
                         Received {safeFormatDate(m.created_at, 'PPP')}
                      </span>
                   </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="p-10 sm:p-20 lg:p-32 text-center bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[60px] border-2 border-dashed border-gray-200 dark:border-gray-800">
                   <div className="w-20 h-20 bg-gray-100 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-8"><CheckCircle className="w-10 h-10 text-emerald-500" /></div>
                   <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-500 dark:text-gray-400">No pending inquiries</p>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'settings': {
        return (
          <div className="max-w-4xl space-y-12 animate-in fade-in slide-in-from-right-4 duration-700">
            <div>
               <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Environment Variables</h1>
               <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Global core configuration state</p>
            </div>
            
            <div className="bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-12 rounded-3xl sm:rounded-[60px] shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-amber-400 to-rose-500"></div>
               <form onSubmit={handleSettingsUpdate} className="space-y-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
                  {Object.keys(settings).sort().map(key => (
                    <div key={key} className={['banner_headline', 'banner_subtext'].includes(key) ? 'md:col-span-2' : ''}>
                      <div className="flex items-center justify-between mb-3 ml-1">
                         <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 block">{key.replace(/_/g, ' ')}</label>
                         <div className="text-[8px] font-black text-primary/40 uppercase tracking-tighter">System Key</div>
                      </div>
                      <input 
                        type="text" 
                        className="w-full border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 focus:bg-white dark:focus:bg-black focus:ring-8 focus:ring-primary/10 transition-all rounded-[24px] px-8 py-5 text-sm font-black text-gray-900 dark:text-white outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 shadow-inner" 
                        value={settings[key]} 
                        onChange={(e) => setSettings({...settings, [key]: e.target.value})} 
                      />
                    </div>
                  ))}
                </div>
                <div className="pt-8 space-y-6">
                  <button type="submit" disabled={savingSettings} className="w-full bg-primary text-primary-foreground py-5 sm:py-7 rounded-[28px] sm:rounded-[32px] font-black uppercase tracking-[0.2em] text-xs hover:bg-primary/90 transition-all shadow-2xl active:scale-[0.98] disabled:opacity-50">
                     {savingSettings ? 'Saving...' : 'Save All Settings'}
                  </button>
                  <div className="flex items-center justify-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/10 rounded-2xl border border-amber-100 dark:border-amber-900/20">
                     <AlertTriangle className="w-4 h-4 text-amber-500" />
                     <p className="text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest">Warning: Committing changes will trigger propagation across all client clusters.</p>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      }

      case 'shipping-payment': {
        return <AdminShippingPaymentPanel />;
      }

      case 'discounts': {
        return (
          <div className="max-w-6xl space-y-12 animate-in fade-in slide-in-from-right-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
               <div>
                  <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Promotion Engine</h1>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Seasonal campaigns (New Year, End of Year, etc.) & discount codes</p>
               </div>
            </div>

            {/* Editable Seasonal Campaign Banner Editor */}
            <div className="bg-white dark:bg-gray-950 p-6 sm:p-10 rounded-[40px] border border-gray-100 dark:border-gray-800 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-gray-800 pb-5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-gray-900 dark:text-white uppercase tracking-tight">Seasonal Sale Campaign</h3>
                    <p className="text-xs text-gray-500">Show any seasonal promotion (e.g. New Year Sale, End of Year Sale) across the top banner & /promotions page.</p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-3 cursor-pointer shrink-0">
                  <span className="text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-300">
                    {settings.promo_enabled === 'true' ? 'Live' : 'Off'}
                  </span>
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={settings.promo_enabled === 'true'}
                    onChange={(e) => setSettings({ ...settings, promo_enabled: e.target.checked ? 'true' : 'false' })}
                  />
                  <div className="w-12 h-6 bg-gray-200 dark:bg-gray-800 rounded-full relative peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-6" />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">Badge Label</label>
                  <input
                    type="text"
                    value={settings.promo_badge || ''}
                    onChange={(e) => setSettings({ ...settings, promo_badge: e.target.value })}
                    placeholder="New Year Sale"
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">Headline Line 1</label>
                  <input
                    type="text"
                    value={settings.promo_title || ''}
                    onChange={(e) => setSettings({ ...settings, promo_title: e.target.value })}
                    placeholder="NEW YEAR"
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">Highlight Word</label>
                  <input
                    type="text"
                    value={settings.promo_highlight || ''}
                    onChange={(e) => setSettings({ ...settings, promo_highlight: e.target.value })}
                    placeholder="MEGA SALE"
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">Top Banner Message</label>
                  <input
                    type="text"
                    value={settings.promo_banner_text || ''}
                    onChange={(e) => setSettings({ ...settings, promo_banner_text: e.target.value })}
                    placeholder="New Year Sale is live — shop seasonal deals now!"
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">End Date (Optional)</label>
                  <input
                    type="datetime-local"
                    value={settings.promo_ends_at || ''}
                    onChange={(e) => setSettings({ ...settings, promo_ends_at: e.target.value })}
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-1.5">Campaign Description</label>
                  <input
                    type="text"
                    value={settings.promo_subtitle || ''}
                    onChange={(e) => setSettings({ ...settings, promo_subtitle: e.target.value })}
                    placeholder="Celebrate the new year with special discounts on everyday essentials!"
                    className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSettingsUpdate}
                className="px-8 py-3.5 bg-primary text-primary-foreground rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Campaign Live'}
              </button>
            </div>
            
            <div className="grid lg:grid-cols-3 gap-10">
               {/* Add Discount Form */}
               <div className="lg:col-span-1">
                  <div className="bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm lg:sticky lg:top-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Initialize Discount</h3>
                     <form className="space-y-6" onSubmit={async (e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        const rawVal = parseFloat(formData.get('value') as string);
                        if (!Number.isFinite(rawVal) || rawVal <= 0) {
                           toast.error('Discount value must be greater than zero.');
                           return;
                        }
                        const rawMin = parseFloat((formData.get('min_purchase') as string) || '0');
                        const data = {
                           code: String(formData.get('code') || '').trim().toUpperCase(),
                           type: formData.get('type') as string,
                           value: rawVal,
                           active: true,
                           min_order: Number.isFinite(rawMin) && rawMin >= 0 ? rawMin : 0
                        };
                        try {
                           await createDiscountCode(data);
                           toast.success("Promo code deployed!");
                           loadData();
                           (e.target as HTMLFormElement).reset();
                        } catch (err: any) {
                           toast.error(err.message || "Failed to create code");
                        }
                     }}>
                        <div>
                           <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Promo Code</label>
                           <input name="code" required type="text" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10 uppercase" placeholder="LIMA50" />
                        </div>
                        <div>
                           <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Discount Type</label>
                           <select name="type" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-xs uppercase tracking-wider text-gray-900 dark:text-white outline-none">
                              <option value="percentage">Percentage Off</option>
                              <option value="fixed">Fixed Amount</option>
                           </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                           <div>
                              <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Value</label>
                              <input name="value" required min="0.01" step="any" type="number" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none" placeholder="15" />
                           </div>
                           <div>
                              <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Min. Order</label>
                              <input name="min_purchase" min="0" step="any" type="number" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none" placeholder="2000" />
                           </div>
                        </div>
                        <button type="submit" className="w-full py-4 bg-primary text-primary-foreground font-black uppercase text-[10px] tracking-widest rounded-2xl hover:bg-primary/90 transition-all shadow-xl active:scale-95">Deploy Promo</button>
                     </form>
                  </div>
               </div>

               {/* Manage Discounts Section */}
               <div className="lg:col-span-2">
                  <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm p-5 sm:p-8 lg:p-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-10 border-b border-gray-50 dark:border-gray-900 pb-4">Active Vectors</h3>
                     <div className="space-y-4">
                        {discounts.map((disc) => (
                           <div key={disc.id} className="group flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6 bg-gray-50 dark:bg-gray-900/70 rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-primary/20 transition-all">
                              <div className="flex items-center gap-4 sm:gap-6">
                                 <div className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl flex items-center justify-center shadow-lg ${disc.active ? 'bg-primary text-primary-foreground' : 'bg-gray-500 text-white grayscale'}`}>
                                    <Percent className="w-5 h-5 sm:w-6 sm:h-6" />
                                 </div>
                                 <div>
                                    <div className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-1">{disc.code}</div>
                                    <div className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">
                                       {disc.type === 'percentage' ? `${disc.value}% Discount` : `${formatNaira(disc.value)} Off`} • {disc.uses_count || 0} Activations
                                    </div>
                                 </div>
                              </div>
                              <div className="flex items-center gap-4">
                                 <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" aria-label={`Toggle ${disc.code}`} className="sr-only peer" checked={Boolean(disc.active)} onChange={async (e) => {
                                       const nextActive = e.target.checked;
                                       try {
                                          await toggleDiscountCode(disc.id, nextActive);
                                          setDiscounts(prev => prev.map(d => d.id === disc.id ? { ...d, active: nextActive } : d));
                                          toast.success(`${disc.code} ${nextActive ? 'enabled' : 'disabled'}`);
                                       } catch (err: any) {
                                          toast.error(err?.message || "State update failed");
                                       }
                                    }} />
                                    <div className="w-11 h-6 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                                 </label>
                                 <button
                                   type="button"
                                   aria-label={`Delete discount code ${disc.code}`}
                                   onClick={() => setPendingDelete({ kind: 'discount', id: disc.id, name: disc.code })}
                                   className="w-10 h-10 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-600 hover:text-white rounded-xl flex items-center justify-center transition-all"
                                 >
                                    <Trash2 className="w-4 h-4" />
                                 </button>
                              </div>
                           </div>
                        ))}
                        {discounts.length === 0 && (
                           <div className="py-20 text-center text-gray-500 dark:text-gray-400 font-black uppercase tracking-[0.2em] text-xs">No discount codes yet</div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
          </div>
        );
      }

      case 'newsletter': {
        return (
          <div className="max-w-5xl space-y-12 animate-in fade-in slide-in-from-left-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
               <div>
                  <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Broadcast Cluster</h1>
                  <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest mt-1">Newsletter subscriber database ({subscribers.length})</p>
               </div>
               <button type="button" onClick={handleExportSubscribersCsv} className="px-7 py-3.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl active:scale-95 transition-colors">Export CSV</button>
            </div>

            <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full min-w-[560px] text-left">
                   <thead className="bg-gray-50 dark:bg-gray-900/70 border-b border-gray-200 dark:border-gray-800">
                     <tr>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">#</th>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Email</th>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Subscribed</th>
                       <th className="p-4 sm:p-6 lg:p-8 text-right font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Status</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                     {subscribers.map((sub, idx) => (
                       <tr key={sub.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors group">
                         <td className="p-4 sm:p-6 lg:p-8">
                            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black text-gray-700 dark:text-gray-200">#{idx+1}</div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8">
                           <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{sub.email}</div>
                           <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                              Subscribed
                           </div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8">
                            <div className="text-xs sm:text-sm font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">
                               {safeFormatDate(sub.subscribed_at, 'MMM dd, yyyy', 'Legacy')}
                            </div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8 text-right">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">Active</span>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
                 {subscribers.length === 0 && (
                   <div className="p-32 text-center">
                      <div className="w-20 h-20 bg-gray-100 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-8 font-black text-3xl text-gray-500 dark:text-gray-400">?</div>
                      <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-500 dark:text-gray-400">No subscribers yet</p>
                   </div>
                 )}
               </div>
            </div>
          </div>
        );
      }

      case 'branding': {
        const previewPrimary = settings.primary_color || '#1e3a8a';
        const previewAccent = settings.accent_color || '#c2410c';
        const primaryText = getAccessibleForeground(previewPrimary);
        const accentText = getAccessibleForeground(previewAccent);
        return (
          <div className="max-w-6xl space-y-12 animate-in fade-in zoom-in-95 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Brand & Logo</h1>
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Logo, store name, motto, accessible theme colors & footer text</p>
              </div>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSettingsUpdate}
                className="px-10 py-4 bg-primary text-primary-foreground rounded-[28px] font-black uppercase text-xs tracking-[0.2em] shadow-xl hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Identity'}
              </button>
            </div>

            <div className="grid lg:grid-cols-2 gap-10">
              {/* Assets Section */}
              <div className="space-y-8">
                <div className="bg-white dark:bg-gray-950 p-6 sm:p-10 rounded-[40px] border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 pb-4">Brand Assets</h3>

                  {/* Logo editor */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300">Store Logo</label>
                      <div className="flex items-center gap-3">
                        <a
                          href={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                          download="lima-essential-logo.jpg"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" /> Download Logo
                        </a>
                        <button
                          type="button"
                          onClick={() => setSettings({ ...settings, logo_url: '/lima-logo.jpg' })}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-blue-400 hover:underline"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Reset to Default Logo
                        </button>
                      </div>
                    </div>
                    <div className="aspect-[3/1] bg-gray-50 dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 relative group flex items-center justify-center p-4 overflow-hidden">
                      <img
                        src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                        alt="Store Logo Preview"
                        className="max-h-full max-w-full object-contain rounded-xl drop-shadow-sm"
                      />
                      <span className="lg:hidden absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-gray-900/90 text-white text-[10px] font-bold">
                        Tap to change
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        aria-label="Upload store logo image"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const toastId = toast.loading("Uploading Logo...");
                          try {
                            const url = await uploadSiteAsset(file, `logo-${Date.now()}`);
                            setSettings({ ...settings, logo_url: url });
                            toast.success("Logo uploaded! Click Save Identity to publish.", { id: toastId });
                          } catch (err: any) {
                            toast.error(err.message || "Logo upload failed", { id: toastId });
                          }
                        }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Click the preview box to upload a JPG/PNG/WebP (max 5 MB), or paste an HTTPS URL below:</p>
                    <input
                      type="text"
                      value={settings.logo_url || ''}
                      onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                      placeholder="/lima-logo.jpg or https://..."
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>

                  {/* Brand Name & Motto */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2">Store Name</label>
                      <input
                        type="text"
                        value={settings.logo_text || ''}
                        onChange={(e) => setSettings({ ...settings, logo_text: e.target.value })}
                        placeholder="LIMA ESSENTIAL"
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2">Brand Motto</label>
                      <input
                        type="text"
                        value={settings.brand_motto || ''}
                        onChange={(e) => setSettings({ ...settings, brand_motto: e.target.value })}
                        placeholder="Everyday Essentials, Elevated."
                        className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                  </div>

                  {/* Hero backdrop */}
                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block">Hero Backdrop Image</label>
                    <div className="aspect-video bg-gray-50 dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 relative group flex items-center justify-center overflow-hidden">
                      {settings.hero_image_url ? (
                        <>
                          <img src={safeImageSrc(settings.hero_image_url)} alt="Hero Preview" className="w-full h-full object-cover" />
                          <span className="lg:hidden absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-gray-900/90 text-white text-[10px] font-bold">
                            Tap to change
                          </span>
                        </>
                      ) : (
                        <ImageIcon className="w-10 h-10 text-gray-500" />
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-label="Upload hero backdrop image"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const toastId = toast.loading("Uploading Hero Backdrop...");
                          try {
                            const url = await uploadSiteAsset(file, `hero-${Date.now()}`);
                            setSettings({ ...settings, hero_image_url: url });
                            toast.success("Hero image uploaded! Click Save Identity to publish.", { id: toastId });
                          } catch (err: any) {
                            toast.error(err.message || "Hero upload failed", { id: toastId });
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Theme Colors with Live WCAG Contrast Preview */}
                <div className="bg-white dark:bg-gray-950 p-6 sm:p-10 rounded-[40px] border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
                  <div className="border-b border-gray-100 dark:border-gray-800 pb-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">Accessible Theme Colors</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Button text color automatically switches between light and dark to keep every button readable.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block">Primary Color</label>
                      <div className="flex items-center gap-4">
                        <input
                          type="color"
                          aria-label="Primary brand color"
                          value={previewPrimary}
                          onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                          className="w-16 h-16 rounded-2xl cursor-pointer border border-gray-200 dark:border-gray-700 bg-transparent"
                        />
                        <div>
                          <div className="font-black text-gray-900 dark:text-white uppercase tracking-tight text-base">{previewPrimary.toUpperCase()}</div>
                          <div
                            className="mt-1 inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold shadow-sm"
                            style={{ backgroundColor: previewPrimary, color: primaryText }}
                          >
                            Button Preview
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block">Accent Color</label>
                      <div className="flex items-center gap-4">
                        <input
                          type="color"
                          aria-label="Accent highlight color"
                          value={previewAccent}
                          onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                          className="w-16 h-16 rounded-2xl cursor-pointer border border-gray-200 dark:border-gray-700 bg-transparent"
                        />
                        <div>
                          <div className="font-black text-gray-900 dark:text-white uppercase tracking-tight text-base">{previewAccent.toUpperCase()}</div>
                          <div
                            className="mt-1 inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold shadow-sm"
                            style={{ backgroundColor: previewAccent, color: accentText }}
                          >
                            Badge Preview
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Text Section */}
              <div className="space-y-8">
                <div className="bg-white dark:bg-gray-950 p-6 sm:p-10 rounded-[40px] border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col h-full">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 mb-6 border-b border-gray-100 dark:border-gray-800 pb-4">Footer Content</h3>
                  <div className="space-y-6 flex-1">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2">Brand Tagline</label>
                      <textarea
                        value={settings.footer_tagline || ''}
                        onChange={(e) => setSettings({ ...settings, footer_tagline: e.target.value })}
                        className="w-full p-5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl outline-none focus:ring-2 focus:ring-primary/30 font-medium text-gray-800 dark:text-gray-200 h-36 resize-none"
                        placeholder="Define your mission statement..."
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2">Copyright Text</label>
                      <textarea
                        value={settings.footer_copyright || ''}
                        onChange={(e) => setSettings({ ...settings, footer_copyright: e.target.value })}
                        className="w-full p-5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl outline-none focus:ring-2 focus:ring-primary/30 font-medium text-gray-800 dark:text-gray-200 h-28 resize-none"
                        placeholder="Lima Essential Variety Store. All rights reserved."
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'landing': {
        return (
          <AdminLandingEditor
            settings={settings}
            onChange={(key, value) => setSettings((prev: Record<string, string>) => ({ ...prev, [key]: value }))}
            onSaveBulk={handleSaveBulkSettings}
            saving={savingLanding}
          />
        );
      }

      case 'categories': {
        return (
          <div className="max-w-6xl space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
             <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Categorization Matrix</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Store taxonomy and organizational vectors</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-10">
               {/* Add Category Section */}
               <div className="lg:col-span-1">
                  <div className="bg-white dark:bg-gray-950 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm lg:sticky lg:top-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Initialize New Division</h3>
                     <form className="space-y-6" onSubmit={async (e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        const rawName = String(formData.get('name') || '').trim();
                        if (!rawName) {
                           toast.error('Please enter a category name.');
                           return;
                        }
                        const data = {
                           name: rawName,
                           slug: rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                           icon: String(formData.get('icon') || '').trim(),
                           sort_order: parseInt(String(formData.get('sort_order') || '0'), 10) || 0
                        };
                        try {
                           await createCategory(data);
                           toast.success("Category created!");
                           loadData();
                           (e.target as HTMLFormElement).reset();
                        } catch (err: any) {
                           toast.error(err.message || "Failed to create category");
                        }
                     }}>
                        <div>
                           <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Category Name</label>
                           <input name="name" required type="text" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10" placeholder="e.g. Smart Living" />
                        </div>
                        <div>
                           <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Icon Name (Optional)</label>
                           <input name="icon" type="text" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white placeholder:text-gray-500 outline-none focus:ring-4 focus:ring-primary/10" placeholder="Lucide icon name..." />
                        </div>
                        <div>
                           <label className="text-[11px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 block mb-2 ml-1">Sort Order</label>
                           <input name="sort_order" type="number" className="w-full px-5 py-3.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl font-bold text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/10" defaultValue="0" />
                        </div>
                        <button type="submit" className="w-full py-4 bg-primary text-primary-foreground font-black uppercase text-[10px] tracking-widest rounded-2xl hover:bg-primary/90 transition-all shadow-xl active:scale-95">Add Category</button>
                     </form>
                  </div>
               </div>

               {/* Manage Categories Section */}
               <div className="lg:col-span-2">
                  <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[56px] border border-gray-200 dark:border-gray-800 shadow-sm p-5 sm:p-8 lg:p-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 mb-8 border-b border-gray-100 dark:border-gray-800 pb-4">Active Categories ({categories.length})</h3>
                     <div className="space-y-4">
                        {categories.map((cat) => (
                           <div key={cat.id} className="group flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6 bg-gray-50 dark:bg-gray-900/70 rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-primary/20 transition-all">
                              <div className="flex items-center gap-4 sm:gap-6">
                                 <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-white dark:bg-black rounded-2xl flex items-center justify-center text-gray-700 dark:text-gray-200 shadow-inner group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-500">
                                    <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
                                 </div>
                                 <div>
                                    <div className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-1">{cat.name}</div>
                                    <div className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-[0.15em]">{cat.slug} • Order {cat.sort_order ?? 0}</div>
                                 </div>
                              </div>
                              <div className="flex gap-2">
                                 <button
                                    type="button"
                                    aria-label={`Delete category ${cat.name}`}
                                    onClick={() => setPendingDelete({ kind: 'category', id: cat.id, name: cat.name })}
                                    className="w-10 h-10 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-600 hover:text-white rounded-xl flex items-center justify-center transition-all"
                                 >
                                    <Trash2 className="w-4 h-4" />
                                 </button>
                              </div>
                           </div>
                        ))}
                        {categories.length === 0 && (
                           <div className="py-20 text-center text-gray-500 dark:text-gray-400 font-black uppercase tracking-[0.2em] text-xs">No categories yet</div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
          </div>
        );
      }
      
      case 'customers': {
        return (
          <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
             <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Customer Database</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">User profile registry and loyalty metrics</p>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[48px] shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full min-w-[640px] text-left">
                   <thead className="bg-gray-50 dark:bg-gray-900/70 border-b border-gray-200 dark:border-gray-800">
                     <tr>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Identity</th>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Contact</th>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Loyalty Points</th>
                       <th className="p-4 sm:p-6 lg:p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-600 dark:text-gray-300">Joined</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                     {customers.map((cust) => (
                       <tr key={cust.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors group">
                         <td className="p-4 sm:p-6 lg:p-8">
                            <div className="flex items-center gap-4">
                               <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-black text-lg shadow-lg shadow-primary/20">
                                  {(cust.full_name?.charAt(0) || cust.email?.charAt(0) || '?').toUpperCase()}
                               </div>
                               <div>
                                  <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{cust.full_name || 'Customer'}</div>
                                  <div className="text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">{String(cust.id || '').slice(0, 12)}</div>
                               </div>
                            </div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8">
                           <div className="text-sm font-bold text-gray-800 dark:text-gray-200">{cust.email || '—'}</div>
                           <div className="text-[11px] font-medium text-gray-600 dark:text-gray-300">{cust.phone || 'No phone linked'}</div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8">
                            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-full">
                               <Star className="w-3 h-3 text-amber-600 dark:text-amber-400 fill-amber-500" />
                               <span className="text-[10px] font-black text-amber-800 dark:text-amber-200 uppercase tracking-widest">{cust.loyalty_points || 0} Points</span>
                            </div>
                         </td>
                         <td className="p-4 sm:p-6 lg:p-8">
                            <div className="text-[10px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest">
                               {safeFormatDate(cust.created_at, 'PPP')}
                            </div>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
                 {customers.length === 0 && (
                   <div className="py-16 px-6 text-center text-sm font-bold text-gray-600 dark:text-gray-300">
                     No customer profiles found yet.
                   </div>
                 )}
               </div>
            </div>
          </div>
        );
      }
      
      case 'reviews': {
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
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tighter">
                  Reviews &amp; Testimonials
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-300 font-medium mt-1">
                  Approve great reviews to publish on{' '}
                  <Link to="/testimonials" target="_blank" rel="noopener noreferrer" className="text-primary dark:text-blue-400 font-bold hover:underline">
                    /testimonials
                  </Link>{' '}
                  or feature them on the landing page. Hidden reviews never appear publicly.
                </p>
              </div>
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-xs font-extrabold uppercase tracking-wider text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 shrink-0"
              >
                <RefreshCcw className="w-4 h-4" aria-hidden="true" />
                Refresh
              </button>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reviews by status">
              {([
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Hidden / Rejected' },
              ] as const).map((tab) => {
                const active = reviewFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReviewFilter(tab.id)}
                    className={`px-4 py-2 rounded-full text-xs font-extrabold border transition-all ${
                      active
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:border-primary/50'
                    }`}
                  >
                    {tab.label} ({counts[tab.id]})
                  </button>
                );
              })}
            </div>

            {visibleReviews.length === 0 ? (
              <div className="bg-white dark:bg-gray-950 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
                <Star className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" aria-hidden="true" />
                <p className="text-base font-black text-gray-900 dark:text-white mb-1">
                  No {reviewFilter === 'all' ? '' : `${reviewFilter} `}reviews yet
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  When customers submit product or store reviews, they will appear here for moderation.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {visibleReviews.map((rev) => {
                  const status: ReviewStatus = rev.status || 'pending';
                  const isBusy = moderatingReviewId === rev.id;
                  const statusBadgeClass =
                    status === 'approved'
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700'
                      : status === 'rejected'
                      ? 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-700'
                      : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700';

                  return (
                    <div
                      key={rev.id}
                      className="bg-white dark:bg-gray-950 rounded-3xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 shadow-sm flex flex-col gap-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="text-base font-black text-gray-900 dark:text-white truncate">
                              {rev.customer_name || 'Customer'}
                            </h3>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border capitalize ${statusBadgeClass}`}>
                              {status}
                            </span>
                            {rev.show_on_home && status === 'approved' && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-700">
                                On Landing Page
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                            {rev.product?.name ? `Product: ${rev.product.name}` : 'General Store Testimonial'}
                            {' • '}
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
                                  : 'text-gray-300 dark:text-gray-600'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200 leading-relaxed bg-gray-50 dark:bg-gray-900 p-4 rounded-2xl border border-gray-200 dark:border-gray-800 break-words">
                        &ldquo;{rev.body}&rdquo;
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                        {!(status === 'approved' && rev.show_on_home) && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleModerateReview(
                                rev.id,
                                { status: 'approved', show_on_home: true },
                                'Approved & featured on the landing page!'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
                          >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve &amp; Feature
                          </button>
                        )}

                        {status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleModerateReview(
                                rev.id,
                                { status: 'approved', show_on_home: false },
                                'Approved and published to /testimonials.'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50"
                          >
                            <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve Only
                          </button>
                        )}

                        {status === 'approved' && rev.show_on_home && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleModerateReview(
                                rev.id,
                                { show_on_home: false },
                                'Removed from landing page (still visible on /testimonials).'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 text-xs font-bold hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
                          >
                            Unfeature Home
                          </button>
                        )}

                        {status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleModerateReview(
                                rev.id,
                                { status: 'rejected', show_on_home: false },
                                'Review hidden from public pages.'
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/60 disabled:opacity-50"
                          >
                            Hide
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Delete review by ${rev.customer_name || 'Customer'}`}
                          onClick={() =>
                            setPendingDelete({
                              kind: 'review',
                              id: rev.id,
                              name: `review by ${rev.customer_name || 'Customer'}`,
                            })
                          }
                          className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-bold disabled:opacity-50"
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

      default:
        return <div className="p-32 text-center font-black uppercase text-gray-200 dark:text-gray-800 flex flex-col items-center gap-6">
          <SettingsIcon className="w-20 h-20 animate-spin-slow opacity-10" />
          <span className="tracking-[0.5em] text-xs">Section Vector Offline</span>
        </div>;
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-950 flex font-sans selection:bg-primary selection:text-white">
      {/* Sidebar - Slate Glassmorphism */}
      <aside className="w-80 bg-gray-950 dark:bg-black border-r border-white/5 hidden lg:flex flex-col relative z-[100] shadow-2xl">
        <div className="p-10 border-b border-white/10 flex items-center gap-4">
          <img
            src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
            alt="Lima Essential logo"
            className="w-12 h-12 rounded-2xl object-cover bg-white shadow-lg"
          />
          <div>
             <span className="font-black text-white leading-none block uppercase text-sm tracking-[0.15em]">{settings.logo_text || 'Lima Essential'}</span>
             <span className="text-[10px] font-bold text-gray-300 tracking-[0.2em] uppercase mt-1 block">Admin Hub</span>
          </div>
        </div>
        
        <nav className="flex-1 p-8 space-y-2.5 overflow-y-auto custom-scrollbar" aria-label="Admin navigation">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isSelected = activeView === item.id;
            return (
              <button 
                key={item.id} 
                type="button"
                onClick={() => setActiveView(item.id)} 
                className={`w-full group flex items-center space-x-4 px-5 py-4 rounded-[20px] transition-all duration-300 relative overflow-hidden ${isSelected ? 'bg-white text-gray-900 shadow-[0_15px_30px_rgba(255,255,255,0.08)]' : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
              >
                {isSelected && <motion.div layoutId="activeNav" className="absolute inset-0 bg-white" transition={{ type: 'spring', stiffness: 300, damping: 30 }} />}
                <Icon className={`w-5 h-5 shrink-0 relative z-10 ${isSelected ? 'text-gray-900' : 'text-gray-300 group-hover:text-white'}`} />
                <span className={`text-[11px] font-black uppercase tracking-[0.18em] relative z-10 ${isSelected ? 'text-gray-900' : 'text-gray-200 group-hover:text-white'}`}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-8 border-t border-white/10 bg-black/40 backdrop-blur-md">
           <div className="p-5 bg-white/10 rounded-[24px] border border-white/10 mb-5">
              <div className="flex items-center gap-2.5 mb-2">
                 <div className={`w-2 h-2 rounded-full ${isUsingMockSupabase ? 'bg-amber-400' : 'bg-emerald-400'}`}></div>
                 <span className="text-[10px] font-black text-gray-200 uppercase tracking-widest">
                   {isUsingMockSupabase ? 'Demo Mode' : 'Database Connected'}
                 </span>
              </div>
              <p className="text-[11px] text-gray-300 font-medium leading-relaxed">
                {isUsingMockSupabase
                  ? 'Changes are temporary until Supabase keys are configured.'
                  : 'Admin actions are verified by your account permissions.'}
              </p>
           </div>
           <button type="button" onClick={signOut} className="w-full flex items-center justify-center space-x-3 px-6 py-4 text-rose-200 bg-rose-500/20 hover:bg-rose-600 hover:text-white rounded-[20px] transition-all font-black text-[11px] uppercase tracking-[0.2em]">
             <LogOut className="w-5 h-5" />
             <span>Sign Out</span>
           </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Top bar - Glossy Glassmorphism */}
         <header className="h-18 sm:h-24 bg-white/80 dark:bg-gray-950/80 backdrop-blur-2xl border-b border-gray-100 dark:border-white/5 flex items-center justify-between px-4 sm:px-8 lg:px-16 shrink-0 relative z-[90]">
           <div className="flex items-center gap-3 sm:gap-6">
               <button 
                  type="button"
                  aria-label="Open menu"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-3 sm:p-4 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl hover:bg-white dark:hover:bg-black transition-all active:scale-90"
               >
                  <Menu className="w-5 h-5 sm:w-6 sm:h-6 text-gray-900 dark:text-white" />
               </button>
               <div className="hidden lg:flex items-center gap-4">
                  <div className={`px-4 py-2 rounded-full flex items-center gap-2 border ${loadErrors.length > 0 ? 'bg-red-50 border-red-200 dark:bg-red-950/40 dark:border-red-800' : 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800'}`}>
                     <span className={`w-2 h-2 rounded-full ${loadErrors.length > 0 ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
                     <span className={`text-[10px] font-black uppercase tracking-widest ${loadErrors.length > 0 ? 'text-red-800 dark:text-red-200' : 'text-emerald-800 dark:text-emerald-200'}`}>
                       {loadErrors.length > 0 ? `${loadErrors.length} Sync Issue${loadErrors.length === 1 ? '' : 's'}` : 'Store Online'}
                     </span>
                  </div>
                  <div className="h-4 w-px bg-gray-200 dark:bg-gray-800"></div>
                  <div className="flex items-center gap-2 text-[10px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest">
                     <Eye className="w-3.5 h-3.5" />
                     {products.length} Active SKUs
                  </div>
                  <div className="h-4 w-px bg-gray-200 dark:bg-gray-800"></div>
                  <Link 
                    to="/" 
                    className="flex items-center gap-2 text-[10px] font-black text-primary dark:text-blue-300 hover:text-primary/80 uppercase tracking-[0.2em] transition-all bg-primary/10 px-4 py-2 rounded-full border border-primary/20"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Visit Store
                  </Link>
               </div>
           </div>
           
           <div className="flex items-center gap-3 sm:gap-8">
              <div className="hidden md:flex flex-col items-end">
                <p className="text-[9px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest leading-none mb-1">Local Time</p>
                <p className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tighter">WAT (Lagos) • {format(new Date(), 'HH:mm')}</p>
              </div>
              
              <div className="flex items-center gap-2 sm:gap-4">
                 <div className="relative">
                    <button
                      type="button"
                      aria-label="Notifications"
                      aria-expanded={notificationsOpen}
                      onClick={() => setNotificationsOpen((prev) => !prev)}
                      className="w-11 h-11 sm:w-14 sm:h-14 bg-gray-50 dark:bg-gray-900 hover:bg-white dark:hover:bg-black border border-gray-200 dark:border-gray-700 rounded-2xl flex items-center justify-center text-gray-700 dark:text-gray-200 hover:text-primary transition-all duration-300 relative"
                    >
                       <Bell className="w-5 h-5 sm:w-6 sm:h-6" />
                       {(pendingOrdersCount + unreadMessagesCount + pendingReviewsCount) > 0 && (
                         <span className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-rose-500 rounded-full border-2 border-white dark:border-gray-950"></span>
                       )}
                    </button>
                    {notificationsOpen && (
                      <>
                        <div className="fixed inset-0 z-[190]" onClick={() => setNotificationsOpen(false)} aria-hidden="true" />
                        <div className="absolute top-full right-0 mt-3 w-[min(20rem,calc(100vw-2rem))] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-3xl shadow-2xl p-5 z-[200]">
                           <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3 mb-4">
                             <h4 className="font-black text-xs uppercase tracking-widest text-gray-900 dark:text-white">Alerts</h4>
                             <button type="button" aria-label="Close alerts" onClick={() => setNotificationsOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                               <X className="w-4 h-4" />
                             </button>
                           </div>
                           <div className="space-y-3">
                              <button type="button" onClick={() => { setActiveView('orders'); setNotificationsOpen(false); }} className="w-full text-left flex items-center gap-3 p-1.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                                 <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/20 rounded-xl flex items-center justify-center shrink-0"><ShoppingBag className="w-5 h-5 text-amber-600" /></div>
                                 <div>
                                    <p className="text-xs font-black text-gray-900 dark:text-white">{pendingOrdersCount} Pending Orders</p>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 font-medium">Tap Orders to review & verify</p>
                                 </div>
                              </button>
                              <button type="button" onClick={() => { setActiveView('messages'); setNotificationsOpen(false); }} className="w-full text-left flex items-center gap-3 p-1.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                                 <div className="w-10 h-10 bg-rose-50 dark:bg-rose-900/20 rounded-xl flex items-center justify-center shrink-0"><MessageSquare className="w-5 h-5 text-rose-600" /></div>
                                 <div>
                                    <p className="text-xs font-black text-gray-900 dark:text-white">{unreadMessagesCount} Unread Messages</p>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 font-medium">Customer inquiries awaiting reply</p>
                                 </div>
                              </button>
                              <button type="button" onClick={() => { setActiveView('reviews'); setNotificationsOpen(false); }} className="w-full text-left flex items-center gap-3 p-1.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                                 <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex items-center justify-center shrink-0"><Star className="w-5 h-5 text-blue-600" /></div>
                                 <div>
                                    <p className="text-xs font-black text-gray-900 dark:text-white">{pendingReviewsCount} Pending Reviews</p>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 font-medium">Approve reviews for testimonials</p>
                                 </div>
                              </button>
                           </div>
                        </div>
                      </>
                    )}
                 </div>
                 
                 <div className="flex items-center gap-3 sm:gap-5 p-1.5 sm:p-2 sm:pr-6 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[22px] sm:rounded-[28px] hover:bg-white dark:hover:bg-black transition-all cursor-pointer group">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-900 dark:bg-primary text-white dark:text-primary-foreground rounded-[16px] sm:rounded-[20px] flex items-center justify-center font-black text-base sm:text-lg transition-transform group-hover:scale-105">
                       {user?.email?.charAt(0).toUpperCase()}
                    </div>
                    <div className="text-left hidden sm:block">
                       <div className="text-xs font-black text-gray-900 dark:text-white leading-none uppercase tracking-tighter mb-0.5">Root Admin</div>
                       <div className="text-[10px] font-bold text-gray-600 dark:text-gray-300 truncate max-w-[140px]">{user?.email}</div>
                    </div>
                 </div>
              </div>
           </div>
         </header>

        {/* Content Area - Premium Spacing */}
        <main className="flex-1 overflow-y-auto w-full bg-white/40 dark:bg-[#030712]/40 p-4 sm:p-8 lg:p-16 relative custom-scrollbar">
           {/* Visual Ambient Effects */}
           <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-primary/[0.03] to-transparent pointer-events-none"></div>
           
           <div className="max-w-7xl mx-auto pb-24 sm:pb-40 relative z-10 space-y-6">
              {isUsingMockSupabase && (
                <div
                  role="alert"
                  className="p-4 sm:p-5 rounded-2xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
                  <div className="text-xs sm:text-sm leading-relaxed">
                    <strong className="font-black block">Running in local demo mode — changes will not persist after refresh.</strong>
                    Add <code className="font-mono font-bold">VITE_SUPABASE_URL</code> and <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> in your hosting environment variables and redeploy so product deletions, branding, and orders save to your live Supabase database.
                  </div>
                </div>
              )}
              {loadErrors.length > 0 && !isUsingMockSupabase && (
                <div
                  role="alert"
                  className="p-4 sm:p-5 rounded-2xl border-2 border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 text-xs sm:text-sm leading-relaxed min-w-0">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-700 dark:text-red-300" />
                    <div className="min-w-0">
                      <strong className="font-black block">Some Supabase tables failed to load</strong>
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
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold shrink-0"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              )}
              {renderContent()}
           </div>
        </main>
      </div>

      {/* Mobile Drawer - Premium Elevation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-[200] flex">
              <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 className="absolute inset-0 bg-gray-950/80 backdrop-blur-xl"
                 onClick={() => setMobileMenuOpen(false)}
              />
              
              <motion.aside 
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="relative w-[min(320px,85vw)] bg-gray-950 h-full flex flex-col shadow-[25px_0_50px_rgba(0,0,0,0.5)] border-r border-white/5"
              >
                 <div className="p-8 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <img
                         src={safeImageSrc(settings.logo_url, '/lima-logo.jpg')}
                         alt="Lima Essential logo"
                         className="w-11 h-11 rounded-xl object-cover bg-white shadow-lg"
                       />
                       <div>
                          <span className="font-black text-white leading-none block uppercase text-xs tracking-wider">{settings.logo_text || 'Lima Essential'}</span>
                          <span className="text-[10px] font-bold text-gray-300 tracking-[0.2em] uppercase mt-1 block">Admin Panel</span>
                       </div>
                    </div>
                    <button type="button" aria-label="Close admin menu" onClick={() => setMobileMenuOpen(false)} className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-xl flex items-center justify-center">
                       <X className="w-5 h-5 text-white" />
                    </button>
                 </div>
                 
                 <nav className="flex-1 p-6 space-y-2 overflow-y-auto" aria-label="Mobile admin navigation">
                    {menuItems.map(item => {
                       const Icon = item.icon;
                       const isSelected = activeView === item.id;
                       return (
                          <button 
                             key={item.id}
                             type="button"
                             onClick={() => { setActiveView(item.id); setMobileMenuOpen(false); }} 
                             className={`w-full flex items-center space-x-4 px-5 py-4 rounded-[20px] transition-all font-black text-[11px] uppercase tracking-[0.18em] ${isSelected ? 'bg-white text-gray-900 shadow-2xl' : 'text-gray-200 hover:text-white hover:bg-white/10'}`}
                          >
                             <Icon className={`w-5 h-5 shrink-0 ${isSelected ? 'text-gray-900' : 'text-gray-300'}`} />
                             <span className="text-left">{item.label}</span>
                          </button>
                       );
                    })}
                 </nav>
                 
                 <div className="p-6 border-t border-white/10 space-y-3">
                    <Link
                       to="/"
                       onClick={() => setMobileMenuOpen(false)}
                       className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white rounded-[20px] transition-all font-black text-[11px] uppercase tracking-[0.2em]"
                    >
                       <Zap className="w-4 h-4" />
                       <span>Visit Store</span>
                    </Link>
                    <div className="bg-white/10 p-4 rounded-[20px] border border-white/10">
                       <div className="text-[10px] font-black text-blue-300 uppercase tracking-[0.2em] mb-1">Signed in as</div>
                       <div className="text-xs font-bold text-gray-100 truncate">{user?.email}</div>
                    </div>
                    <button type="button" onClick={signOut} className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-rose-600 hover:bg-rose-700 text-white rounded-[20px] transition-all font-black text-[11px] uppercase tracking-[0.2em] shadow-xl active:scale-95">
                       <LogOut className="w-5 h-5" />
                       <span>Sign Out</span>
                    </button>
                 </div>
              </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Private Receipt Preview Modal */}
      <AnimatePresence>
        {receiptPreviewUrl && (
          <div
            className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Payment receipt preview"
            onClick={() => { setReceiptPreviewUrl(null); setReceiptPreviewOrderId(null); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-gray-900 rounded-3xl max-w-lg w-full overflow-hidden border border-gray-200 dark:border-gray-700 shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
                <div>
                  <h3 className="font-black text-gray-900 dark:text-white text-sm uppercase tracking-wider">Payment Receipt</h3>
                  {receiptPreviewOrderId && (
                    <p className="text-xs text-gray-500 dark:text-gray-400">Order #{receiptPreviewOrderId.slice(0, 8).toUpperCase()}</p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close receipt preview"
                  onClick={() => { setReceiptPreviewUrl(null); setReceiptPreviewOrderId(null); }}
                  className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-950 flex items-center justify-center max-h-[70vh] overflow-auto">
                <img
                  src={safeImageSrc(receiptPreviewUrl)}
                  alt="Customer uploaded transfer receipt"
                  className="max-w-full max-h-[65vh] object-contain rounded-xl border border-gray-200 dark:border-gray-800"
                />
              </div>
              <div className="px-6 py-4 flex items-center justify-between gap-3 border-t border-gray-100 dark:border-gray-800">
                <a
                  href={safeImageSrc(receiptPreviewUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-primary dark:text-blue-400 hover:underline"
                >
                  Open full image
                </a>
                <button
                  type="button"
                  onClick={() => { setReceiptPreviewUrl(null); setReceiptPreviewOrderId(null); }}
                  className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider hover:bg-primary/90"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-app Delete Confirmation Modal (replaces native confirm() which iframes can block) */}
      <AnimatePresence>
        {pendingDelete && (
          <div
            className="fixed inset-0 z-[270] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm deletion"
            onClick={() => !deletingItem && setPendingDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-3xl p-6 border border-gray-200 dark:border-gray-700 shadow-2xl space-y-4"
            >
              <h3 className="text-lg font-black text-gray-900 dark:text-white">
                Confirm Delete
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Permanently delete <strong>{pendingDelete.name}</strong>? This cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={deletingItem}
                  onClick={() => setPendingDelete(null)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingItem}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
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

// force rebuild
// Rebuild trigger: ChevronDown, RefreshCcw, Quote added.
// Rebuild trigger: Error message exposed