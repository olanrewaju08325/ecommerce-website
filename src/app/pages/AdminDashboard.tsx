import { useState, useEffect } from 'react';
import { LayoutDashboard, Package, Plus, Settings as SettingsIcon, LogOut, Trash2, ShoppingBag, Edit, Mail, MessageSquare, Percent, TrendingUp, TrendingDown, DollarSign, Users, Eye, Image as ImageIcon, Zap, CheckCircle, AlertTriangle, Menu, X, Bell, Star, ChevronDown, RefreshCcw, Quote } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchProducts, createProduct, deleteProduct, fetchAllOrders, updateOrderStatus, updateProduct, fetchSiteSettings, updateSiteSettings, fetchDiscountCodes, toggleDiscountCode, createDiscountCode, fetchNewsletterSubscribers, fetchContactMessages, markContactMessageRead, fetchRevenueData, uploadProductImage, uploadSiteAsset, createCategory, deleteCategory } from '../../lib/api';
import { Product } from '../data/products';
import { toast } from 'sonner';
import { formatNaira } from '../../lib/utils';
import { useSiteSettingsContext } from '../context/SiteSettingsContext';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar } from 'recharts';
import { format } from 'date-fns';
import { supabase } from '../../lib/supabase';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router';

type AdminView = 'dashboard' | 'add-product' | 'manage-products' | 'orders' | 'discounts' | 'newsletter' | 'messages' | 'settings' | 'branding' | 'categories' | 'customers';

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
  
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Bulk selection (Flow 11)
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  // Real-time Order Subscription (Flow 10)
  useEffect(() => {
    const channel = supabase
      .channel('admin-orders-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        const newOrder = payload.new as any;
        toast(`🛍️ New order received! #${newOrder.id?.slice(0, 8)}`, {
          description: `₦${newOrder.total_amount?.toLocaleString()} — Status: ${newOrder.status}`,
          duration: 8000,
        });
        setOrders(prev => [newOrder, ...prev]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Load data
  const loadData = async () => {
    try {
      setLoading(true);
      const [prodData, ordData, discData, subData, msgData, settsData, revData, catResult, profilesResult] = await Promise.all([
        fetchProducts().catch(() => ({ data: [], count: 0 })),
        fetchAllOrders().catch(() => []),
        fetchDiscountCodes().catch(() => []),
        fetchNewsletterSubscribers().catch(() => []),
        fetchContactMessages().catch(() => []),
        fetchSiteSettings().catch(() => []),
        fetchRevenueData().catch(() => []),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('profiles').select('*').order('created_at', { ascending: false })
      ]);
      
      setProducts(prodData.data);
      setOrders(ordData || []);
      setDiscounts(discData || []);
      setSubscribers(subData || []);
      setMessages(msgData || []);
      setCategories(catResult?.data || []);
      setCustomers(profilesResult?.data || []);
      
      // Process Revenue for Charts
      const chartData = revData.map((r: any) => ({
        date: format(new Date(r.created_at), 'MMM dd'),
        amount: r.total_amount
      })).slice(-15);
      setRevenueData(chartData);

      const sMap: any = {};
      if (settsData) {
        settsData.forEach((r: any) => sMap[r.key] = r.value);
      }
      setSettings(sMap);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeView]);

  // Product logic
  const [newProduct, setNewProduct] = useState({ 
    name: '', 
    price: '', 
    sale_price: '',
    description: '', 
    category: 'Electronics', 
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
      const payload = {
        name: newProduct.name,
        description: newProduct.description,
        category: newProduct.category,
        image_url: newProduct.image_url,
        in_stock: newProduct.inStock,
        is_flash_sale: newProduct.is_flash_sale,
        flash_sale_ends_at: newProduct.flash_sale_ends_at || null,
        price: parseFloat(newProduct.price),
        sale_price: newProduct.sale_price ? parseFloat(newProduct.sale_price) : null,
        stock_quantity: parseInt(newProduct.stock_quantity),
        tags: newProduct.tags ? (typeof newProduct.tags === 'string' ? newProduct.tags.split(',').map((t: string) => t.trim()) : newProduct.tags) : []
      };

      if (editingId) {
        await updateProduct(editingId, payload);
        toast.success("Product updated");
        setEditingId(null);
      } else {
        await createProduct({ ...payload, rating: 5, review_count: 0 });
        toast.success("Product created");
      }
      setNewProduct({ name: '', price: '', sale_price: '', description: '', category: 'Electronics', image_url: '', inStock: true, stock_quantity: '50', is_flash_sale: false, flash_sale_ends_at: '', tags: '' });
      loadData();
      setActiveView('manage-products');
    } catch (err: any) {
      console.error(err);
      toast.error(`Failed to save product: ${err?.message || 'Unknown error. Check console.'}`);
    }
  };

  const handleEditProductClick = (p: Product) => {
    setEditingId(p.id);
    setNewProduct({ 
      name: p.name, 
      price: p.price.toString(), 
      sale_price: p.sale_price?.toString() || '',
      description: p.description || '', 
      category: p.category, 
      image_url: p.image_url || '', 
      inStock: p.inStock,
      stock_quantity: p.stock_quantity?.toString() || '0',
      is_flash_sale: p.is_flash_sale || false,
      flash_sale_ends_at: (p as any).flash_sale_ends_at ? (p as any).flash_sale_ends_at.slice(0, 16) : '',
      tags: p.tags?.join(', ') || ''
    });
    setActiveView('add-product');
  };

  // Status updates
  const handleOrderStatus = async (id: string, status: string) => {
    try {
      await updateOrderStatus(id, status);
      setOrders(orders.map(o => o.id === id ? { ...o, status } : o));
      toast.success("Order status updated");
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markContactMessageRead(id);
      setMessages(messages.map(m => m.id === id ? { ...m, is_read: true } : m));
    } catch {
      toast.error("Error updating message status");
    }
  };

  // Site Settings update
  const handleSettingsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const promises = Object.keys(settings).map(k => updateSiteSettings(k, settings[k]));
      await Promise.all(promises);
      toast.success("Settings updated");
      await refreshSettings();
    } catch {
      toast.error("Error updating settings");
    }
  };

  // Bulk Delete (Flow 11)
  const handleBulkDelete = async () => {
    if (selectedProductIds.length === 0) return;
    if (!confirm(`Delete ${selectedProductIds.length} selected products? This cannot be undone.`)) return;
    try {
      await Promise.all(selectedProductIds.map(id => deleteProduct(id)));
      setSelectedProductIds([]);
      toast.success(`${selectedProductIds.length} products deleted.`);
      loadData();
    } catch {
      toast.error('Failed to delete some products.');
    }
  };

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const menuItems = [
    { id: 'dashboard' as AdminView, label: 'Analytics', icon: LayoutDashboard },
    { id: 'orders' as AdminView, label: 'Orders', icon: ShoppingBag },
    { id: 'add-product' as AdminView, label: 'Product Lab', icon: Plus },
    { id: 'manage-products' as AdminView, label: 'Inventory', icon: Package },
    { id: 'discounts' as AdminView, label: 'Promotions', icon: Percent },
    { id: 'newsletter' as AdminView, label: 'Subscribers', icon: Mail },
    { id: 'messages' as AdminView, label: 'Support Hub', icon: MessageSquare },
    { id: 'branding' as AdminView, label: 'Branding', icon: ImageIcon },
    { id: 'categories' as AdminView, label: 'Categories', icon: Menu },
    { id: 'customers' as AdminView, label: 'Customers', icon: Users },
    { id: 'settings' as AdminView, label: 'Core Config', icon: SettingsIcon }
  ];

  const totalRevenue = orders.filter(o => o.status !== 'cancelled').reduce((acc, curr) => acc + curr.total_amount, 0);
  const aov = orders.length > 0 ? totalRevenue / orders.length : 0;
  const conversionRate = 3.8; // Target benchmark for Lima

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
                  <span className="text-[10px] font-black text-primary uppercase tracking-widest">System Online: v4.2.0</span>
                </div>
                <h1 className="text-5xl font-black text-gray-900 dark:text-white leading-none tracking-tighter">Command Center</h1>
                <p className="text-sm font-medium text-gray-400 dark:text-gray-500">Global performance overview and mission-critical metrics.</p>
              </div>
              
              <div className="flex items-center gap-4">
                 <div className="px-6 py-4 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[28px] shadow-sm flex items-center gap-4">
                    <div className="text-right">
                       <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Fiscal Target</p>
                       <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter">84% Achieved</p>
                    </div>
                    <div className="w-12 h-12 rounded-full border-4 border-primary/10 flex items-center justify-center">
                       <Star className="w-5 h-5 text-primary" />
                    </div>
                 </div>
              </div>
            </div>

            {/* Matrix Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Gross Revenue', value: formatNaira(totalRevenue), secondary: '+12.5%', icon: DollarSign, trend: 'up' },
                { label: 'Avg Order Value', value: formatNaira(aov), secondary: 'Stable', icon: Zap, trend: 'neutral' },
                { label: 'Conversion Rate', value: `${conversionRate}%`, secondary: 'Top Tier', icon: TrendingUp, trend: 'up' },
                { label: 'Active Pipeline', value: orders.filter(o => o.status === 'pending').length, secondary: 'Action Req', icon: ShoppingBag, trend: 'down' },
              ].map((stat, i) => {
                const Icon = stat.icon;
                return (
                  <div key={i} className="group bg-white dark:bg-gray-950 rounded-[40px] p-8 border border-gray-100 dark:border-gray-800 hover:border-primary/20 transition-all shadow-sm hover:shadow-2xl hover:shadow-primary/5">
                    <div className="flex items-center justify-between mb-6">
                       <div className="p-4 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white rounded-3xl group-hover:bg-primary group-hover:text-white transition-colors duration-500">
                          <Icon className="w-6 h-6" />
                       </div>
                       <div className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest ${stat.trend === 'up' ? 'bg-green-50 text-green-600' : stat.trend === 'down' ? 'bg-rose-50 text-rose-600' : 'bg-gray-100 text-gray-500'}`}>
                          {stat.secondary}
                       </div>
                    </div>
                    <div className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-500 dark:text-gray-400 mb-2">{stat.label}</div>
                    <div className="text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{stat.value}</div>
                  </div>
                );
              })}
            </div>

            {/* Visual Analytics */}
            <div className="grid lg:grid-cols-3 gap-8">
               <div className="lg:col-span-2 bg-white dark:bg-gray-950 p-10 rounded-[48px] border border-gray-100 dark:border-gray-800 shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between mb-10 relative z-10">
                     <div>
                        <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs mb-1">Financial Trajectory</h3>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Revenue Flow Over Last 15 Cycles</p>
                     </div>
                     <div className="flex gap-2">
                        <div className="w-3 h-3 bg-primary rounded-full"></div>
                        <div className="w-3 h-3 bg-gray-100 dark:bg-gray-800 rounded-full"></div>
                     </div>
                  </div>
                  <div className="h-[350px] w-full relative z-10">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueData}>
                        <defs>
                          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#000000" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#000000" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="6 6" vertical={false} stroke="#f0f0f0" />
                        <XAxis 
                          dataKey="date" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fontSize: 10, fontWeight: 'bold', fill: '#9ca3af'}} 
                          dy={10}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{fontSize: 10, fontWeight: 'bold', fill: '#9ca3af'}} 
                        />
                        <Tooltip 
                          contentStyle={{borderRadius: '24px', border: 'none', background: '#fff', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)', padding: '20px'}}
                          itemStyle={{fontWeight: '900', color: '#000', fontSize: '14px'}}
                          labelStyle={{fontWeight: 'bold', marginBottom: '8px', color: '#9ca3af', fontSize: '10px', textTransform: 'uppercase'}}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="amount" 
                          stroke="#000000" 
                          strokeWidth={4} 
                          fillOpacity={1} 
                          fill="url(#colorRev)" 
                          animationBegin={200}
                          animationDuration={2000}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/2 rounded-full translate-x-1/3 -translate-y-1/3 blur-3xl"></div>
               </div>

               <div className="space-y-8">
                  <div className="bg-gray-950 dark:bg-black p-10 rounded-[48px] shadow-2xl relative overflow-hidden flex flex-col justify-between group h-full">
                     <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full translate-x-1/2 -translate-y-1/2 blur-[100px] group-hover:bg-primary/30 transition-all duration-700"></div>
                     <div className="relative z-10">
                        <h3 className="text-[10px] uppercase font-black tracking-[0.3em] text-white/40 mb-8">Asset Liquidity</h3>
                        <div className="space-y-8">
                          <div>
                            <div className="flex justify-between text-xs font-black mb-3 uppercase tracking-widest text-white/80">
                               <span>Primary Stock</span>
                               <span className="text-primary">{Math.floor(products.length * 0.72)} Units</span>
                            </div>
                            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                               <motion.div 
                                 initial={{ width: 0 }}
                                 animate={{ width: '72%' }}
                                 transition={{ duration: 1.5, ease: 'easeOut' }}
                                 className="h-full bg-primary rounded-full" 
                               />
                            </div>
                          </div>
                          <div>
                             <div className="flex justify-between text-xs font-black mb-3 uppercase tracking-widest text-white/50">
                                <span>Risk Assessment</span>
                                <span className="text-rose-500">{products.filter(p => (p.stock_quantity || 0) < 5).length} Critical</span>
                             </div>
                             <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: '15%' }}
                                  transition={{ duration: 1.5, ease: 'easeOut', delay: 0.2 }}
                                  className="h-full bg-rose-500 rounded-full" 
                                />
                             </div>
                          </div>
                        </div>
                     </div>
                     <div className="relative z-10 pt-10">
                        <div className="flex items-center gap-4 p-5 bg-white/5 dark:bg-white/5 rounded-[28px] border border-white/5">
                           <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center">
                              <Bell className="w-5 h-5 text-amber-400" />
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-white uppercase tracking-widest">Stock Alert</p>
                              <p className="text-[9px] text-white/40 font-medium leading-relaxed italic">Automatic SKU replenishment recommended for 4 categories.</p>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>
            </div>

            {/* Recent Activity Grid */}
            <div className="grid lg:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-gray-950 p-10 rounded-[48px] border border-gray-100 dark:border-gray-800 shadow-sm transition-all hover:shadow-xl hover:shadow-primary/5">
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
                                 <p className="text-sm font-black text-gray-900 dark:text-white mb-0.5">#{ord.id.slice(0, 8).toUpperCase()}</p>
                                 <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{format(new Date(ord.created_at), 'HH:mm')} • Lagos, NG</p>
                              </div>
                           </div>
                           <div className="text-right">
                              <p className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{formatNaira(ord.total_amount)}</p>
                              <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${ord.status === 'pending' ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'}`}>{ord.status}</span>
                           </div>
                        </div>
                      ))}
                      {orders.length === 0 && <p className="text-center text-gray-400 italic text-xs py-10">Waiting for first transaction...</p>}
                   </div>
                </div>

                <div className="bg-white dark:bg-gray-950 p-10 rounded-[48px] border border-gray-100 dark:border-gray-800 shadow-sm transition-all hover:shadow-xl hover:shadow-primary/5">
                   <div className="flex items-center justify-between mb-10">
                      <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs">Customer Inquiries</h3>
                      <button onClick={() => setActiveView('messages')} className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Support Core →</button>
                   </div>
                   <div className="space-y-6">
                      {messages.filter(m => !m.is_read).slice(0, 5).map((msg) => (
                        <div key={msg.id} className="flex items-center justify-between p-5 bg-gray-50/50 dark:bg-gray-900/50 rounded-[28px] border border-gray-50 dark:border-gray-800">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center font-black text-lg">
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
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Order Pipeline</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Total throughput management</p>
              </div>
              <div className="flex gap-2">
                 <button className="px-5 py-2.5 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-500 shadow-sm">Export XML</button>
                 <button className="px-5 py-2.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl">Batch Print</button>
              </div>
            </div>
            
            <div className="bg-white dark:bg-gray-950 rounded-[48px] shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
                    <tr>
                      <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Transaction ID</th>
                      <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Financials</th>
                      <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Customer Logic</th>
                      <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Status Vector</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-900">
                    {orders.map(ord => (
                      <tr key={ord.id} className="hover:bg-gray-50/30 dark:hover:bg-gray-900/30 transition-colors group">
                        <td className="p-8">
                           <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black text-gray-400">#</div>
                              <div>
                                 <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">ORD-{ord.id.slice(0, 8).toUpperCase()}</div>
                                 <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{format(new Date(ord.created_at), 'MMM dd, HH:mm')}</div>
                              </div>
                           </div>
                        </td>
                        <td className="p-8">
                          <div className="text-lg font-black text-gray-900 dark:text-white tracking-tighter">{formatNaira(ord.total_amount)}</div>
                          <div className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Verified Digital Payment</div>
                        </td>
                        <td className="p-8">
                           <div className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-0.5">{ord.customer_name || 'Anonymous Lover'}</div>
                           <div className="text-[10px] font-medium text-gray-400">{ord.email || 'N/A'}</div>
                        </td>
                        <td className="p-8">
                           <div className="relative inline-block w-full max-w-[160px]">
                            <select 
                              className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[18px] text-[10px] font-black uppercase tracking-widest p-3 pr-8 appearance-none focus:ring-4 focus:ring-primary/5 outline-none text-gray-600 dark:text-gray-400"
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
                    ))}
                  </tbody>
                </table>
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
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">{editingId ? 'Modify SKU' : 'Product Studio'}</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Global inventory entry point</p>
              </div>
              {editingId && (
                <button onClick={() => { setEditingId(null); setNewProduct({ name: '', price: '', sale_price: '', description: '', category: 'Electronics', image_url: '', inStock: true, stock_quantity: '50', is_flash_sale: false, flash_sale_ends_at: '', tags: '' }); setActiveView('manage-products'); }} className="h-12 px-6 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-rose-500 hover:text-white">Abort Modification</button>
              )}
            </div>
            
            <form onSubmit={handleAddProduct} className="grid lg:grid-cols-3 gap-10">
               <div className="lg:col-span-2 space-y-8">
                  <div className="bg-white dark:bg-gray-950 rounded-[48px] p-10 border border-gray-100 dark:border-gray-800 shadow-sm space-y-10 relative overflow-hidden">
                     <div className="absolute top-0 right-0 w-32 h-32 bg-primary/2 rounded-full -translate-y-1/2 translate-x-1/2"></div>
                     <div className="space-y-6">
                        <div>
                           <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400 mb-3 ml-1">Universal Designation</label>
                           <input type="text" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 focus:bg-white dark:focus:bg-black focus:ring-4 focus:ring-primary/5 transition-all outline-none rounded-[24px] font-black text-gray-900 dark:text-white" placeholder="Product Name..." required />
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                           <div>
                              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Market Valuation (₦)</label>
                              <input type="number" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" required />
                           </div>
                           <div>
                              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Promotional Buffer (Opt)</label>
                              <input type="number" value={newProduct.sale_price} onChange={(e) => setNewProduct({ ...newProduct, sale_price: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" placeholder="Sale Price..." />
                           </div>
                        </div>
                        <div>
                           <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Contextual Description</label>
                           <textarea value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-bold text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5 resize-none" rows={6} placeholder="Describe the luxury experience..." required />
                        </div>
                        <div>
                           <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Index Tags (CSV)</label>
                           <input type="text" value={newProduct.tags} onChange={(e) => setNewProduct({ ...newProduct, tags: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" placeholder="Exclusive, Summer, Viral..." />
                        </div>
                     </div>
                  </div>
               </div>

               <div className="space-y-8">
                  <div className="bg-white dark:bg-gray-950 rounded-[48px] p-10 border border-gray-100 dark:border-gray-800 shadow-sm relative group overflow-hidden">
                     <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-6 text-center">Studio Visualization</label>
                     <div className="aspect-square bg-gray-50 dark:bg-gray-900 rounded-[32px] border border-dashed border-gray-200 dark:border-gray-800 flex flex-col items-center justify-center p-6 relative overflow-hidden transition-all group-hover:bg-gray-100/50 dark:group-hover:bg-gray-900/80">
                        {newProduct.image_url ? (
                          <>
                            <img src={newProduct.image_url} alt="" className="w-full h-full object-contain mb-2 drop-shadow-2xl" />
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                               <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-primary"><RefreshCcw className="w-6 h-6" /></div>
                               <label className="cursor-pointer text-[10px] font-black text-white uppercase tracking-widest">Update Asset</label>
                            </div>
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

                  <div className="bg-white dark:bg-gray-950 rounded-[48px] p-10 border border-gray-100 dark:border-gray-800 shadow-sm space-y-8">
                     <div>
                        <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Cluster Category</label>
                        <div className="relative">
                          <select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-black text-[12px] uppercase tracking-widest outline-none appearance-none text-gray-900 dark:text-white">
                            <option>Electronics</option><option>Wearables</option><option>Home & Kitchen</option>
                            <option>Sports</option><option>Accessories</option><option>Home & Office</option><option>Stationery</option>
                          </select>
                          <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>
                     </div>
                     <div>
                        <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 mb-3 ml-1">Unit Availability</label>
                        <input type="number" value={newProduct.stock_quantity} onChange={(e) => setNewProduct({ ...newProduct, stock_quantity: e.target.value })} className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] font-black text-gray-900 dark:text-white outline-none" required />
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

                  <button type="submit" className="w-full py-6 bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-primary dark:hover:bg-primary dark:hover:text-white font-black rounded-[32px] transition-all shadow-2xl hover:shadow-primary/30 uppercase tracking-[0.2em] text-sm active:scale-95">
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
                <button onClick={() => setActiveView('add-product')} className="h-14 px-8 bg-primary text-white rounded-3xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center gap-3 active:scale-95"><Plus className="w-5 h-5" /> New Asset</button>
              </div>
            </div>
            
            <div className="bg-white dark:bg-gray-950 rounded-[48px] shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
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
                              <img src={product.image_url} alt="" className="w-20 h-20 rounded-[28px] object-cover bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 transition-all group-hover:scale-105" />
                              {product.is_flash_sale && <div className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 rounded-full flex items-center justify-center border-2 border-white dark:border-gray-950"><Zap className="w-3 h-3 text-white fill-current" /></div>}
                           </div>
                           <div className="space-y-1">
                              <span className="font-black text-gray-900 dark:text-white block tracking-tighter text-lg leading-none">{product.name}</span>
                              <div className="flex items-center gap-3">
                                 <span className="text-[9px] font-black text-primary underline underline-offset-4 uppercase tracking-[0.2em]">{product.category}</span>
                                 <span className="w-1 h-1 bg-gray-300 dark:bg-gray-700 rounded-full"></span>
                                 <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{product.tags?.slice(0, 2).join(' • ')}</span>
                              </div>
                           </div>
                        </div>
                      </td>
                      <td className="p-8">
                         <div className="text-xl font-black text-gray-900 dark:text-white tracking-tighter mb-1">{formatNaira(product.price)}</div>
                         {product.sale_price && <div className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Active Flash: {formatNaira(product.sale_price)}</div>}
                      </td>
                      <td className="p-8">
                        <div className={`inline-flex items-center gap-3 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border ${product.stock_quantity > 0 ? 'bg-green-500/5 border-green-500/10 text-green-600' : 'bg-rose-500/5 border-rose-500/10 text-rose-600'}`}>
                           <div className={`w-2 h-2 rounded-full ${product.stock_quantity > 0 ? 'bg-green-600 shadow-[0_0_8px_rgba(22,163,74,0.4)] animate-pulse' : 'bg-rose-600'}`}></div>
                           {product.stock_quantity > 0 ? `${product.stock_quantity} Reserved` : 'Sold Out'}
                        </div>
                      </td>
                      <td className="p-8 text-right">
                        <div className="flex items-center justify-end gap-3 opacity-0 group-hover:opacity-100 transform translate-x-4 group-hover:translate-x-0 transition-all duration-500">
                            <button onClick={() => handleEditProductClick(product)} className="w-12 h-12 flex items-center justify-center text-gray-400 hover:text-primary hover:bg-primary/5 rounded-2xl transition-all border border-transparent hover:border-primary/10"><Edit className="w-5 h-5" /></button>
                            <button onClick={() => { if(confirm('Permanently purge this SKU asset?')) { deleteProduct(product.id).then(() => { toast.success('SKU Purged'); loadData() }) } }} className="w-12 h-12 flex items-center justify-center text-gray-400 hover:text-rose-500 hover:bg-rose-500/5 rounded-2xl transition-all border border-transparent hover:border-rose-500/10"><Trash2 className="w-5 h-5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                <div key={m.id} className={`bg-white dark:bg-gray-950 rounded-[48px] shadow-sm border p-10 transition-all duration-500 relative overflow-hidden group ${m.is_read ? 'border-gray-100 dark:border-gray-900 opacity-60 grayscale' : 'border-primary ring-8 ring-primary/5 shadow-2xl shadow-primary/10'}`}>
                  {!m.is_read && <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2"></div>}
                  <div className="flex justify-between items-start mb-10 relative z-10">
                    <div className="flex items-center gap-6">
                       <div className="w-20 h-20 bg-gray-50 dark:bg-gray-900 rounded-[28px] border border-gray-100 dark:border-gray-800 flex items-center justify-center text-gray-300 font-black text-4xl group-hover:scale-105 transition-transform">
                          {m.name.charAt(0)}
                       </div>
                       <div>
                         <h3 className="font-black text-xl text-gray-900 dark:text-white tracking-tight leading-none mb-2">{m.name}</h3>
                         <div className="text-sm font-black text-primary underline underline-offset-4 flex items-center gap-2">
                             <Mail className="w-4 h-4" />
                             {m.email}
                         </div>
                       </div>
                    </div>
                    {!m.is_read && (
                       <button onClick={() => handleMarkRead(m.id)} className="px-8 py-4 bg-gray-900 dark:bg-primary text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-primary dark:hover:bg-white dark:hover:text-gray-900 transition-all shadow-2xl active:scale-95">
                          Terminate Inquiry
                       </button>
                    )}
                  </div>
                  <div className="bg-gray-50/50 dark:bg-gray-900/50 p-10 rounded-[32px] border border-gray-50 dark:border-gray-800 text-lg font-medium text-gray-700 dark:text-gray-300 leading-relaxed italic relative z-10">
                     <Quote className="w-10 h-10 text-gray-100 dark:text-gray-800 absolute -top-4 -left-4 -z-10" />
                     "{m.message}"
                  </div>
                   <div className="mt-10 flex justify-between items-center text-[10px] font-black text-gray-400 dark:text-gray-600 uppercase tracking-[0.2em] border-t border-gray-50 dark:border-gray-900 pt-8">
                      <span>Access Node: {m.id.slice(0, 12)}</span>
                      <span className="flex items-center gap-2">
                         <div className="w-1.5 h-1.5 bg-gray-200 dark:bg-gray-800 rounded-full"></div>
                         Received {format(new Date(m.created_at), 'PPP')}
                      </span>
                   </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="p-32 text-center bg-white dark:bg-gray-950 rounded-[60px] border-4 border-dashed border-gray-50 dark:border-gray-900">
                   <div className="w-20 h-20 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-8"><CheckCircle className="w-10 h-10 text-gray-200" /></div>
                   <p className="text-xs font-black uppercase tracking-[0.4em] text-gray-300 dark:text-gray-700 italic">Static Channel: 0 Pending Inquiries</p>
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
            
            <div className="bg-white dark:bg-gray-950 p-12 rounded-[60px] shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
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
                        className="w-full border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 focus:bg-white dark:focus:bg-black focus:ring-8 focus:ring-primary/5 transition-all rounded-[24px] px-8 py-5 text-sm font-black text-gray-900 dark:text-white outline-none placeholder:text-gray-300 dark:placeholder:text-gray-700 shadow-inner" 
                        value={settings[key]} 
                        onChange={(e) => setSettings({...settings, [key]: e.target.value})} 
                      />
                    </div>
                  ))}
                </div>
                <div className="pt-8 space-y-6">
                  <button type="submit" className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 py-7 rounded-[32px] font-black uppercase tracking-[0.4em] text-xs hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all shadow-2xl active:scale-[0.98] relative group overflow-hidden">
                     <span className="relative z-10">Deploy Global State Update</span>
                     <div className="absolute inset-0 bg-primary/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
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

      case 'discounts': {
        return (
          <div className="max-w-6xl space-y-12 animate-in fade-in slide-in-from-right-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
               <div>
                  <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Promotion Engine</h1>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Lifecycle control for discount vectors</p>
               </div>
            </div>
            
            <div className="grid lg:grid-cols-3 gap-10">
               {/* Add Discount Form */}
               <div className="lg:col-span-1">
                  <div className="bg-white dark:bg-gray-950 p-10 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm sticky top-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Initialize Discount</h3>
                     <form className="space-y-6" onSubmit={async (e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        const data = {
                           code: (formData.get('code') as string).toUpperCase(),
                           type: formData.get('type') as string,
                           value: parseFloat(formData.get('value') as string),
                           active: true,
                           min_order: parseFloat(formData.get('min_purchase') as string || '0')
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
                           <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 block mb-3 ml-1">Promo Code</label>
                           <input name="code" required type="text" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5 uppercase" placeholder="LIMA50" />
                        </div>
                        <div>
                           <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3 ml-1">Logic Type</label>
                           <select name="type" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-[10px] uppercase tracking-widest outline-none">
                              <option value="percentage">Percentage Off</option>
                              <option value="fixed">Fixed Amount</option>
                           </select>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                           <div>
                              <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3 ml-1">Value</label>
                              <input name="value" required type="number" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none" placeholder="15" />
                           </div>
                           <div>
                              <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3 ml-1">Min. Amount</label>
                              <input name="min_purchase" type="number" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none" placeholder="2000" />
                           </div>
                        </div>
                        <button type="submit" className="w-full py-5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black uppercase text-[10px] tracking-widest rounded-3xl hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all shadow-xl active:scale-95">Deploy Promo</button>
                     </form>
                  </div>
               </div>

               {/* Manage Discounts Section */}
               <div className="lg:col-span-2">
                  <div className="bg-white dark:bg-gray-950 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm p-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-10 border-b border-gray-50 dark:border-gray-900 pb-4">Active Vectors</h3>
                     <div className="space-y-4">
                        {discounts.map((disc) => (
                           <div key={disc.id} className="group flex items-center justify-between p-6 bg-gray-50/50 dark:bg-gray-900/50 rounded-3xl border border-gray-100 dark:border-gray-800 hover:border-primary/20 transition-all">
                              <div className="flex items-center gap-6">
                                 <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg ${disc.active ? 'bg-primary' : 'bg-gray-400 grayscale'}`}>
                                    <Percent className="w-6 h-6" />
                                 </div>
                                 <div>
                                    <div className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-1">{disc.code}</div>
                                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                       {disc.type === 'percentage' ? `${disc.value}% Discount` : `${formatNaira(disc.value)} Off`} • {disc.uses_count || 0} Activations
                                    </div>
                                 </div>
                              </div>
                              <div className="flex items-center gap-4">
                                 <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={disc.active} onChange={async (e) => {
                                       try {
                                          await toggleDiscountCode(disc.id, e.target.checked);
                                          loadData();
                                       } catch {
                                          toast.error("State update failed");
                                       }
                                    }} />
                                    <div className="w-11 h-6 bg-gray-200 dark:bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                                 </label>
                                 <button onClick={async () => {
                                    if (confirm('Purge promo vector?')) {
                                       const { deleteDiscountCode } = await import('../../lib/api');
                                       await deleteDiscountCode(disc.id);
                                       loadData();
                                    }
                                 }} className="w-10 h-10 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl flex items-center justify-center transition-all opacity-0 group-hover:opacity-100">
                                    <Trash2 className="w-4 h-4" />
                                 </button>
                              </div>
                           </div>
                        ))}
                        {discounts.length === 0 && (
                           <div className="py-20 text-center text-gray-300 font-black uppercase tracking-[0.4em] italic opacity-50">Empty Promotion Archive</div>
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
                  <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Broadcast Cluster</h1>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Newsletter subscriber database</p>
               </div>
               <button className="px-8 py-4 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-[28px] text-[10px] font-black uppercase tracking-widest shadow-xl active:scale-95">Export Registry</button>
            </div>

            <div className="bg-white dark:bg-gray-950 rounded-[48px] shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full text-left">
                   <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
                     <tr>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Node Identifier</th>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Communication Link</th>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Timestamp</th>
                       <th className="p-8 text-right font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Control</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-50 dark:divide-gray-900">
                     {subscribers.map((sub, idx) => (
                       <tr key={sub.id} className="hover:bg-gray-50/30 dark:hover:bg-gray-900/30 transition-colors group">
                         <td className="p-8">
                            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black text-gray-400">#{idx+1}</div>
                         </td>
                         <td className="p-8">
                           <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{sub.email}</div>
                           <div className="text-[10px] font-bold text-green-500 uppercase tracking-widest flex items-center gap-2">
                              <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                              Verified Connection
                           </div>
                         </td>
                         <td className="p-8">
                            <div className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                               {sub.subscribed_at ? format(new Date(sub.subscribed_at), 'MMM dd, yyyy') : 'Legacy Node'}
                            </div>
                         </td>
                         <td className="p-8 text-right">
                            <button className="w-10 h-10 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl flex items-center justify-center transition-all opacity-0 group-hover:opacity-100">
                               <Trash2 className="w-4 h-4" />
                            </button>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
                 {subscribers.length === 0 && (
                   <div className="p-32 text-center">
                      <div className="w-20 h-20 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-8 font-black text-3xl text-gray-200">?</div>
                      <p className="text-xs font-black uppercase tracking-[0.4em] text-gray-300 italic">No Subscriber Data Found</p>
                   </div>
                 )}
               </div>
            </div>
          </div>
        );
      }

      case 'branding': {
        return (
          <div className="max-w-6xl space-y-12 animate-in fade-in zoom-in-95 duration-700">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter uppercase">Visual Identity</h1>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Brand assets and theme vectors</p>
              </div>
              <button 
                onClick={handleSettingsUpdate}
                className="px-10 py-5 bg-primary text-white rounded-[32px] font-black uppercase text-[10px] tracking-[0.3em] shadow-xl hover:shadow-primary/30 transition-all active:scale-95"
              >
                Save Identity
              </button>
            </div>

            <div className="grid lg:grid-cols-2 gap-10">
              {/* Assets Section */}
              <div className="space-y-8">
                <div className="bg-white dark:bg-gray-950 p-10 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Brand Assets</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-4 ml-1">Store Logo</label>
                      <div className="aspect-[3/1] bg-gray-50 dark:bg-gray-900 rounded-3xl border border-dashed border-gray-200 dark:border-gray-800 relative group flex items-center justify-center p-4">
                        {settings.logo_url ? (
                          <img src={settings.logo_url} alt="Logo Preview" className="max-h-full max-w-full object-contain drop-shadow-sm" />
                        ) : (
                          <ImageIcon className="w-10 h-10 text-gray-200" />
                        )}
                        <input 
                          type="file" 
                          className="absolute inset-0 opacity-0 cursor-pointer" 
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            toast.loading("Uploading Logo...");
                            try {
                              const { uploadSiteAsset } = await import('../../lib/api');
                              const url = await uploadSiteAsset(file, `logo-${Date.now()}.png`);
                              setSettings({ ...settings, logo_url: url });
                              toast.success("Logo asset updated!");
                            } catch (err: any) {
                              toast.error(err.message || "Logo upload failed");
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-4 ml-1">Hero Backdrop</label>
                      <div className="aspect-video bg-gray-50 dark:bg-gray-900 rounded-3xl border border-dashed border-gray-200 dark:border-gray-800 relative group flex items-center justify-center">
                        {settings.hero_image_url ? (
                          <img src={settings.hero_image_url} alt="Hero Preview" className="w-full h-full object-cover rounded-3xl opacity-50" />
                        ) : (
                          <ImageIcon className="w-10 h-10 text-gray-200" />
                        )}
                        <input 
                          type="file" 
                          className="absolute inset-0 opacity-0 cursor-pointer" 
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            toast.loading("Uploading Hero Backdrop...");
                            try {
                              const { uploadSiteAsset } = await import('../../lib/api');
                              const url = await uploadSiteAsset(file, `hero-${Date.now()}.jpg`);
                              setSettings({ ...settings, hero_image_url: url });
                              toast.success("Hero asset updated!");
                            } catch (err: any) {
                              toast.error(err.message || "Hero upload failed");
                            }
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-950 p-10 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Theme Configuration</h3>
                  <div className="grid grid-cols-2 gap-10">
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-4">Primary Identity</label>
                      <div className="flex items-center gap-4">
                        <input 
                          type="color" 
                          value={settings.primary_color || '#1e3a8a'} 
                          onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                          className="w-20 h-20 rounded-3xl cursor-pointer border-none bg-transparent"
                        />
                        <div className="font-black text-gray-900 dark:text-white uppercase tracking-tighter text-lg">{settings.primary_color || '#1E3A8A'}</div>
                      </div>
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-4">Accent Highlight</label>
                      <div className="flex items-center gap-4">
                        <input 
                          type="color" 
                          value={settings.accent_color || '#fb923c'} 
                          onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                          className="w-20 h-20 rounded-3xl cursor-pointer border-none bg-transparent"
                        />
                        <div className="font-black text-gray-900 dark:text-white uppercase tracking-tighter text-lg">{settings.accent_color || '#FB923C'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Text Section */}
              <div className="space-y-8">
                <div className="bg-white dark:bg-gray-950 p-10 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col h-full">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Footer Architecture</h3>
                  <div className="space-y-8 flex-1">
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3">Brand Tagline</label>
                      <textarea 
                        value={settings.footer_tagline || ''} 
                        onChange={(e) => setSettings({ ...settings, footer_tagline: e.target.value })}
                        className="w-full p-6 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl outline-none focus:ring-4 focus:ring-primary/5 font-medium text-gray-700 dark:text-gray-300 h-40 resize-none"
                        placeholder="Define your mission statement..."
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3">Legal Ownership Text</label>
                      <textarea 
                        value={settings.footer_copyright || ''} 
                        onChange={(e) => setSettings({ ...settings, footer_copyright: e.target.value })}
                        className="w-full p-6 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl outline-none focus:ring-4 focus:ring-primary/5 font-medium text-gray-700 dark:text-gray-300 h-32 resize-none"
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
                  <div className="bg-white dark:bg-gray-950 p-10 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm sticky top-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-8 border-b border-gray-50 dark:border-gray-900 pb-4">Initialize New Division</h3>
                     <form className="space-y-6" onSubmit={async (e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        const data = {
                           name: formData.get('name') as string,
                           slug: (formData.get('name') as string).toLowerCase().replace(/ /g, '-'),
                           icon: formData.get('icon') as string,
                           sort_order: parseInt(formData.get('sort_order') as string || '0')
                        };
                        try {
                           const { createCategory } = await import('../../lib/api');
                           await createCategory(data);
                           toast.success("Category division online!");
                           loadData();
                           (e.target as HTMLFormElement).reset();
                        } catch (err: any) {
                           toast.error(err.message || "Failed to create category");
                        }
                     }}>
                        <div>
                           <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 block mb-3 ml-1">Division Name</label>
                           <input name="name" required type="text" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" placeholder="e.g. Smart Living" />
                        </div>
                        <div>
                           <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3 ml-1">Icon Designation</label>
                           <input name="icon" type="text" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" placeholder="Lucide icon name..." />
                        </div>
                        <div>
                           <label className="text-[9px] font-black uppercase tracking-widest text-gray-400 block mb-3 ml-1">Sort Priority</label>
                           <input name="sort_order" type="number" className="w-full px-6 py-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl font-black text-gray-900 dark:text-white outline-none focus:ring-4 focus:ring-primary/5" defaultValue="0" />
                        </div>
                        <button type="submit" className="w-full py-5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black uppercase text-[10px] tracking-widest rounded-3xl hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all shadow-xl active:scale-95">Deploy Division</button>
                     </form>
                  </div>
               </div>

               {/* Manage Categories Section */}
               <div className="lg:col-span-2">
                  <div className="bg-white dark:bg-gray-950 rounded-[56px] border border-gray-100 dark:border-gray-800 shadow-sm p-10">
                     <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-10 border-b border-gray-50 dark:border-gray-900 pb-4">Active Divisions</h3>
                     <div className="space-y-4">
                        {categories.map((cat) => (
                           <div key={cat.id} className="group flex items-center justify-between p-6 bg-gray-50/50 dark:bg-gray-900/50 rounded-3xl border border-gray-100 dark:border-gray-800 hover:border-primary/20 transition-all">
                              <div className="flex items-center gap-6">
                                 <div className="w-14 h-14 bg-white dark:bg-black rounded-2xl flex items-center justify-center text-gray-400 shadow-inner group-hover:bg-primary group-hover:text-white transition-all duration-500">
                                    <Menu className="w-6 h-6" />
                                 </div>
                                 <div>
                                    <div className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-1">{cat.name}</div>
                                    <div className="text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-[0.2em]">{cat.slug} • Priority {cat.sort_order}</div>
                                 </div>
                              </div>
                              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                 <button 
                                    onClick={async () => {
                                       if (confirm(`Purge the "${cat.name}" division from active registers?`)) {
                                          try {
                                             const { deleteCategory } = await import('../../lib/api');
                                             await deleteCategory(cat.id);
                                             toast.success("Division purged");
                                             loadData();
                                          } catch (err: any) {
                                             toast.error(err.message || "Purge failed");
                                          }
                                       }
                                    }}
                                    className="w-10 h-10 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl flex items-center justify-center transition-all"
                                 >
                                    <Trash2 className="w-4 h-4" />
                                 </button>
                              </div>
                           </div>
                        ))}
                        {categories.length === 0 && (
                           <div className="py-20 text-center text-gray-300 font-black uppercase tracking-[0.4em] italic opacity-50">Empty Classification Archive</div>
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

            <div className="bg-white dark:bg-gray-950 rounded-[48px] shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full text-left">
                   <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-800">
                     <tr>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Identity</th>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Contact Vector</th>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Loyalty Status</th>
                       <th className="p-8 font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Joined Axis</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-50 dark:divide-gray-900">
                     {customers.map((cust) => (
                       <tr key={cust.id} className="hover:bg-gray-50/30 dark:hover:bg-gray-900/30 transition-colors group">
                         <td className="p-8">
                            <div className="flex items-center gap-4">
                               <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center font-black text-xl shadow-lg shadow-primary/20">
                                  {cust.full_name?.charAt(0) || cust.email?.charAt(0).toUpperCase()}
                               </div>
                               <div>
                                  <div className="text-sm font-black text-gray-900 dark:text-white mb-0.5">{cust.full_name || 'Anonymous User'}</div>
                                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{cust.id.slice(0, 12)}</div>
                               </div>
                            </div>
                         </td>
                         <td className="p-8">
                           <div className="text-sm font-bold text-gray-700 dark:text-gray-300">{cust.email}</div>
                           <div className="text-[10px] font-medium text-gray-400">{cust.phone || 'No phone linked'}</div>
                         </td>
                         <td className="p-8">
                            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full">
                               <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                               <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">{cust.loyalty_points || 0} Points</span>
                            </div>
                         </td>
                         <td className="p-8">
                            <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                               {cust.created_at ? format(new Date(cust.created_at), 'PPP') : 'N/A'}
                            </div>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>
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
        <div className="p-10 border-b border-white/5 flex items-center gap-5">
          <div className="w-14 h-14 flex items-center justify-center bg-primary text-white rounded-[22px] font-black text-3xl shadow-[0_0_25px_rgba(var(--primary-rgb),0.3)] transform -rotate-3">L</div>
          <div>
             <span className="font-black text-white leading-none block uppercase text-sm tracking-[0.2em]">Lima One</span>
             <span className="text-[9px] font-black text-gray-500 tracking-[0.3em] uppercase mt-1">Management Hub</span>
          </div>
        </div>
        
        <nav className="flex-1 p-8 space-y-3 overflow-y-auto custom-scrollbar">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isSelected = activeView === item.id;
            return (
              <button 
                key={item.id} 
                onClick={() => setActiveView(item.id)} 
                className={`w-full group flex items-center space-x-5 px-6 py-5 rounded-[24px] transition-all duration-500 relative overflow-hidden ${isSelected ? 'bg-white text-gray-900 shadow-[0_15px_30px_rgba(255,255,255,0.05)]' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
              >
                {isSelected && <motion.div layoutId="activeNav" className="absolute inset-0 bg-white" transition={{ type: 'spring', stiffness: 300, damping: 30 }} />}
                <Icon className={`w-5 h-5 shrink-0 relative z-10 transition-transform duration-500 ${isSelected ? 'text-gray-900 scale-110' : 'text-gray-600 group-hover:scale-110'}`} />
                <span className={`text-[11px] font-black uppercase tracking-[0.2em] relative z-10 ${isSelected ? 'text-gray-900' : 'text-gray-500 group-hover:text-white'}`}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-8 border-t border-white/5 bg-black/40 backdrop-blur-md">
           <div className="p-6 bg-white/5 rounded-[32px] border border-white/5 mb-6 group cursor-help transition-all hover:bg-white/10">
              <div className="flex items-center gap-3 mb-3">
                 <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.6)]"></div>
                 <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">Mainframe Static</span>
              </div>
              <p className="text-[10px] text-white/20 font-bold leading-relaxed group-hover:text-white/40 transition-colors uppercase tracking-widest">Security level: Maximum. All administrative actions are cryptographically logged.</p>
           </div>
           <button onClick={signOut} className="w-full flex items-center justify-center space-x-4 px-6 py-5 text-rose-500 bg-rose-500/5 hover:bg-rose-500 hover:text-white rounded-[24px] transition-all duration-500 font-black text-[10px] uppercase tracking-[0.3em] group shadow-inner">
             <LogOut className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
             <span>Terminate Hub</span>
           </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Top bar - Glossy Glassmorphism */}
         <header className="h-24 bg-white/80 dark:bg-gray-950/80 backdrop-blur-2xl border-b border-gray-100 dark:border-white/5 flex items-center justify-between px-8 lg:px-16 shrink-0 relative z-[90]">
           <div className="flex items-center gap-6">
               <button 
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-4 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl hover:bg-white dark:hover:bg-black transition-all active:scale-90"
               >
                  <Menu className="w-6 h-6 text-gray-900 dark:text-white" />
               </button>
               <div className="hidden lg:flex items-center gap-4">
                  <div className="px-4 py-2 bg-green-500/5 border border-green-500/10 rounded-full flex items-center gap-2">
                     <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                     <span className="text-[9px] font-black text-green-600 uppercase tracking-widest">Global Clusters Optimal</span>
                  </div>
                  <div className="h-4 w-px bg-gray-100 dark:bg-gray-800"></div>
                  <div className="flex items-center gap-2 text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                     <Eye className="w-3.5 h-3.5" />
                     {products.length} Active SKUs
                  </div>
                  <div className="h-4 w-px bg-gray-100 dark:bg-gray-800"></div>
                  <Link 
                    to="/" 
                    className="flex items-center gap-2 text-[10px] font-black text-primary hover:text-primary/80 uppercase tracking-[0.2em] transition-all bg-primary/5 px-4 py-2 rounded-full border border-primary/10"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Visit Store
                  </Link>
               </div>
           </div>
           
           <div className="flex items-center gap-8">
              <div className="hidden md:flex flex-col items-end">
                <p className="text-[8px] font-black text-gray-400 dark:text-gray-600 uppercase tracking-widest leading-none mb-1">Standard Time Offset</p>
                <p className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tighter">WAT (Lagos) • {format(new Date(), 'HH:mm')}</p>
              </div>
              
              <div className="flex items-center gap-4">
                 <div className="relative group">
                    <button className="w-14 h-14 bg-gray-50 dark:bg-gray-900 hover:bg-white dark:hover:bg-black border border-gray-100 dark:border-gray-800 rounded-2xl flex items-center justify-center text-gray-400 hover:text-primary transition-all duration-300">
                       <Bell className="w-6 h-6" />
                       <span className="absolute top-3 right-3 w-3 h-3 bg-rose-500 rounded-full border-4 border-white dark:border-gray-950"></span>
                    </button>
                    <div className="absolute top-full right-0 mt-4 w-80 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[32px] shadow-2xl p-6 opacity-0 translate-y-4 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 transition-all z-[200]">
                       <h4 className="font-black text-xs uppercase tracking-widest border-b border-gray-50 dark:border-gray-800 pb-4 mb-4">Critical Vectors</h4>
                       <div className="space-y-4">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/20 rounded-xl flex items-center justify-center"><Zap className="w-5 h-5 text-amber-500" /></div>
                             <div>
                                <p className="text-[10px] font-black text-gray-900 dark:text-white uppercase">Flash Sale Trigger</p>
                                <p className="text-[9px] text-gray-400 uppercase tracking-widest font-bold">Expires in 2 units of time</p>
                             </div>
                          </div>
                       </div>
                    </div>
                 </div>
                 
                 <div className="flex items-center gap-5 p-2 pr-6 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[28px] hover:bg-white dark:hover:bg-black transition-all cursor-pointer group">
                    <div className="w-12 h-12 bg-gray-900 dark:bg-primary text-white rounded-[20px] flex items-center justify-center font-black text-lg transition-transform group-hover:scale-105">
                       {user?.email?.charAt(0).toUpperCase()}
                    </div>
                    <div className="text-left hidden sm:block">
                       <div className="text-xs font-black text-gray-900 dark:text-white leading-none uppercase tracking-tighter mb-0.5">Root Admin</div>
                       <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest truncate max-w-[120px]">{user?.email}</div>
                    </div>
                 </div>
              </div>
           </div>
         </header>

        {/* Content Area - Premium Spacing */}
        <main className="flex-1 overflow-y-auto w-full bg-white/40 dark:bg-[#030712]/40 p-8 lg:p-20 relative custom-scrollbar">
           {/* Visual Ambient Effects */}
           <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-primary/[0.03] to-transparent pointer-events-none"></div>
           
           <div className="max-w-7xl mx-auto pb-40 relative z-10">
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
                className="relative w-[340px] bg-gray-950 h-full flex flex-col shadow-[25px_0_50px_rgba(0,0,0,0.5)] border-r border-white/5"
              >
                 <div className="p-10 border-b border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 flex items-center justify-center bg-primary text-white rounded-2xl font-black text-2xl shadow-xl">L</div>
                       <div>
                          <span className="font-black text-white leading-none block uppercase text-[10px] tracking-widest">Mainframe</span>
                          <span className="text-[8px] font-black text-primary tracking-[0.3em] uppercase">Lima Mobile Core</span>
                       </div>
                    </div>
                    <button onClick={() => setMobileMenuOpen(false)} className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center group">
                       <X className="w-5 h-5 text-gray-500 group-hover:text-white transition-colors" />
                    </button>
                 </div>
                 
                 <nav className="flex-1 p-8 space-y-3 overflow-y-auto">
                    {menuItems.map(item => {
                       const Icon = item.icon;
                       const isSelected = activeView === item.id;
                       return (
                          <button 
                             key={item.id} 
                             onClick={() => { setActiveView(item.id); setMobileMenuOpen(false); }} 
                             className={`w-full flex items-center space-x-5 px-6 py-5 rounded-[24px] transition-all font-black text-[10px] uppercase tracking-[0.2em] ${isSelected ? 'bg-white text-gray-900 shadow-2xl' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
                          >
                             <Icon className={`w-5 h-5 shrink-0 ${isSelected ? 'text-gray-900' : 'text-gray-600'}`} />
                             <span className="text-left">{item.label}</span>
                          </button>
                       );
                    })}
                 </nav>
                 
                 <div className="p-8 border-t border-white/5">
                    <div className="bg-white/5 p-6 rounded-[28px] border border-white/5 mb-6">
                       <div className="text-[9px] font-black text-primary uppercase tracking-[0.3em] mb-2">Auth Sequence</div>
                       <div className="text-[10px] font-black text-white/60 truncate uppercase tracking-widest">{user?.email}</div>
                    </div>
                    <button onClick={signOut} className="w-full flex items-center justify-center space-x-4 px-6 py-5 bg-rose-500 text-white rounded-[24px] transition-all font-black text-[10px] uppercase tracking-[0.3em] shadow-xl active:scale-95">
                       <LogOut className="w-5 h-5" />
                       <span>Terminate</span>
                    </button>
                 </div>
              </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.05); border-radius: 10px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); }
        .animate-spin-slow { animation: spin 8s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}} />
    </div>
  );
}

// force rebuild
// Rebuild trigger: ChevronDown, RefreshCcw, Quote added.
// Rebuild trigger: Error message exposed