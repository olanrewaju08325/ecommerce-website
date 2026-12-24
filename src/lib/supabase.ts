import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { products as seedProducts, categories as seedCategories } from '../app/data/products';
import { generateMockTrackingNumber } from './utils';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const PLACEHOLDER_URL_PATTERNS = [
  'your-project',
  'your_project',
  'your-supabase',
  'example.supabase.co',
  'placeholder',
  'xyzcompany.supabase.co',
];

const PLACEHOLDER_KEY_PATTERNS = [
  'your-supabase-anon-key',
  'your_supabase_anon_key',
  'your-anon-key',
  'placeholder',
];

function isValidSupabaseConfig(url: unknown, key: unknown): boolean {
  if (typeof url !== 'string' || typeof key !== 'string') return false;
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();
  if (!trimmedUrl || !trimmedKey) return false;

  const lowerUrl = trimmedUrl.toLowerCase();
  const lowerKey = trimmedKey.toLowerCase();

  if (PLACEHOLDER_URL_PATTERNS.some((p) => lowerUrl.includes(p))) return false;
  if (PLACEHOLDER_KEY_PATTERNS.some((p) => lowerKey.includes(p))) return false;

  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

const hasSupabaseConfig = isValidSupabaseConfig(supabaseUrl, supabaseAnonKey);
export const isUsingMockSupabase = !hasSupabaseConfig;

function createInMemorySupabaseClient(): SupabaseClient {
  console.warn(
    '[AI Studio] Supabase env vars missing or using placeholders — running with an in-memory mock client seeded from local catalog data.'
  );

  type Row = Record<string, any>;

  const nowIso = new Date().toISOString();
  const mockObjectUrls = new Map<string, string>();
  const tables: Record<string, Row[]> = {
    products: seedProducts.map((p, idx) => ({
      ...p,
      stock_quantity: p.stock_quantity ?? (idx === 11 ? 5 : 20),
      is_flash_sale: p.is_flash_sale ?? idx < 2,
      sale_price: p.sale_price ?? (idx < 2 ? Math.round(p.price * 0.8) : undefined),
      flash_sale_ends_at:
        idx < 2 ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : undefined,
      is_preorder: idx === 11,
      preorder_release_date:
        idx === 11 ? new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : null,
      preorder_starts_at: null,
      preorder_max_per_user: 1,
      product_images: [],
      created_at: p.created_at ?? new Date(Date.now() - idx * 86400000).toISOString(),
    })),
    categories: seedCategories.map((c, idx) => ({
      id: `cat-${idx + 1}`,
      name: c.name,
      slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      icon: c.icon,
      sort_order: idx + 1,
    })),
    orders: [],
    order_items: [],
    profiles: [],
    reviews: [],
    discount_codes: [],
    loyalty_transactions: [],
    newsletter_subscribers: [],
    contact_messages: [],
    notifications: [],
    admin_activity_log: [],
    refund_requests: [],
    preorder_claims: [],
    shipping_zones: [
      {
        id: 'zone-berger',
        name: 'Berger',
        fee: 1000,
        estimated_days: 'Same day delivery',
        is_default: true,
        active: true,
        sort_order: 1,
      },
      {
        id: 'zone-other',
        name: 'Other Locations (Outside Berger)',
        fee: 2500,
        estimated_days: '1–3 business days',
        is_default: false,
        active: true,
        sort_order: 2,
      },
    ],
    payment_methods: [
      {
        id: 'pay-bank',
        name: 'Manual Bank Transfer',
        type: 'bank_transfer',
        bank_name: 'Enter Bank Name in Admin',
        account_name: 'Lima Essential Variety Store',
        account_number: '0000000000',
        instructions:
          'Transfer the exact total to the account above, enter your transfer reference or sender name, and send your receipt on WhatsApp to confirm.',
        active: true,
        is_default: true,
        sort_order: 1,
      },
      {
        id: 'pay-cod',
        name: 'Cash on Delivery (Berger Only)',
        type: 'cash_on_delivery',
        bank_name: '',
        account_name: '',
        account_number: '',
        instructions: 'Pay with cash when your order is delivered to your address in Berger.',
        active: true,
        is_default: false,
        sort_order: 2,
      },
    ],
    site_settings: [
      { key: 'logo_text', value: 'Lima Essential' },
      { key: 'logo_url', value: '/lima-logo.jpg' },
      { key: 'brand_motto', value: 'Quality Essentials, Delivered With Care' },
      { key: 'hero_badge', value: 'Trusted Everyday Store · Berger & Beyond' },
      { key: 'banner_headline', value: 'Shop Essentials Delivered in Nigeria' },
      { key: 'banner_subtext', value: 'Premium quality products for your everyday needs' },
      { key: 'hero_cta_primary_text', value: 'Shop Now' },
      { key: 'hero_cta_secondary_text', value: 'Featured Items' },
      { key: 'categories_eyebrow', value: 'Browse Catalog' },
      { key: 'categories_title', value: 'Shop by Category' },
      { key: 'categories_cta_text', value: 'View All Categories' },
      { key: 'featured_eyebrow', value: 'Popular Picks' },
      { key: 'featured_title', value: 'Featured Products' },
      { key: 'featured_subtitle', value: 'Hand-picked essentials ready for quick delivery or pickup.' },
      { key: 'featured_cta_text', value: 'Browse All Products' },
      { key: 'testimonials_eyebrow', value: 'Customer Reviews' },
      { key: 'testimonials_title', value: 'Customer Feedback' },
      {
        key: 'testimonials_json',
        value: JSON.stringify([
          { name: 'Tunde O.', role: 'Verified Customer', body: 'Fast delivery and great packaging. My order arrived in great condition.', rate: 5 },
          { name: 'Amaka R.', role: 'Verified Customer', body: 'Quality items every time. You can tell every product is carefully selected.', rate: 5 },
          { name: 'Ibrahim K.', role: 'Verified Customer', body: 'Helpful support on WhatsApp and easy manual transfer confirmation.', rate: 5 },
        ]),
      },
      {
        key: 'features_json',
        value: JSON.stringify([
          { name: 'Fast Delivery', desc: 'Quick dispatch from Berger & nationwide shipping', icon: 'Truck' },
          { name: 'Quality Checked', desc: 'Carefully sourced everyday essentials', icon: 'ShieldCheck' },
          { name: 'Easy Returns', desc: 'Simple 7-day return & exchange policy', icon: 'RefreshCw' },
          { name: 'WhatsApp Support', desc: 'Speak directly with our team anytime', icon: 'Headphones' },
        ]),
      },
      { key: 'newsletter_title', value: 'Join the' },
      { key: 'newsletter_highlight', value: 'Inner Circle' },
      { key: 'newsletter_subtitle', value: 'Get seasonal deals, new arrivals, and exclusive store updates.' },
      { key: 'newsletter_note', value: 'No spam — unsubscribe anytime.' },
      { key: 'primary_color', value: '#1e3a8a' },
      { key: 'accent_color', value: '#c2410c' },
      { key: 'whatsapp_number', value: '2348160787438' },
      { key: 'shipping_fee', value: '1000' },
      { key: 'loyalty_enabled', value: 'false' },
      { key: 'points_redemption_rate', value: '1' },
      { key: 'contact_phone', value: '+234 816 078 7438' },
      { key: 'contact_email', value: 'support@lima.store' },
      { key: 'contact_address', value: 'Berger' },
      { key: 'promo_enabled', value: 'false' },
      { key: 'promo_badge', value: 'New Year Sale' },
      { key: 'promo_title', value: 'NEW YEAR' },
      { key: 'promo_highlight', value: 'MEGA SALE' },
      { key: 'promo_subtitle', value: 'Fresh deals on everyday essentials. Limited-time seasonal offers!' },
      { key: 'promo_banner_text', value: 'New Year Sale is live — shop seasonal deals now!' },
      { key: 'promo_ends_at', value: '' },
      { key: 'created_at', value: nowIso },
    ],
  };

  let currentSession: any = null;
  const authListeners = new Set<(event: string, session: any) => void>();

  const emitAuth = (event: string, session: any) => {
    currentSession = session;
    authListeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch (err) {
        console.error('Mock auth listener error:', err);
      }
    });
  };

  const getTable = (name: string): Row[] => {
    if (!tables[name]) tables[name] = [];
    return tables[name];
  };

  const generateId = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `mock-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  class MockQueryBuilder {
    private tableName: string;
    private operation: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    private payload: any = null;
    private filters: Array<(row: Row) => boolean> = [];
    private orderBy: { column: string; ascending: boolean } | null = null;
    private rangeBounds: { from: number; to: number } | null = null;
    private limitCount: number | null = null;
    private selectCols = '*';
    private wantCount = false;
    private mode: 'many' | 'single' | 'maybeSingle' = 'many';
    private onConflictKey: string | null = null;

    constructor(tableName: string) {
      this.tableName = tableName;
    }

    select(cols = '*', options?: { count?: string }) {
      this.selectCols = cols;
      if (options?.count === 'exact') {
        this.wantCount = true;
      }
      return this;
    }

    insert(values: Row | Row[]) {
      this.operation = 'insert';
      this.payload = Array.isArray(values) ? values : [values];
      return this;
    }

    update(values: Row) {
      this.operation = 'update';
      this.payload = values;
      return this;
    }

    upsert(values: Row | Row[], options?: { onConflict?: string }) {
      this.operation = 'upsert';
      this.payload = Array.isArray(values) ? values : [values];
      this.onConflictKey = options?.onConflict ?? 'id';
      return this;
    }

    delete() {
      this.operation = 'delete';
      return this;
    }

    eq(column: string, value: any) {
      this.filters.push((row) => row[column] === value);
      return this;
    }

    neq(column: string, value: any) {
      this.filters.push((row) => row[column] !== value);
      return this;
    }

    ilike(column: string, pattern: string) {
      const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*');
      const regex = new RegExp(`^${escaped}$`, 'i');
      this.filters.push((row) => typeof row[column] === 'string' && regex.test(row[column]));
      return this;
    }

    gte(column: string, value: any) {
      this.filters.push((row) => row[column] >= value);
      return this;
    }

    lte(column: string, value: any) {
      this.filters.push((row) => row[column] <= value);
      return this;
    }

    in(column: string, values: any[]) {
      this.filters.push((row) => values.includes(row[column]));
      return this;
    }

    order(column: string, options?: { ascending?: boolean }) {
      this.orderBy = { column, ascending: options?.ascending !== false };
      return this;
    }

    range(from: number, to: number) {
      this.rangeBounds = { from, to };
      return this;
    }

    limit(count: number) {
      this.limitCount = count;
      return this;
    }

    single() {
      this.mode = 'single';
      return this;
    }

    maybeSingle() {
      this.mode = 'maybeSingle';
      return this;
    }

    private hydrateRelations(row: Row): Row {
      const copy = { ...row };
      if (this.tableName === 'products' && this.selectCols.includes('product_images')) {
        copy.product_images = copy.product_images ?? [];
      }
      if (this.tableName === 'orders' && this.selectCols.includes('order_items')) {
        const items = getTable('order_items').filter((i) => i.order_id === copy.id);
        copy.order_items = items.map((item) => ({
          ...item,
          product: getTable('products').find((p) => p.id === item.product_id) ?? null,
        }));
      }
      if (this.tableName === 'admin_activity_log' && this.selectCols.includes('profiles')) {
        const admin = getTable('profiles').find((p) => p.id === copy.admin_id);
        copy.admin = admin ? { full_name: admin.full_name } : null;
      }
      if (this.tableName === 'reviews' && this.selectCols.includes('products')) {
        const prod = copy.product_id
          ? getTable('products').find((p) => p.id === copy.product_id)
          : null;
        copy.product = prod ? { id: prod.id, name: prod.name } : null;
      }
      return copy;
    }

    private execute(): { data: any; error: any; count: number | null } {
      const table = getTable(this.tableName);
      let rows: Row[] = [];

      if (this.operation === 'select') {
        rows = table.filter((row) => this.filters.every((fn) => fn(row)));
      } else if (this.operation === 'insert') {
        const inserted = (this.payload as Row[]).map((item) => ({
          id: item.id ?? generateId(),
          created_at: item.created_at ?? new Date().toISOString(),
          ...item,
        }));
        table.push(...inserted);
        rows = inserted;
      } else if (this.operation === 'update') {
        const updated: Row[] = [];
        for (let i = 0; i < table.length; i++) {
          if (this.filters.every((fn) => fn(table[i]))) {
            table[i] = { ...table[i], ...this.payload };
            updated.push(table[i]);
          }
        }
        rows = updated;
      } else if (this.operation === 'upsert') {
        const conflictKey = this.onConflictKey || 'id';
        const upserted: Row[] = [];
        for (const item of this.payload as Row[]) {
          const idx = table.findIndex(
            (r) => item[conflictKey] !== undefined && r[conflictKey] === item[conflictKey]
          );
          if (idx >= 0) {
            table[idx] = { ...table[idx], ...item };
            upserted.push(table[idx]);
          } else {
            const newRow = {
              id: item.id ?? generateId(),
              created_at: item.created_at ?? new Date().toISOString(),
              ...item,
            };
            table.push(newRow);
            upserted.push(newRow);
          }
        }
        rows = upserted;
      } else if (this.operation === 'delete') {
        const remaining: Row[] = [];
        const deleted: Row[] = [];
        for (const row of table) {
          if (this.filters.every((fn) => fn(row))) deleted.push(row);
          else remaining.push(row);
        }
        tables[this.tableName] = remaining;
        rows = deleted;
      }

      const totalCount = rows.length;

      if (this.orderBy) {
        const { column, ascending } = this.orderBy;
        rows = [...rows].sort((a, b) => {
          const av = a[column];
          const bv = b[column];
          if (av === bv) return 0;
          if (av === undefined || av === null) return 1;
          if (bv === undefined || bv === null) return -1;
          return (av < bv ? -1 : 1) * (ascending ? 1 : -1);
        });
      }

      if (this.rangeBounds) {
        rows = rows.slice(this.rangeBounds.from, this.rangeBounds.to + 1);
      } else if (this.limitCount !== null) {
        rows = rows.slice(0, this.limitCount);
      }

      const hydrated = rows.map((r) => this.hydrateRelations(r));

      if (this.mode === 'single') {
        if (hydrated.length === 0) {
          return {
            data: null,
            error: { message: 'No rows found', code: 'PGRST116' },
            count: this.wantCount ? 0 : null,
          };
        }
        return { data: hydrated[0], error: null, count: this.wantCount ? totalCount : null };
      }

      if (this.mode === 'maybeSingle') {
        return {
          data: hydrated[0] ?? null,
          error: null,
          count: this.wantCount ? totalCount : null,
        };
      }

      return { data: hydrated, error: null, count: this.wantCount ? totalCount : null };
    }

    then<TResult1 = any, TResult2 = never>(
      onfulfilled?: ((value: { data: any; error: any; count: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
    ): Promise<TResult1 | TResult2> {
      return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
    }

    catch<TResult = never>(
      onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null
    ): Promise<any> {
      return this.then(undefined, onrejected);
    }

    finally(onfinally?: (() => void) | null): Promise<any> {
      return this.then().finally(onfinally);
    }
  }

  const createSessionForEmail = (email: string, metadata: Record<string, any> = {}) => {
    const userId = `mock-user-${email.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    const existingProfile = getTable('profiles').find((p) => p.id === userId);
    if (!existingProfile) {
      getTable('profiles').push({
        id: userId,
        full_name: metadata.full_name || email.split('@')[0],
        phone: metadata.phone || '',
        address: metadata.address || '',
        loyalty_points: 0,
        avatar_url: null,
        created_at: new Date().toISOString(),
      });
    }
    return {
      access_token: 'mock-access-token',
      refresh_token: 'mock-refresh-token',
      token_type: 'bearer',
      expires_in: 3600,
      user: {
        id: userId,
        email,
        user_metadata: metadata,
        app_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      },
    };
  };

  const mockClient = {
    from: (tableName: string) => new MockQueryBuilder(tableName),
    auth: {
      getSession: async () => ({ data: { session: currentSession }, error: null }),
      getUser: async () => ({ data: { user: currentSession?.user ?? null }, error: null }),
      onAuthStateChange: (callback: (event: string, session: any) => void) => {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      signInWithPassword: async ({ email }: { email: string; password: string }) => {
        const session = createSessionForEmail(email);
        emitAuth('SIGNED_IN', session);
        return { data: { user: session.user, session }, error: null };
      },
      signUp: async ({
        email,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: Record<string, any> };
      }) => {
        const session = createSessionForEmail(email, options?.data ?? {});
        emitAuth('SIGNED_IN', session);
        return { data: { user: session.user, session }, error: null };
      },
      signInWithOAuth: async () => {
        return {
          data: { provider: 'google', url: null },
          error: { message: 'OAuth requires a configured Supabase project.' },
        };
      },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async (updates: { password?: string; data?: Record<string, any> }) => {
        if (currentSession?.user && updates.data) {
          currentSession = {
            ...currentSession,
            user: {
              ...currentSession.user,
              user_metadata: { ...currentSession.user.user_metadata, ...updates.data },
            },
          };
          emitAuth('USER_UPDATED', currentSession);
        }
        return { data: { user: currentSession?.user ?? null }, error: null };
      },
      signOut: async () => {
        emitAuth('SIGNED_OUT', null);
        return { error: null };
      },
    },
    storage: {
      from: (_bucket: string) => ({
        upload: async (path: string, file: File) => {
          const objectUrl = typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
          mockObjectUrls.set(path, objectUrl);
          return {
            data: { path, objectUrl },
            error: null,
          };
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: mockObjectUrls.get(path) || '/lima-logo.jpg' },
        }),
        createSignedUrl: async (path: string, _expiresIn: number) => ({
          data: { signedUrl: mockObjectUrls.get(path) || '/lima-logo.jpg' },
          error: null,
        }),
      }),
    },
    channel: (_name: string) => {
      const ch: any = {
        on: () => ch,
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel: () => Promise.resolve('ok'),
    functions: {
      invoke: async () => ({ data: null, error: null }),
    },
    rpc: async (fnName: string, params: Record<string, any> = {}) => {
      if (fnName === 'track_order_public') {
        const order = getTable('orders').find((o) => o.id === params.p_order_id);
        return {
          data: order
            ? [{ id: order.id, tracking_number: order.tracking_number, status: order.status, payment_status: order.payment_status, shipping_location: order.shipping_location, created_at: order.created_at }]
            : [],
          error: null,
        };
      }
      if (fnName === 'track_order_by_ref') {
        const raw = String(params.p_ref || '').trim();
        const liCompact = raw.toUpperCase().replace(/[\s#-]+/g, '');
        if (/^LI[0-9]{4}$/.test(liCompact)) {
          const order = getTable('orders').find(
            (o) => String(o.tracking_number || '').toUpperCase() === liCompact
          );
          return {
            data: order
              ? [{ id: order.id, tracking_number: order.tracking_number, status: order.status, payment_status: order.payment_status, shipping_location: order.shipping_location, created_at: order.created_at }]
              : [],
            error: null,
          };
        }
        const clean = raw
          .replace(/^(ord[-\s]?|#|\s)+/i, '')
          .toLowerCase();
        if (!/^[0-9a-f-]{8,}$/.test(clean)) return { data: [], error: null };
        const order = getTable('orders').find((o) => String(o.id || '').toLowerCase() === clean || String(o.id || '').toLowerCase().startsWith(clean));
        return {
          data: order
            ? [{ id: order.id, tracking_number: order.tracking_number, status: order.status, payment_status: order.payment_status, shipping_location: order.shipping_location, created_at: order.created_at }]
            : [],
          error: null,
        };
      }
      if (fnName === 'create_order_secure') {
        const items: Array<{ id: string; quantity: number }> = Array.isArray(params.p_items)
          ? params.p_items
          : [];
        const profile = getTable('profiles').find((p) => p.id === params.p_customer_id);
        if (!profile) {
          return { data: null, error: { message: 'Customer profile not found.' } };
        }
        const pointsRedeemed = Math.max(0, Number(params.p_points_redeemed || 0));
        if ((profile.loyalty_points || 0) < pointsRedeemed) {
          return { data: null, error: { message: 'Insufficient loyalty points.' } };
        }
        let shipping = Math.max(0, Number(params.p_shipping_fee ?? 0));
        let shippingLocation: string | null = params.p_shipping_location ?? null;
        if (params.p_shipping_zone_id) {
          const zone = getTable('shipping_zones').find((z) => z.id === params.p_shipping_zone_id && z.active);
          if (!zone) {
            return { data: null, error: { message: 'Selected shipping location is no longer available.' } };
          }
          shipping = Number(zone.fee);
          shippingLocation = zone.name;
        }
        let subtotal = 0;
        const resolvedItems: Array<{ product_id: string; quantity: number; unit_price: number }> = [];
        for (const item of items) {
          const product = getTable('products').find((p) => p.id === item.id);
          if (!product) {
            return { data: null, error: { message: `Product ${item.id} not found.` } };
          }
          if (product.is_preorder) {
            return { data: null, error: { message: `${product.name} is a Pre-Order item and must be claimed on the Pre-Orders page.` } };
          }
          if ((product.stock_quantity ?? 0) < item.quantity) {
            return { data: null, error: { message: `Insufficient stock for ${product.name}.` } };
          }
          const isSaleActive =
            product.sale_price != null &&
            Number(product.sale_price) < Number(product.price) &&
            (!product.is_flash_sale ||
              !product.flash_sale_ends_at ||
              new Date(product.flash_sale_ends_at).getTime() > Date.now());
          const unitPrice = isSaleActive ? Number(product.sale_price) : Number(product.price);
          subtotal += unitPrice * item.quantity;
          product.stock_quantity = Math.max(0, (product.stock_quantity ?? 0) - item.quantity);
          product.in_stock = product.stock_quantity > 0;
          resolvedItems.push({ product_id: item.id, quantity: item.quantity, unit_price: unitPrice });
        }
        let discountVal = 0;
        const normalizedCode = typeof params.p_discount_code === 'string' ? params.p_discount_code.trim().toUpperCase() : '';
        if (normalizedCode) {
          const dc = getTable('discount_codes').find((d) => d.code === normalizedCode && d.active);
          if (!dc) {
            return { data: null, error: { message: 'Discount code is invalid, expired, or maxed out.' } };
          }
          discountVal = dc.type === 'percentage' ? subtotal * (Number(dc.value) / 100) : Number(dc.value);
          dc.uses_count = (dc.uses_count || 0) + 1;
        }
        const loyaltyFlag = getTable('site_settings').find((s) => s.key === 'loyalty_enabled')?.value === 'true';
        const effectivePointsRedeemed = loyaltyFlag ? pointsRedeemed : 0;
        const rateRow = getTable('site_settings').find((s) => s.key === 'points_redemption_rate');
        const pointsRate = Number(rateRow?.value || 1);
        const totalAmount = Math.max(0, subtotal - discountVal - effectivePointsRedeemed * pointsRate + shipping);
        const orderId = generateId();
        const trackingNumber = generateMockTrackingNumber();
        const now = new Date().toISOString();
        getTable('orders').push({
          id: orderId,
          tracking_number: trackingNumber,
          customer_id: params.p_customer_id,
          status: 'pending',
          total_amount: totalAmount,
          discount_code: normalizedCode || null,
          points_redeemed: effectivePointsRedeemed,
          shipping_fee: shipping,
          shipping_location: shippingLocation,
          customer_name: params.p_customer_name ?? null,
          customer_phone: params.p_customer_phone ?? null,
          delivery_address: params.p_delivery_address ?? null,
          payment_method: params.p_payment_method || 'Manual Bank Transfer',
          payment_reference: params.p_payment_reference || null,
          payment_receipt_url: params.p_payment_receipt_url || null,
          payment_status: 'pending_verification',
          whatsapp_sent: true,
          created_at: now,
        });
        for (const ri of resolvedItems) {
          getTable('order_items').push({ id: generateId(), order_id: orderId, ...ri });
        }
        const earnedPoints = 0;
        return {
          data: {
            order_id: orderId,
            tracking_number: trackingNumber,
            total_amount: totalAmount,
            shipping_fee: shipping,
            shipping_location: shippingLocation,
            earned_points: earnedPoints,
          },
          error: null,
        };
      }
      if (fnName === 'cancel_order_secure') {
        const order = getTable('orders').find((o) => o.id === params.p_order_id);
        if (!order || !currentSession?.user || order.customer_id !== currentSession.user.id) {
          return { data: null, error: { message: 'Order not found.' } };
        }
        if (order.status !== 'pending') {
          return { data: null, error: { message: 'Only pending orders can be cancelled.' } };
        }
        order.status = 'cancelled';
        const orderItems = getTable('order_items').filter((oi) => oi.order_id === order.id);
        for (const oi of orderItems) {
          const prod = getTable('products').find((p) => p.id === oi.product_id);
          if (prod) {
            prod.stock_quantity = (prod.stock_quantity || 0) + Number(oi.quantity || 0);
            prod.in_stock = prod.stock_quantity > 0;
          }
        }
        return { data: { id: order.id, status: 'cancelled' }, error: null };
      }
      if (fnName === 'submit_refund_request_secure') {
        const order = getTable('orders').find((o) => o.id === params.p_order_id);
        if (!order || !currentSession?.user || order.customer_id !== currentSession.user.id) {
          return { data: null, error: { message: 'Order not found.' } };
        }
        if (order.payment_status !== 'confirmed') {
          return { data: null, error: { message: 'Only orders with confirmed payment can request a refund.' } };
        }
        const existing = getTable('refund_requests').find(
          (r) => r.order_id === order.id && ['pending', 'under_review', 'approved', 'refunded'].includes(r.status)
        );
        if (existing) {
          return { data: null, error: { message: 'A refund request is already active for this order.' } };
        }
        const now = new Date().toISOString();
        const row = {
          id: generateId(),
          order_id: order.id,
          customer_id: currentSession.user.id,
          reason_type: params.p_reason_type,
          resolution_preference: params.p_resolution_preference || 'refund',
          details: params.p_details,
          evidence_url: params.p_evidence_url || null,
          bank_name: params.p_bank_name || null,
          account_number: params.p_account_number || null,
          account_name: params.p_account_name || null,
          requested_amount: Number(order.total_amount || 0),
          status: 'pending',
          created_at: now,
          updated_at: now,
        };
        getTable('refund_requests').push(row);
        return { data: row, error: null };
      }
      if (fnName === 'release_expired_preorder_holds') {
        const productId = params?.p_product_id || null;
        const nowMs = Date.now();
        let released = 0;
        for (const claim of getTable('preorder_claims')) {
          if (
            claim.status === 'reserved' &&
            (!productId || claim.product_id === productId) &&
            new Date(claim.expires_at).getTime() < nowMs
          ) {
            claim.status = 'expired';
            const ord = getTable('orders').find((o) => o.id === claim.order_id);
            if (ord && ord.status === 'pending' && ord.payment_status !== 'confirmed') {
              ord.status = 'cancelled';
            }
            const prod = getTable('products').find((p) => p.id === claim.product_id);
            if (prod) {
              prod.stock_quantity = (prod.stock_quantity || 0) + Number(claim.quantity || 1);
              prod.in_stock = prod.stock_quantity > 0;
            }
            released += 1;
          }
        }
        return { data: released, error: null };
      }
      if (fnName === 'claim_preorder_secure') {
        if (!currentSession?.user) {
          return { data: null, error: { message: 'Please sign in to claim a pre-order.' } };
        }
        const product = getTable('products').find((p) => p.id === params.p_product_id);
        if (!product || !product.is_preorder) {
          return { data: null, error: { message: 'This item is not open for pre-order.' } };
        }
        const nowMs = Date.now();
        for (const claim of getTable('preorder_claims')) {
          if (
            claim.status === 'reserved' &&
            claim.product_id === product.id &&
            new Date(claim.expires_at).getTime() < nowMs
          ) {
            claim.status = 'expired';
            const ord = getTable('orders').find((o) => o.id === claim.order_id);
            if (ord && ord.status === 'pending') ord.status = 'cancelled';
            product.stock_quantity = (product.stock_quantity || 0) + Number(claim.quantity || 1);
            product.in_stock = product.stock_quantity > 0;
          }
        }
        if (product.preorder_starts_at && new Date(product.preorder_starts_at).getTime() > nowMs) {
          return { data: null, error: { message: 'Pre-order opens soon. Please wait until the drop starts.' } };
        }
        const qty = Math.max(1, Number(params.p_quantity || 1));
        const maxPerUser = Math.max(1, Number(product.preorder_max_per_user || 1));
        const alreadyClaimed = getTable('preorder_claims')
          .filter(
            (c) =>
              c.product_id === product.id &&
              c.customer_id === currentSession.user.id &&
              ['reserved', 'payment_submitted', 'confirmed'].includes(c.status)
          )
          .reduce((s, c) => s + Number(c.quantity || 0), 0);
        if (alreadyClaimed + qty > maxPerUser) {
          return {
            data: null,
            error: { message: `Limit reached: You can only pre-order up to ${maxPerUser} unit(s) of this item.` },
          };
        }
        if ((product.stock_quantity ?? 0) < qty) {
          return {
            data: null,
            error: { message: 'Too late — someone else tapped faster and claimed the last slot!' },
          };
        }
        const unitPrice =
          product.sale_price != null && Number(product.sale_price) < Number(product.price)
            ? Number(product.sale_price)
            : Number(product.price);
        product.stock_quantity = Math.max(0, (product.stock_quantity ?? 0) - qty);
        product.in_stock = product.stock_quantity > 0;
        const orderId = generateId();
        const trackingNumber = generateMockTrackingNumber();
        const claimId = generateId();
        const nowIsoStr = new Date().toISOString();
        const expiresIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const rank =
          getTable('preorder_claims').filter(
            (c) =>
              c.product_id === product.id &&
              ['reserved', 'payment_submitted', 'confirmed'].includes(c.status)
          ).length + 1;
        getTable('orders').push({
          id: orderId,
          tracking_number: trackingNumber,
          customer_id: currentSession.user.id,
          status: 'pending',
          total_amount: unitPrice * qty,
          shipping_fee: 0,
          shipping_location: 'Berger',
          payment_method: 'Manual Bank Transfer',
          payment_status: 'pending_verification',
          is_preorder: true,
          preorder_release_date: product.preorder_release_date || null,
          whatsapp_sent: false,
          created_at: nowIsoStr,
        });
        getTable('order_items').push({
          id: generateId(),
          order_id: orderId,
          product_id: product.id,
          product_name: product.name,
          quantity: qty,
          unit_price: unitPrice,
        });
        const claimRow = {
          id: claimId,
          product_id: product.id,
          order_id: orderId,
          customer_id: currentSession.user.id,
          quantity: qty,
          unit_price: unitPrice,
          claim_rank: rank,
          claimed_at: nowIsoStr,
          expires_at: expiresIso,
          status: 'reserved',
          created_at: nowIsoStr,
          updated_at: nowIsoStr,
        };
        getTable('preorder_claims').push(claimRow);
        return { data: claimRow, error: null };
      }
      if (fnName === 'complete_preorder_checkout_secure') {
        const claim = getTable('preorder_claims').find((c) => c.id === params.p_claim_id);
        if (!claim || !currentSession?.user || claim.customer_id !== currentSession.user.id) {
          return { data: null, error: { message: 'Pre-order reservation not found.' } };
        }
        if (claim.status === 'expired' || claim.status === 'cancelled') {
          return { data: null, error: { message: 'This pre-order reservation has expired or was cancelled.' } };
        }
        const order = getTable('orders').find((o) => o.id === claim.order_id);
        if (!order) {
          return { data: null, error: { message: 'Linked order not found.' } };
        }
        const zone = params.p_shipping_zone_id
          ? getTable('shipping_zones').find((z) => z.id === params.p_shipping_zone_id && z.active)
          : null;
        const shipping = zone ? Number(zone.fee) : Math.max(0, Number(params.p_shipping_fee || 0));
        const zoneName = zone ? zone.name : params.p_shipping_location || 'Berger';
        const finalTotal = Number(claim.unit_price) * Number(claim.quantity) + shipping;
        order.customer_name = params.p_customer_name;
        order.customer_phone = params.p_customer_phone;
        order.delivery_address = params.p_delivery_address;
        order.shipping_fee = shipping;
        order.shipping_location = zoneName;
        order.total_amount = finalTotal;
        order.payment_method = params.p_payment_method || 'Manual Bank Transfer';
        order.payment_reference = params.p_payment_reference || null;
        order.payment_receipt_url = params.p_payment_receipt_url || null;
        order.whatsapp_sent = true;
        claim.status = 'payment_submitted';
        claim.updated_at = new Date().toISOString();
        return {
          data: {
            order_id: order.id,
            tracking_number: order.tracking_number,
            claim_id: claim.id,
            total_amount: finalTotal,
            shipping_fee: shipping,
            shipping_location: zoneName,
          },
          error: null,
        };
      }
      if (fnName === 'cancel_preorder_claim_secure') {
        const claim = getTable('preorder_claims').find((c) => c.id === params.p_claim_id);
        if (!claim || !currentSession?.user || claim.customer_id !== currentSession.user.id) {
          return { data: null, error: { message: 'Pre-order reservation not found.' } };
        }
        if (claim.status === 'cancelled' || claim.status === 'expired') {
          return { data: { claim_id: claim.id, status: claim.status }, error: null };
        }
        claim.status = 'cancelled';
        const ord = getTable('orders').find((o) => o.id === claim.order_id);
        if (ord && ord.status === 'pending') ord.status = 'cancelled';
        const prod = getTable('products').find((p) => p.id === claim.product_id);
        if (prod) {
          prod.stock_quantity = (prod.stock_quantity || 0) + Number(claim.quantity || 1);
          prod.in_stock = prod.stock_quantity > 0;
        }
        return { data: { claim_id: claim.id, status: 'cancelled' }, error: null };
      }
      return { data: null, error: { message: `Mock RPC "${fnName}" is not implemented.` } };
    },
  };

  return mockClient as unknown as SupabaseClient;
}

export const supabase: SupabaseClient = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createInMemorySupabaseClient();
