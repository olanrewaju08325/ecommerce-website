import { supabase } from './supabase';
import { Product } from '../app/data/products';
import { validateImageUpload, sanitizeStorageFileName, sanitizeWhatsAppNumber } from './security';
import { formatOrderCode } from './utils';

export interface FetchProductsOptions {
  category?: string | null;
  search?: string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
  isPreorder?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
}

// Fetch products with full support for Sorting, Pagination, and Flash Sales
export async function fetchProducts(options: FetchProductsOptions = {}): Promise<{ data: Product[], count: number }> {
  const { category, search, sort, page = 1, limit = 12, isFlashSale, isPreorder } = options;
  
  let query = supabase.from('products').select('*', { count: 'exact' });
  
  if (category && category !== 'All' && category !== null) query = query.eq('category', category);
  if (search) query = query.ilike('name', `%${search}%`);
  if (isFlashSale) query = query.eq('is_flash_sale', true);
  if (isPreorder !== undefined) query = query.eq('is_preorder', isPreorder);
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
  const { data, error } = await supabase.from('categories').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not delete category. Check that your admin email matches in Supabase.');
  }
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
  const { data, error } = await supabase.from('products').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Product was not deleted. Verify your admin email is authorized in Supabase RLS rules.');
  }
}

// Atomic Order Creation via Supabase RPC (server-side stock, pricing, shipping zone, discount & loyalty validation)
export async function createOrder(orderData: any, items: any[]) {
  const rpcItems = items.map((item) => ({
    id: item.id,
    quantity: Number(item.quantity),
  }));

  const { data, error } = await supabase.rpc('create_order_secure', {
    p_customer_id: orderData.customer_id,
    p_items: rpcItems,
    p_discount_code: orderData.discount_code || null,
    p_points_redeemed: Number(orderData.points_redeemed || 0),
    p_shipping_fee: Number(orderData.shipping_fee ?? 0),
    p_customer_name: orderData.customer_name || null,
    p_customer_phone: orderData.customer_phone || null,
    p_delivery_address: orderData.delivery_address || null,
    p_shipping_zone_id: orderData.shipping_zone_id || null,
    p_shipping_location: orderData.shipping_location || null,
    p_payment_method: orderData.payment_method || null,
    p_payment_reference: orderData.payment_reference || null,
    p_payment_receipt_url: orderData.payment_receipt_url || null,
  });

  if (error) throw formatRpcError(error, 'Order checkout');

  const result = (Array.isArray(data) ? data[0] : data) as {
    order_id: string;
    tracking_number?: string;
    total_amount: number;
    shipping_fee?: number;
    shipping_location?: string;
    earned_points: number;
  };

  let trackingNumber = result.tracking_number;
  if (!trackingNumber && result.order_id) {
    const { data: ordRow } = await supabase
      .from('orders')
      .select('tracking_number')
      .eq('id', result.order_id)
      .maybeSingle();
    if (ordRow?.tracking_number) trackingNumber = ordRow.tracking_number;
  }

  return {
    id: result.order_id,
    tracking_number: trackingNumber || formatOrderCode(result.order_id),
    total_amount: result.total_amount,
    shipping_fee: result.shipping_fee,
    shipping_location: result.shipping_location,
    earned_points: result.earned_points,
  };
}

export async function fetchLoyaltyTransactions(userId: string) {
  const { data, error } = await supabase
    .from('loyalty_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('earned_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function uploadAvatar(file: File, userId: string) {
  const check = validateImageUpload(file);
  if (!check.ok) throw new Error(check.error);
  const fileName = `${userId}/${sanitizeStorageFileName('avatar', check.ext)}`;
  const { data, error } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(data.path);

  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({ id: userId, avatar_url: urlData.publicUrl }, { onConflict: 'id' })
    .select('id, avatar_url')
    .single();
  if (profileError) throw profileError;

  return urlData.publicUrl;
}

export async function uploadPaymentReceipt(file: File, userId: string): Promise<string> {
  const check = validateImageUpload(file, { receiptOnly: true, maxBytes: 5 * 1024 * 1024 });
  if (!check.ok) throw new Error(check.error);
  const path = `${userId}/${sanitizeStorageFileName('receipt', check.ext)}`;
  const { data, error } = await supabase.storage
    .from('payment-receipts')
    .upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return data.path;
}

export async function getSignedReceiptUrl(path: string): Promise<string> {
  if (!path) throw new Error('No receipt attached.');
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const { data, error } = await supabase.storage
    .from('payment-receipts')
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw error || new Error('Could not load receipt image.');
  }
  return data.signedUrl;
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
  const { data, error } = await supabase.from('orders').update({ status }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Order status was not updated. Check that your admin email is authorized in Supabase RLS rules.');
  }
}

export async function updateOrderAdminNote(id: string, adminNote: string) {
  const { data, error } = await supabase
    .from('orders')
    .update({ admin_note: adminNote.trim() || null })
    .eq('id', id)
    .select('id, admin_note');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Order note could not be saved. Run Section 16 SQL and check admin permissions.');
  }
  return data[0];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHORT_REF_REGEX = /^[0-9a-f]{8,}$/i;
const LI_TRACKING_REGEX = /^LI[0-9]{4}$/i;

export function normalizeOrderRef(raw: string): string {
  const trimmed = (raw || '').trim();
  const compactUpper = trimmed.toUpperCase().replace(/[\s#-]+/g, '');
  if (LI_TRACKING_REGEX.test(compactUpper)) {
    return compactUpper;
  }
  return trimmed
    .replace(/^(ord[-\s]?|#|\s)+/i, '')
    .trim();
}

// Public non-PII tracking via SECURITY DEFINER RPC (supports LI#### tracking numbers, full UUID or 8+ hex chars)
export async function trackOrder(orderRef: string) {
  const cleaned = normalizeOrderRef(orderRef);
  if (
    !LI_TRACKING_REGEX.test(cleaned) &&
    !UUID_REGEX.test(cleaned) &&
    !SHORT_REF_REGEX.test(cleaned)
  ) {
    return null;
  }

  // Try enhanced RPC first (supports LI####, short codes, and full UUIDs)
  const { data: refData, error: refError } = await supabase.rpc('track_order_by_ref', {
    p_ref: cleaned,
  });

  if (!refError) {
    if (Array.isArray(refData)) return refData[0] ?? null;
    return refData ?? null;
  }

  // Graceful fallback to original UUID-only RPC
  if (UUID_REGEX.test(cleaned)) {
    const { data, error } = await supabase.rpc('track_order_public', {
      p_order_id: cleaned,
    });
    if (error) return null;
    if (Array.isArray(data)) return data[0] ?? null;
    return data ?? null;
  }

  return null;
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
  const { data, error } = await supabase.from('discount_codes').update({ active }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Discount code was not updated. Check that your admin email is authorized in Supabase RLS rules.');
  }
}

export async function deleteDiscountCode(id: string) {
  const { data, error } = await supabase.from('discount_codes').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not delete discount code. Check admin permissions.');
  }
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

export async function updateUserProfileDetails(
  userId: string,
  updates: {
    full_name?: string | null;
    phone?: string | null;
    address?: string | null;
    avatar_url?: string | null;
    email?: string | null;
  }
) {
  const payload: Record<string, string | null> = { id: userId };
  if ('full_name' in updates) payload.full_name = updates.full_name?.trim() || null;
  if ('phone' in updates) payload.phone = updates.phone?.trim() || null;
  if ('address' in updates) payload.address = updates.address?.trim() || null;
  if ('avatar_url' in updates) payload.avatar_url = updates.avatar_url?.trim() || null;
  if ('email' in updates) payload.email = updates.email?.trim() || null;

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// Reviews & Testimonials Moderation
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewRecord {
  id: string;
  product_id: string | null;
  customer_id: string | null;
  customer_name: string | null;
  rating: number;
  body: string;
  status: ReviewStatus;
  show_on_home: boolean;
  reviewed_at?: string | null;
  created_at: string;
  product?: { id: string; name: string } | null;
}

export async function submitReview(reviewData: {
  product_id: string | null;
  customer_id: string;
  customer_name: string;
  rating: number;
  body: string;
}) {
  // Always submit into pending moderation queue (DB trigger also enforces this)
  const payload = {
    product_id: reviewData.product_id ?? null,
    customer_id: reviewData.customer_id,
    customer_name: (reviewData.customer_name || 'Customer').trim().slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(Number(reviewData.rating) || 5))),
    body: reviewData.body.trim(),
    status: 'pending' as ReviewStatus,
    show_on_home: false,
  };
  const { data, error } = await supabase
    .from('reviews')
    .insert([payload])
    .select('id')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchReviews(productId: string): Promise<ReviewRecord[]> {
  // RLS returns approved reviews to all shoppers plus the signed-in author's own pending review
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as ReviewRecord[];
}

export async function fetchAllReviews(): Promise<ReviewRecord[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, product:products(id, name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as ReviewRecord[];
}

export async function fetchApprovedTestimonials(options: {
  featuredOnly?: boolean;
  limit?: number;
} = {}): Promise<ReviewRecord[]> {
  const buildQuery = (withProductJoin: boolean) => {
    let query = supabase
      .from('reviews')
      .select(withProductJoin ? '*, product:products(id, name)' : '*')
      .eq('status', 'approved')
      .order('reviewed_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (options.featuredOnly) {
      query = query.eq('show_on_home', true);
    }
    if (options.limit) {
      query = query.limit(options.limit);
    }
    return query;
  };

  let { data, error } = await buildQuery(true);
  if (error) {
    // Fallback without relational embed in case schema cache / FK relationship is pending reload
    const fallback = await buildQuery(false);
    if (fallback.error) throw fallback.error;
    data = fallback.data;
  }

  return ((data || []) as ReviewRecord[]).sort((a, b) => {
    const tA = new Date(a.reviewed_at || a.created_at || 0).getTime();
    const tB = new Date(b.reviewed_at || b.created_at || 0).getTime();
    return tB - tA;
  });
}

export async function moderateReview(
  id: string,
  updates: { status?: ReviewStatus; show_on_home?: boolean }
) {
  const nowIso = new Date().toISOString();
  const payload: Record<string, any> = {
    reviewed_at: nowIso,
  };
  if (updates.status !== undefined) {
    payload.status = updates.status;
    if (updates.status !== 'approved') {
      payload.show_on_home = false;
    }
  }
  if (updates.show_on_home !== undefined && payload.status !== 'pending' && payload.status !== 'rejected') {
    payload.show_on_home = Boolean(updates.show_on_home);
  }

  const { data, error } = await supabase
    .from('reviews')
    .update(payload)
    .eq('id', id)
    .select('id, status, show_on_home, reviewed_at')
    .single();
  if (error) throw error;
  if (!data) {
    throw new Error('Review could not be updated. Check admin permissions in Supabase.');
  }
  return data;
}

export async function deleteReview(id: string) {
  const { data, error } = await supabase
    .from('reviews')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Review was not deleted. Check admin permissions in Supabase.');
  }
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

export async function markContactMessageRead(id: string, isRead = true) {
  const { data, error } = await supabase.from('contact_messages').update({ is_read: isRead }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Message status was not updated. Check admin permissions in Supabase.');
  }
}

export async function updateContactMessageNote(id: string, note: string) {
  const { data, error } = await supabase
    .from('contact_messages')
    .update({ admin_reply_note: note.trim() || null, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, admin_reply_note');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not save note. Run Section 16 SQL and check admin permissions.');
  }
  return data[0];
}

export async function deleteContactMessage(id: string) {
  const { data, error } = await supabase.from('contact_messages').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not delete message. Check admin permissions in Supabase.');
  }
}

// Site Settings
export async function fetchSiteSettings() {
  const { data, error } = await supabase.from('site_settings').select('*');
  if (error) throw error;
  return data;
}

export async function updateSiteSettings(key: string, value: string) {
  const { data, error } = await supabase
    .from('site_settings')
    .upsert({ key, value: String(value ?? '') }, { onConflict: 'key' })
    .select('key')
    .single();
  if (error) throw error;
  if (!data) {
    throw new Error(`Setting "${key}" could not be saved. Check admin permissions in Supabase.`);
  }
}

export async function saveSiteSettingsBulk(entries: Array<[string, string]>) {
  const rows = entries
    .filter(([key]) => Boolean(key))
    .map(([key, value]) => ({ key, value: String(value ?? '') }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) throw error;
}

// Analytics for Admin
export async function fetchRevenueData() {
  const { data, error } = await supabase
    .from('orders')
    .select('total_amount, created_at')
    .neq('status', 'cancelled')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

// Images
export async function uploadProductImage(file: File, path?: string) {
  const check = validateImageUpload(file);
  if (!check.ok) throw new Error(check.error);
  const safePath = path && /^[a-zA-Z0-9._-]+$/.test(path) ? path : sanitizeStorageFileName('product', check.ext);
  const { data, error } = await supabase.storage
    .from('product-images')
    .upload(safePath, file, { contentType: file.type });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(data.path);
  return urlData.publicUrl;
}

export async function uploadSiteAsset(file: File, prefixOrPath: string) {
  const check = validateImageUpload(file);
  if (!check.ok) throw new Error(check.error);
  const stem = prefixOrPath.split('.')[0] || 'asset';
  const safePath = sanitizeStorageFileName(stem, check.ext);
  const { data, error } = await supabase.storage
    .from('site-assets')
    .upload(safePath, file, { upsert: true, contentType: file.type });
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

// ============================================================
// Shipping Zones (Berger default + editable other locations)
// ============================================================
export interface ShippingZone {
  id: string;
  name: string;
  fee: number;
  estimated_days?: string | null;
  is_default?: boolean;
  active: boolean;
  sort_order?: number;
}

export async function fetchShippingZones(activeOnly = false, options?: { throwOnError?: boolean }): Promise<ShippingZone[]> {
  let query = supabase.from('shipping_zones').select('*').order('sort_order', { ascending: true });
  if (activeOnly) query = query.eq('active', true);
  const { data, error } = await query;
  if (error) {
    if (options?.throwOnError) throw error;
    console.warn('Could not load shipping_zones table:', error.message);
    return [];
  }
  return (data || []) as ShippingZone[];
}

export async function createShippingZone(zone: Omit<ShippingZone, 'id'>) {
  const { data, error } = await supabase.from('shipping_zones').insert([zone]).select().single();
  if (error) throw error;
  return data as ShippingZone;
}

export async function updateShippingZone(id: string, updates: Partial<ShippingZone>) {
  const { data, error } = await supabase.from('shipping_zones').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as ShippingZone;
}

export async function deleteShippingZone(id: string) {
  const { data, error } = await supabase.from('shipping_zones').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not delete shipping location. Check admin permissions.');
  }
}

// ============================================================
// Manual Payment Methods (No Paystack)
// ============================================================
export interface PaymentMethod {
  id: string;
  name: string;
  type: 'bank_transfer' | 'cash_on_delivery' | 'mobile_money' | 'other';
  bank_name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  instructions?: string | null;
  active: boolean;
  is_default?: boolean;
  sort_order?: number;
}

export async function fetchPaymentMethods(activeOnly = false, options?: { throwOnError?: boolean }): Promise<PaymentMethod[]> {
  let query = supabase.from('payment_methods').select('*').order('sort_order', { ascending: true });
  if (activeOnly) query = query.eq('active', true);
  const { data, error } = await query;
  if (error) {
    if (options?.throwOnError) throw error;
    console.warn('Could not load payment_methods table:', error.message);
    return [];
  }
  return (data || []) as PaymentMethod[];
}

export async function createPaymentMethod(method: Omit<PaymentMethod, 'id'>) {
  const { data, error } = await supabase.from('payment_methods').insert([method]).select().single();
  if (error) throw error;
  return data as PaymentMethod;
}

export async function updatePaymentMethod(id: string, updates: Partial<PaymentMethod>) {
  const { data, error } = await supabase.from('payment_methods').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as PaymentMethod;
}

export async function deletePaymentMethod(id: string) {
  const { data, error } = await supabase.from('payment_methods').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Could not delete payment method. Check admin permissions.');
  }
}

export async function updateOrderPaymentStatus(id: string, paymentStatus: string) {
  const { data, error } = await supabase
    .from('orders')
    .update({ payment_status: paymentStatus })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Payment status was not updated. Check that your admin email is authorized in Supabase RLS rules.');
  }
}

// Pre-written WhatsApp order message helper (used after checkout and in Order History)
export function buildWhatsAppOrderUrl(
  whatsappNumber: string,
  order: {
    id: string;
    trackingNumber?: string | null;
    customerName?: string;
    customerPhone?: string;
    shippingLocation?: string;
    deliveryAddress?: string;
    paymentMethod?: string;
    paymentReference?: string;
    subtotal?: number;
    shippingFee?: number;
    discountAmount?: number;
    pointsValue?: number;
    totalAmount: number;
  },
  items: Array<{ name: string; quantity: number; unitPrice?: number }>
) {
  const cleanPhone = sanitizeWhatsAppNumber(whatsappNumber);
  const trackingCode = formatOrderCode(order.trackingNumber, order.id);
  const itemsText = items
    .map((item) =>
      item.unitPrice != null
        ? `- ${item.quantity}x ${item.name} (₦${(item.unitPrice * item.quantity).toLocaleString()})`
        : `- ${item.quantity}x ${item.name}`
    )
    .join('\n');

  const lines = [
    `Hello Lima Essential Variety Store!`,
    `I just placed an order on your website and would like to confirm it.`,
    ``,
    `*Tracking Number:* ${trackingCode}`,
    order.customerName ? `*Name:* ${order.customerName}` : null,
    order.customerPhone ? `*Phone:* ${order.customerPhone}` : null,
    order.shippingLocation ? `*Delivery Location:* ${order.shippingLocation}` : null,
    order.deliveryAddress ? `*Address:* ${order.deliveryAddress}` : null,
    ``,
    `*Items Ordered:*`,
    itemsText,
    ``,
    order.subtotal != null ? `*Subtotal:* ₦${Number(order.subtotal).toLocaleString()}` : null,
    order.shippingFee != null ? `*Shipping:* ₦${Number(order.shippingFee).toLocaleString()}` : null,
    order.discountAmount ? `*Discount:* -₦${Number(order.discountAmount).toLocaleString()}` : null,
    order.pointsValue ? `*Loyalty Points Used:* -₦${Number(order.pointsValue).toLocaleString()}` : null,
    `*Total Payable:* ₦${Number(order.totalAmount).toLocaleString()}`,
    ``,
    order.paymentMethod ? `*Payment Method:* ${order.paymentMethod}` : null,
    order.paymentReference ? `*Transfer Ref / Sender:* ${order.paymentReference}` : null,
    typeof window !== 'undefined' ? `*Track Order:* ${window.location.origin}/track-order?id=${encodeURIComponent(trackingCode)}` : null,
    ``,
    `Please confirm receipt of my order and share delivery update. Thank you!`,
  ].filter((line) => line !== null);

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

// ============================================================
// Hardened Customer Cancellation & Refund Requests
// ============================================================
export type RefundReasonType =
  | 'damaged'
  | 'wrong_item'
  | 'missing_item'
  | 'cancelled_paid'
  | 'change_of_mind'
  | 'other';

export type RefundResolutionType = 'refund' | 'exchange';

export type RefundStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'refunded';

export interface RefundRequestRecord {
  id: string;
  order_id: string;
  customer_id: string;
  reason_type: RefundReasonType;
  resolution_preference: RefundResolutionType;
  details: string;
  evidence_url?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  account_name?: string | null;
  requested_amount: number;
  approved_amount?: number | null;
  refund_reference?: string | null;
  admin_note?: string | null;
  status: RefundStatus;
  reviewed_at?: string | null;
  created_at: string;
  updated_at?: string;
  order?: {
    id: string;
    tracking_number?: string | null;
    total_amount: number;
    payment_status?: string;
    status?: string;
    customer_name?: string;
    customer_phone?: string;
    payment_reference?: string;
    shipping_location?: string;
    created_at?: string;
  } | null;
}

export async function cancelOwnOrder(orderId: string) {
  const { error } = await supabase.rpc('cancel_order_secure', {
    p_order_id: orderId,
  });

  if (!error) return;

  // Graceful fallback only if Section 18 SQL hasn't been applied yet
  const code = (error as any)?.code || '';
  const msg = String(error.message || '');
  if (code === 'PGRST202' || code === '42883' || msg.includes('Could not find the function')) {
    await updateOrderStatus(orderId, 'cancelled');
    return;
  }

  throw error;
}

export async function uploadReturnEvidence(file: File, userId: string): Promise<string> {
  const check = validateImageUpload(file, { receiptOnly: true, maxBytes: 5 * 1024 * 1024 });
  if (!check.ok) throw new Error(check.error);
  const path = `${userId}/${sanitizeStorageFileName('evidence', check.ext)}`;
  const { data, error } = await supabase.storage
    .from('return-evidence')
    .upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return data.path;
}

export async function getSignedEvidenceUrl(path: string): Promise<string> {
  if (!path) throw new Error('No evidence image attached.');
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const { data, error } = await supabase.storage
    .from('return-evidence')
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw error || new Error('Could not load evidence photo.');
  }
  return data.signedUrl;
}

function formatRpcError(err: any, actionName: string): Error {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  if (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('Could not find the function') ||
    msg.includes('in the schema cache')
  ) {
    return new Error(
      `${actionName} database function is not installed yet. Run the Supabase SQL repair blocks and refresh.`
    );
  }
  return err instanceof Error ? err : new Error(msg || `${actionName} failed.`);
}

export async function submitRefundRequest(params: {
  orderId: string;
  reasonType: RefundReasonType;
  resolutionPreference: RefundResolutionType;
  details: string;
  evidenceUrl?: string | null;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}): Promise<RefundRequestRecord> {
  const { data, error } = await supabase.rpc('submit_refund_request_secure', {
    p_order_id: params.orderId,
    p_reason_type: params.reasonType,
    p_resolution_preference: params.resolutionPreference,
    p_details: params.details.trim(),
    p_evidence_url: params.evidenceUrl || null,
    p_bank_name: params.bankName?.trim() || null,
    p_account_number: params.accountNumber?.trim() || null,
    p_account_name: params.accountName?.trim() || null,
  });

  if (error) throw formatRpcError(error, 'Return / refund request');
  const row = (Array.isArray(data) ? data[0] : data) as RefundRequestRecord;
  return row;
}

export async function fetchMyRefundRequests(userId: string): Promise<RefundRequestRecord[]> {
  const { data, error } = await supabase
    .from('refund_requests')
    .select('*')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    // Graceful empty list before Section 18 SQL is run
    console.warn('Could not load refund_requests:', error.message);
    return [];
  }
  return (data || []) as RefundRequestRecord[];
}

export async function fetchAllRefundRequests(): Promise<RefundRequestRecord[]> {
  const buildQuery = (withJoin: boolean) =>
    supabase
      .from('refund_requests')
      .select(
        withJoin
          ? '*, order:orders(id, tracking_number, total_amount, payment_status, status, customer_name, customer_phone, payment_reference, shipping_location, created_at)'
          : '*'
      )
      .order('created_at', { ascending: false });

  const first = await buildQuery(true);
  if (!first.error) {
    return (first.data || []) as RefundRequestRecord[];
  }

  const fallback = await buildQuery(false);
  if (fallback.error) throw fallback.error;
  return (fallback.data || []) as RefundRequestRecord[];
}

export async function updateRefundRequest(
  id: string,
  updates: {
    status?: RefundStatus;
    approved_amount?: number | null;
    refund_reference?: string | null;
    admin_note?: string | null;
  }
): Promise<RefundRequestRecord> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.status !== undefined) {
    payload.status = updates.status;
    payload.reviewed_at = new Date().toISOString();
  }
  if (updates.approved_amount !== undefined) {
    payload.approved_amount = updates.approved_amount;
  }
  if (updates.refund_reference !== undefined) {
    payload.refund_reference = updates.refund_reference?.trim() || null;
  }
  if (updates.admin_note !== undefined) {
    payload.admin_note = updates.admin_note?.trim() || null;
  }

  const { data, error } = await supabase
    .from('refund_requests')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  if (!data) {
    throw new Error('Could not update refund request. Check admin permissions in Supabase.');
  }
  return data as RefundRequestRecord;
}

// ============================================================
// Atomic Pre-Order Drops (Fastest-Tap Server Lock + Early Release)
// ============================================================
export type PreorderClaimStatus =
  | 'reserved'
  | 'payment_submitted'
  | 'confirmed'
  | 'expired'
  | 'cancelled';

export interface PreorderClaimRecord {
  id: string;
  product_id: string;
  order_id: string;
  customer_id: string;
  quantity: number;
  unit_price: number;
  claim_rank: number;
  claimed_at: string;
  expires_at: string;
  status: PreorderClaimStatus;
  created_at: string;
  updated_at?: string;
  product?: {
    id: string;
    name: string;
    image_url?: string;
    price?: number;
    sale_price?: number | null;
    preorder_release_date?: string | null;
    stock_quantity?: number;
  } | null;
  order?: {
    id: string;
    tracking_number?: string | null;
    status?: string;
    payment_status?: string;
    total_amount?: number;
    shipping_fee?: number;
    shipping_location?: string;
    customer_name?: string;
    customer_phone?: string;
    delivery_address?: string;
    payment_method?: string;
    payment_reference?: string;
    payment_receipt_url?: string;
  } | null;
}

export async function fetchPreorderProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_preorder', true)
    .order('created_at', { ascending: false });

  if (error) {
    // Graceful empty list before Section 19 SQL is applied
    console.warn('Could not load pre-order products:', error.message);
    return [];
  }
  return (data || []) as Product[];
}

export async function claimPreorderSlot(
  productId: string,
  quantity = 1
): Promise<PreorderClaimRecord> {
  const { data, error } = await supabase.rpc('claim_preorder_secure', {
    p_product_id: productId,
    p_quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
  });

  if (error) throw formatRpcError(error, 'Pre-order claim');
  return (Array.isArray(data) ? data[0] : data) as PreorderClaimRecord;
}

export async function completePreorderCheckout(params: {
  claimId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  shippingZoneId?: string | null;
  shippingLocation?: string | null;
  shippingFee?: number;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  paymentReceiptUrl?: string | null;
}): Promise<{
  order_id: string;
  tracking_number?: string;
  claim_id: string;
  total_amount: number;
  shipping_fee: number;
  shipping_location: string;
}> {
  const { data, error } = await supabase.rpc('complete_preorder_checkout_secure', {
    p_claim_id: params.claimId,
    p_customer_name: params.customerName.trim(),
    p_customer_phone: params.customerPhone.trim(),
    p_delivery_address: params.deliveryAddress.trim(),
    p_shipping_zone_id: params.shippingZoneId || null,
    p_shipping_location: params.shippingLocation || null,
    p_shipping_fee: Number(params.shippingFee ?? 0),
    p_payment_method: params.paymentMethod || 'Manual Bank Transfer',
    p_payment_reference: params.paymentReference?.trim() || null,
    p_payment_receipt_url: params.paymentReceiptUrl || null,
  });

  if (error) throw formatRpcError(error, 'Pre-order checkout');
  const result = (Array.isArray(data) ? data[0] : data) as {
    order_id: string;
    tracking_number?: string;
    claim_id: string;
    total_amount: number;
    shipping_fee: number;
    shipping_location: string;
  };
  if (!result.tracking_number && result.order_id) {
    const { data: ordRow } = await supabase
      .from('orders')
      .select('tracking_number')
      .eq('id', result.order_id)
      .maybeSingle();
    if (ordRow?.tracking_number) result.tracking_number = ordRow.tracking_number;
  }
  return result;
}

export async function cancelPreorderClaim(claimId: string) {
  const { data, error } = await supabase.rpc('cancel_preorder_claim_secure', {
    p_claim_id: claimId,
  });
  if (error) throw formatRpcError(error, 'Cancel pre-order');
  return data;
}

export async function fetchMyPreorderClaims(userId: string): Promise<PreorderClaimRecord[]> {
  const buildQuery = (withJoins: boolean) =>
    supabase
      .from('preorder_claims')
      .select(
        withJoins
          ? '*, product:products(id, name, image_url, price, sale_price, preorder_release_date, stock_quantity), order:orders(id, tracking_number, status, payment_status, total_amount, shipping_fee, shipping_location, customer_name, customer_phone, delivery_address, payment_method, payment_reference, payment_receipt_url)'
          : '*'
      )
      .eq('customer_id', userId)
      .order('claimed_at', { ascending: false });

  const first = await buildQuery(true);
  if (!first.error) return (first.data || []) as PreorderClaimRecord[];

  const fallback = await buildQuery(false);
  if (fallback.error) {
    console.warn('Could not load preorder_claims:', fallback.error.message);
    return [];
  }
  return (fallback.data || []) as PreorderClaimRecord[];
}

export async function fetchAllPreorderClaims(): Promise<PreorderClaimRecord[]> {
  const buildQuery = (withJoins: boolean) =>
    supabase
      .from('preorder_claims')
      .select(
        withJoins
          ? '*, product:products(id, name, image_url, price, sale_price, preorder_release_date, stock_quantity), order:orders(id, tracking_number, status, payment_status, total_amount, shipping_fee, shipping_location, customer_name, customer_phone, delivery_address, payment_method, payment_reference, payment_receipt_url)'
          : '*'
      )
      .order('claimed_at', { ascending: true });

  const first = await buildQuery(true);
  if (!first.error) return (first.data || []) as PreorderClaimRecord[];

  const fallback = await buildQuery(false);
  if (fallback.error) throw fallback.error;
  return (fallback.data || []) as PreorderClaimRecord[];
}

export async function releaseExpiredPreorderHolds(productId?: string): Promise<number> {
  const { data, error } = await supabase.rpc('release_expired_preorder_holds', {
    p_product_id: productId || null,
  });
  if (error) throw formatRpcError(error, 'Release expired holds');
  return Number(data || 0);
}


