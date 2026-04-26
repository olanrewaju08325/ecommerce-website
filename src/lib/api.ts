import { supabase } from './supabase';
import { Product } from '../app/data/products';

export interface FetchProductsOptions {
  category?: string | null;
  search?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
}

// Fetch products with full support for Sorting, Pagination, and Flash Sales
export async function fetchProducts(options: FetchProductsOptions = {}): Promise<{ data: Product[], count: number }> {
  const { category, search, sort, page = 1, limit = 12, isFlashSale } = options;
  
  let query = supabase.from('products').select('*', { count: 'exact' });
  
  if (category && category !== 'All' && category !== null) query = query.eq('category', category);
  if (search) query = query.ilike('name', `%${search}%`);
  if (isFlashSale) query = query.eq('is_flash_sale', true);
  if (options.minPrice !== undefined && options.minPrice !== null) query = query.gte('price', options.minPrice);
  if (options.maxPrice !== undefined && options.maxPrice !== null) query = query.lte('price', options.maxPrice);
  
  // Sorting logic
  if (sort) {
    switch (sort) {
      case 'Price: Low to High': query = query.order('price', { ascending: true }); break;
      case 'Price: High to Low': query = query.order('price', { ascending: false }); break;
      case 'Customer Rating': query = query.order('rating', { ascending: false }); break;
      default: query = query.order('created_at', { ascending: false });
    }
  } else {
    query = query.order('created_at', { ascending: false });
  }

  // Pagination
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;
  
  return { 
    data: data as Product[], 
    count: count || 0 
  };
}

export async function fetchProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select('*, product_images(*)').eq('id', id).single();
  if (error) throw error;
  return data as Product;
}

export async function fetchAllCategories(): Promise<any[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data;
}

export async function createCategory(categoryData: any) {
  const { data, error } = await supabase.from('categories').insert([categoryData]).select().single();
  if (error) throw error;
  return data;
}

export async function updateCategory(id: string, categoryData: any) {
  const { data, error } = await supabase.from('categories').update(categoryData).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCategory(id: string) {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

// Legacy fetch for simple dropdowns/filters
export async function fetchCategories(): Promise<{ name: string }[]> {
  const { data, error } = await supabase.from('products').select('category');
  if (error) throw error;
  const distinctCategories = Array.from(new Set(data.map((item) => item.category)));
  return distinctCategories.map((name) => ({ name }));
}

// Admin & Manager Operations
export async function createProduct(productData: any) {
  const { data, error } = await supabase.from('products').insert([productData]).select().single();
  if (error) throw error;
  return data as Product;
}

export async function updateProduct(id: string, productData: any) {
  const { data, error } = await supabase.from('products').update(productData).eq('id', id).select().single();
  if (error) throw error;
  return data as Product;
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

// Order Management with Stock & Loyalty Transaction
export async function createOrder(orderData: any, items: any[]) {
  // 1. Create the Order
  const { data: order, error: orderError } = await supabase.from('orders').insert([orderData]).select().single();
  if (orderError) throw orderError;

  // 2. Prepare Order Items
  const orderItems = items.map((item) => ({
    order_id: order.id,
    product_id: item.id,
    quantity: item.quantity,
    unit_price: item.price,
  }));

  // 3. Insert and handle Stock Decrement
  const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
  if (itemsError) throw itemsError;

  // 4. Update Stock Levels
  for (const item of items) {
    const { data: p } = await supabase.from('products').select('stock_quantity').eq('id', item.id).single();
    if (p) {
      await supabase.from('products').update({ 
        stock_quantity: Math.max(0, p.stock_quantity - item.quantity) 
      }).eq('id', item.id);
    }
  }

  // 5. Update Discount Usage
  if (orderData.discount_code) {
    const { data: dc } = await supabase.from('discount_codes').select('uses_count').eq('code', orderData.discount_code).single();
    if (dc) {
      await supabase.from('discount_codes').update({ uses_count: dc.uses_count + 1 }).eq('code', orderData.discount_code);
    }
  }

  // 6. Log Loyalty Transactions & Update Points
  const pointsEarned = Math.floor(orderData.total_amount / 100);
  const pointsRedeemed = orderData.points_redeemed || 0;
  
  if (pointsEarned > 0) {
    await supabase.from('loyalty_transactions').insert([{
      user_id: orderData.customer_id,
      order_id: order.id,
      type: 'earned',
      points: pointsEarned,
      description: `Earned from Order #${order.id.slice(0, 8)}`
    }]);
  }

  if (pointsRedeemed > 0) {
    await supabase.from('loyalty_transactions').insert([{
      user_id: orderData.customer_id,
      order_id: order.id,
      type: 'redeemed',
      points: -pointsRedeemed,
      description: `Redeemed on Order #${order.id.slice(0, 8)}`
    }]);
  }

  // Net update to profile
  const { data: profile } = await supabase.from('profiles').select('loyalty_points').eq('id', orderData.customer_id).single();
  if (profile) {
    await supabase.from('profiles').update({ 
      loyalty_points: (profile.loyalty_points || 0) + pointsEarned - pointsRedeemed 
    }).eq('id', orderData.customer_id);
  }

  return order;
}

export async function fetchLoyaltyTransactions(userId: string) {
  const { data, error } = await supabase
    .from('loyalty_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function uploadAvatar(file: File, userId: string) {
  const fileName = `${userId}/avatar.jpg`;
  const { data, error } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(data.path);
  
  // Update profile record
  await supabase.from('profiles').update({ avatar_url: urlData.publicUrl }).eq('id', userId);
  return urlData.publicUrl;
}

export async function fetchOrders(customerId: string) {
  const { data, error } = await supabase.from('orders').select('*, order_items(*, product:products(*))').eq('customer_id', customerId).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchOrderDetails(orderId: string) {
  const { data, error } = await supabase.from('orders').select('*, order_items(*, product:products(*))').eq('id', orderId).single();
  if (error) throw error;
  return data;
}

export async function fetchAllOrders() {
  const { data, error } = await supabase.from('orders').select('*, order_items(*, product:products(*))').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function updateOrderStatus(id: string, status: string) {
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

// Tracking
export async function trackOrder(orderId: string) {
  const { data, error } = await supabase.from('orders').select('status, created_at').eq('id', orderId).single();
  if (error) return null;
  return data;
}

// Discount validation & Admin
export async function validateDiscountCode(code: string) {
  const { data, error } = await supabase.from('discount_codes').select('*').eq('code', code.toUpperCase()).eq('active', true).single();
  if (error) return null;
  return data;
}

export async function fetchDiscountCodes() {
  const { data, error } = await supabase.from('discount_codes').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createDiscountCode(discountData: any) {
  const { data, error } = await supabase.from('discount_codes').insert([discountData]).select().single();
  if (error) throw error;
  return data;
}

export async function toggleDiscountCode(id: string, active: boolean) {
  const { error } = await supabase.from('discount_codes').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function deleteDiscountCode(id: string) {
  const { error } = await supabase.from('discount_codes').delete().eq('id', id);
  if (error) throw error;
}

// User Profile
export async function fetchUserProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchCustomers() {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function updateUserProfileDetails(userId: string, updates: any) {
  const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
  if (error) throw error;
}

// Reviews
export async function submitReview(reviewData: any) {
  const { error } = await supabase.from('reviews').insert([reviewData]);
  if (error) throw error;
}

export async function fetchReviews(productId: string) {
  const { data, error } = await supabase.from('reviews').select('*').eq('product_id', productId).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Marketing & Contact
export async function subscribeNewsletter(email: string) {
  const { error } = await supabase.from('newsletter_subscribers').insert([{ email }]);
  if (error && error.code !== '23505') throw error;
}

export async function fetchNewsletterSubscribers() {
  const { data, error } = await supabase.from('newsletter_subscribers').select('*').order('subscribed_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function submitContactMessage(contactData: any) {
  const { error } = await supabase.from('contact_messages').insert([contactData]);
  if (error) throw error;
}

export async function fetchContactMessages() {
  const { data, error } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function markContactMessageRead(id: string) {
  const { error } = await supabase.from('contact_messages').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

// Site Settings
export async function fetchSiteSettings() {
  const { data, error } = await supabase.from('site_settings').select('*');
  if (error) throw error;
  return data;
}

export async function updateSiteSettings(key: string, value: string) {
  const { error } = await supabase.from('site_settings').upsert({ key, value }, { onConflict: 'key' });
  if (error) throw error;
}

// Analytics for Admin
export async function fetchRevenueData() {
  const { data, error } = await supabase.from('orders').select('total_amount, created_at').neq('status', 'cancelled');
  if (error) throw error;
  return data;
}

// Images
export async function uploadProductImage(file: File, path: string) {
  const { data, error } = await supabase.storage.from('product-images').upload(path, file);
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(data.path);
  return urlData.publicUrl;
}

export async function uploadSiteAsset(file: File, path: string) {
  const { data, error } = await supabase.storage.from('site-assets').upload(path, file, { upsert: true });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('site-assets').getPublicUrl(data.path);
  return urlData.publicUrl;
}

// Legacy passthrough for auth context
export async function updateUserProfile(updates: any) {
  const { data, error } = await supabase.auth.updateUser({ data: updates });
  if (error) throw error;
  return data;
}

// Notifications API
export async function fetchNotifications(userId: string) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

// Admin Audit API
export async function fetchAdminLogs() {
  const { data, error } = await supabase
    .from('admin_activity_log')
    .select('*, admin:profiles(full_name)')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data;
}

export async function logAdminAction(action: string, entity?: string, entityId?: string, details?: any) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  
  await supabase.from('admin_activity_log').insert([{
    admin_id: user.id,
    action,
    entity,
    entity_id: entityId,
    details
  }]);
}

// Batch Fetching
export async function fetchProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from('products').select('*, product_images(*)').in('id', ids);
  if (error) throw error;
  return data as Product[];
}

// Account Management
export async function deleteUserAccount() {
  const { data, error } = await supabase.functions.invoke('delete-account');
  if (error) throw error;
  return data;
}

// Manual Order Creation (Admin)
export async function createManualOrder(orderData: any, items: any[]) {
  const { data: order, error: orderError } = await supabase.from('orders').insert([orderData]).select().single();
  if (orderError) throw orderError;

  const orderItems = items.map((item) => ({
    order_id: order.id,
    product_id: item.id,
    quantity: item.quantity,
    unit_price: item.price,
  }));

  const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
  if (itemsError) throw itemsError;

  return order;
}
