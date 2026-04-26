-- ============================================================
-- SCHEMA — Lima Essential Variety Store
-- Supabase-compatible | Drop & recreate safe version
-- Fix: Replaced ALTER DATABASE (forbidden) with is_admin() function
-- ============================================================


-- ============================================================
-- 0. ADMIN HELPER FUNCTION
-- Replaces ALTER DATABASE SET "app.admin_email" which is
-- forbidden on Supabase managed instances.
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN auth.jwt() ->> 'email' = 'olanrewajurodia31@gmail.com';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


-- ============================================================
-- 1. PRODUCTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text        NOT NULL,
  price            numeric     NOT NULL,
  description      text,
  category         text        NOT NULL,
  image_url        text,
  rating           numeric     DEFAULT 5,
  review_count     integer     DEFAULT 0,
  in_stock         boolean     DEFAULT true,
  stock_quantity   integer     DEFAULT 10,
  tags             text[]      DEFAULT '{}',
  is_flash_sale    boolean     DEFAULT false,
  flash_sale_starts_at timestamptz,
  flash_sale_ends_at timestamptz,
  sale_price       numeric,
  created_at       timestamptz DEFAULT now()
);


-- ============================================================
-- 2. PRODUCT IMAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS product_images (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid        REFERENCES products(id) ON DELETE CASCADE,
  url         text        NOT NULL,
  is_primary  boolean     DEFAULT false,
  sort_order  integer     DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);


-- ============================================================
-- 3. PROFILES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id              uuid        PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  full_name       text,
  phone           text,
  address         text,
  avatar_url      text,
  loyalty_points  integer     DEFAULT 0,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);


-- ============================================================
-- 4. ORDERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id      uuid        REFERENCES auth.users(id),
  status           text        DEFAULT 'pending',
  total_amount     numeric     NOT NULL,
  discount_code    text,
  shipping_fee     numeric     DEFAULT 0,
  points_redeemed  integer     DEFAULT 0,
  whatsapp_sent    boolean     DEFAULT false,
  created_at       timestamptz DEFAULT now()
);


-- ============================================================
-- 5. ORDER ITEMS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS order_items (
  id          uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid    REFERENCES orders(id) ON DELETE CASCADE,
  product_id  uuid    REFERENCES products(id),
  quantity    integer NOT NULL,
  unit_price  numeric NOT NULL
);


-- ============================================================
-- 6. REVIEWS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid        REFERENCES products(id) ON DELETE CASCADE,
  customer_id    uuid        REFERENCES auth.users(id),
  customer_name  text,
  rating         integer     NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body           text        NOT NULL,
  created_at     timestamptz DEFAULT now(),
  CONSTRAINT reviews_unique_user_product UNIQUE (product_id, customer_id)
);


-- ============================================================
-- 7. DISCOUNT CODES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS discount_codes (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text        UNIQUE NOT NULL,
  type        text        NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value       numeric     NOT NULL,
  min_order   numeric     DEFAULT 0,
  max_uses    integer,
  uses_count  integer     DEFAULT 0,
  active      boolean     DEFAULT true,
  expires_at  timestamptz,
  created_at  timestamptz DEFAULT now()
);


-- ============================================================
-- 8. SITE SETTINGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS site_settings (
  key    text PRIMARY KEY,
  value  text
);


-- ============================================================
-- 9. NEWSLETTER SUBSCRIBERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text        UNIQUE NOT NULL,
  subscribed_at timestamptz DEFAULT now()
);


-- ============================================================
-- 10. CONTACT MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS contact_messages (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text        NOT NULL,
  email      text,
  phone      text,
  subject    text,
  message    text        NOT NULL,
  is_read    boolean     DEFAULT false,
  created_at timestamptz DEFAULT now()
);


-- ============================================================
-- 11. LOYALTY TRANSACTIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id    uuid        REFERENCES orders(id) ON DELETE SET NULL,
  type        text        NOT NULL CHECK (type IN ('earned', 'redeemed', 'expired')),
  points      integer     NOT NULL,
  description text,
  earned_at   timestamptz DEFAULT now(),
  expires_at  timestamptz DEFAULT (now() + INTERVAL '12 months')
);


-- ============================================================
-- 12. TRIGGER — AUTO-CREATE PROFILE ON USER SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, loyalty_points)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    0
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();


-- ============================================================
-- 13. TRIGGER — AUTO-UPDATE PRODUCT RATING ON REVIEW INSERT
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_product_rating()
RETURNS trigger AS $$
BEGIN
  UPDATE products
  SET
    rating = (
      SELECT ROUND(AVG(rating)::numeric, 1)
      FROM reviews
      WHERE product_id = NEW.product_id
    ),
    review_count = (
      SELECT COUNT(*)
      FROM reviews
      WHERE product_id = NEW.product_id
    )
  WHERE id = NEW.product_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_review_inserted ON reviews;
CREATE TRIGGER on_review_inserted
  AFTER INSERT ON reviews
  FOR EACH ROW EXECUTE PROCEDURE public.update_product_rating();


-- ============================================================
-- 14. ROW LEVEL SECURITY — ENABLE ON ALL TABLES
-- ============================================================
ALTER TABLE profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE products              ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images        ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders                ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items           ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews               ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_codes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings         ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages      ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_transactions  ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 15. RLS POLICIES
-- All admin checks now use public.is_admin() instead of
-- current_setting('app.admin_email', true)
-- ============================================================

-- PROFILES
DROP POLICY IF EXISTS "profiles_self_read"   ON profiles;
DROP POLICY IF EXISTS "profiles_self_update" ON profiles;
DROP POLICY IF EXISTS "profiles_admin_all"   ON profiles;
CREATE POLICY "profiles_self_read"   ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_admin_all"   ON profiles FOR ALL    USING (public.is_admin());

-- PRODUCTS
DROP POLICY IF EXISTS "products_public_read"  ON products;
DROP POLICY IF EXISTS "products_admin_write"  ON products;
CREATE POLICY "products_public_read" ON products FOR SELECT USING (true);
CREATE POLICY "products_admin_write" ON products FOR ALL    USING (public.is_admin());

-- PRODUCT IMAGES
DROP POLICY IF EXISTS "product_images_public_read" ON product_images;
DROP POLICY IF EXISTS "product_images_admin_write" ON product_images;
CREATE POLICY "product_images_public_read" ON product_images FOR SELECT USING (true);
CREATE POLICY "product_images_admin_write" ON product_images FOR ALL    USING (public.is_admin());

-- ORDERS
DROP POLICY IF EXISTS "orders_customer_read"   ON orders;
DROP POLICY IF EXISTS "orders_customer_insert" ON orders;
DROP POLICY IF EXISTS "orders_admin_all"       ON orders;
CREATE POLICY "orders_customer_read"   ON orders FOR SELECT USING (auth.uid() = customer_id);
CREATE POLICY "orders_customer_insert" ON orders FOR INSERT WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "orders_customer_update" ON orders FOR UPDATE USING (auth.uid() = customer_id) WITH CHECK (status = 'cancelled');
CREATE POLICY "orders_admin_all"       ON orders FOR ALL    USING (public.is_admin());

-- ORDER ITEMS
DROP POLICY IF EXISTS "order_items_customer_read"   ON order_items;
DROP POLICY IF EXISTS "order_items_customer_insert" ON order_items;
DROP POLICY IF EXISTS "order_items_admin_all"       ON order_items;
CREATE POLICY "order_items_customer_read" ON order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.customer_id = auth.uid()
  )
);
CREATE POLICY "order_items_customer_insert" ON order_items FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.customer_id = auth.uid()
  )
);
CREATE POLICY "order_items_admin_all" ON order_items FOR ALL USING (public.is_admin());

-- REVIEWS
DROP POLICY IF EXISTS "reviews_public_read"  ON reviews;
DROP POLICY IF EXISTS "reviews_auth_insert"  ON reviews;
DROP POLICY IF EXISTS "reviews_admin_all"    ON reviews;
CREATE POLICY "reviews_public_read" ON reviews FOR SELECT USING (true);
CREATE POLICY "reviews_auth_insert" ON reviews FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "reviews_admin_all"   ON reviews FOR ALL    USING (public.is_admin());

-- DISCOUNT CODES
DROP POLICY IF EXISTS "discount_codes_auth_read"  ON discount_codes;
DROP POLICY IF EXISTS "discount_codes_admin_all"  ON discount_codes;
CREATE POLICY "discount_codes_auth_read" ON discount_codes FOR SELECT
  USING (auth.uid() IS NOT NULL AND active = true);
CREATE POLICY "discount_codes_admin_all" ON discount_codes FOR ALL USING (public.is_admin());

-- SITE SETTINGS
DROP POLICY IF EXISTS "site_settings_public_read"  ON site_settings;
DROP POLICY IF EXISTS "site_settings_admin_write"  ON site_settings;
CREATE POLICY "site_settings_public_read"  ON site_settings FOR SELECT USING (true);
CREATE POLICY "site_settings_admin_write"  ON site_settings FOR ALL    USING (public.is_admin());

-- NEWSLETTER SUBSCRIBERS
DROP POLICY IF EXISTS "newsletter_insert"     ON newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_admin_read" ON newsletter_subscribers;
CREATE POLICY "newsletter_insert"     ON newsletter_subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY "newsletter_admin_read" ON newsletter_subscribers FOR SELECT USING (public.is_admin());

-- CONTACT MESSAGES
DROP POLICY IF EXISTS "contact_messages_insert"    ON contact_messages;
DROP POLICY IF EXISTS "contact_messages_admin_all" ON contact_messages;
CREATE POLICY "contact_messages_insert"    ON contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_messages_admin_all" ON contact_messages FOR ALL    USING (public.is_admin());

-- LOYALTY TRANSACTIONS
DROP POLICY IF EXISTS "loyalty_self_read"  ON loyalty_transactions;
DROP POLICY IF EXISTS "loyalty_admin_all"  ON loyalty_transactions;
CREATE POLICY "loyalty_self_read" ON loyalty_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "loyalty_admin_all" ON loyalty_transactions FOR ALL    USING (public.is_admin());


-- ============================================================
-- 16. SEED SITE SETTINGS
-- ============================================================
INSERT INTO site_settings (key, value) VALUES
  ('logo_text',              'Lima Essential Variety Store'),
  ('banner_headline',        'Shop Essentials Delivered to Your Door in Nigeria'),
  ('banner_subtext',         'Premium quality products for your everyday needs'),
  ('whatsapp_number',        '2348160787438'),
  ('instagram_url',          '#'),
  ('facebook_url',           '#'),
  ('twitter_url',            '#'),
  ('tiktok_url',             '#'),
  ('shipping_fee',           '2000'),
  ('points_redemption_rate', '1'),
  ('contact_phone',          '+234 000 000 0000'),
  ('contact_email',          'support@lima.store'),
  ('contact_address',        'Lagos, Nigeria'),
  ('admin_email',            'olanrewaujurodia31@gmail.com')
ON CONFLICT (key) DO NOTHING;


-- ============================================================
-- 17. SUPABASE STORAGE — RLS FOR BUCKETS
-- ============================================================

INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', true), ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;

-- Product Images bucket
DROP POLICY IF EXISTS "product_images_public_read_storage" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_upload"        ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_update"        ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_delete"        ON storage.objects;

CREATE POLICY "product_images_public_read_storage" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "product_images_admin_upload" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product_images_admin_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "product_images_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND public.is_admin());

-- Avatars bucket
DROP POLICY IF EXISTS "avatars_public_read"  ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_upload"  ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_update"  ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_delete"  ON storage.objects;

CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "avatars_self_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_self_update" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_self_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );


-- ============================================================
-- ============================================================
-- 18. NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  title       text        NOT NULL,
  message     text        NOT NULL,
  type        text        DEFAULT 'info',
  is_read     boolean     DEFAULT false,
  link        text,
  created_at  timestamptz DEFAULT now()
);

-- ============================================================
-- 19. ADMIN ACTIVITY LOG TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS admin_activity_log (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    uuid        REFERENCES auth.users(id),
  action      text        NOT NULL,
  entity      text,
  entity_id   text,
  details     jsonb,
  created_at  timestamptz DEFAULT now()
);

-- ============================================================
-- 20. RLS POLICIES — NOTIFICATIONS & ADMIN LOGS
-- ============================================================
ALTER TABLE notifications      ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_activity_log ENABLE ROW LEVEL SECURITY;

-- NOTIFICATIONS
DROP POLICY IF EXISTS "notifications_self_read" ON notifications;
DROP POLICY IF EXISTS "notifications_admin_all" ON notifications;
CREATE POLICY "notifications_self_read" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_admin_all" ON notifications FOR ALL    USING (public.is_admin());

-- ADMIN LOGS
DROP POLICY IF EXISTS "admin_logs_admin_all" ON admin_activity_log;
CREATE POLICY "admin_logs_admin_all" ON admin_activity_log FOR ALL USING (public.is_admin());


-- ============================================================
-- END OF SCHEMA
-- To update the admin email in the future, run:
--   CREATE OR REPLACE FUNCTION public.is_admin() ...
-- with the new email address inside the function body.
-- ============================================================



-- Add missing flash sale columns to products
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_flash_sale boolean DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS flash_sale_starts_at timestamptz;
ALTER TABLE products ADD COLUMN IF NOT EXISTS flash_sale_ends_at timestamptz;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_price numeric;

-- Ensure tags column exists and is array type (if not already)
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}';
-- 1. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  title       text        NOT NULL,
  message     text        NOT NULL,
  type        text        DEFAULT 'info',
  is_read     boolean     DEFAULT false,
  link        text,
  created_at  timestamptz DEFAULT now()
);

-- 2. ADMIN ACTIVITY LOG TABLE
CREATE TABLE IF NOT EXISTS admin_activity_log (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    uuid        REFERENCES auth.users(id),
  action      text        NOT NULL,
  entity      text,
  entity_id   text,
  details     jsonb,
  created_at  timestamptz DEFAULT now()
);

-- 3. ENABLE RLS
ALTER TABLE notifications      ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_activity_log ENABLE ROW LEVEL SECURITY;

-- 4. APPLY POLICIES
DROP POLICY IF EXISTS "notifications_self_read" ON notifications;
DROP POLICY IF EXISTS "notifications_admin_all" ON notifications;
CREATE POLICY "notifications_self_read" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_admin_all" ON notifications FOR ALL    USING (public.is_admin());

DROP POLICY IF EXISTS "admin_logs_admin_all" ON admin_activity_log;
CREATE POLICY "admin_logs_admin_all" ON admin_activity_log FOR ALL USING (public.is_admin());
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN auth.jwt() ->> 'email' = 'olanrewajurodia31@gmail.com';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

DROP POLICY IF EXISTS "product_images_admin_upload" ON storage.objects;

CREATE POLICY "product_images_admin_upload" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images');
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity integer DEFAULT 10;
ALTER TABLE products ADD COLUMN IF NOT EXISTS in_stock boolean DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}';

-- ============================================================
-- 21. CATEGORIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        UNIQUE NOT NULL,
  slug        text        UNIQUE NOT NULL,
  icon        text, -- Name of Lucide icon to display
  sort_order  integer     DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

-- Seed Categories
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Electronics', 'electronics', 'Laptop', 1),
  ('Wearables', 'wearables', 'Watch', 2),
  ('Home & Kitchen', 'home-kitchen', 'Home', 3),
  ('Sports', 'sports', 'Dumbbell', 4),
  ('Accessories', 'accessories', 'ShoppingBag', 5),
  ('Home & Office', 'home-office', 'Lightbulb', 6),
  ('Stationery', 'stationery', 'BookOpen', 7)
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- 22. EXPANDED SITE SETTINGS
-- ============================================================
INSERT INTO site_settings (key, value) VALUES
  ('logo_url', ''),
  ('hero_image_url', ''),
  ('primary_color', '#1e3a8a'),
  ('accent_color', '#fb923c'),
  ('footer_tagline', 'Your one-stop shop for essential lifestyle products with premium quality.'),
  ('footer_copyright', 'Lima Essential Variety Store. All rights reserved.')
ON CONFLICT (key) DO NOTHING;

-- =============
-- 23. SITE ASSETS STORAGE
-- =============
INSERT INTO storage.buckets (id, name, public) 
VALUES ('site-assets', 'site-assets', true) 
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "site_assets_public_read" ON storage.objects;
CREATE POLICY "site_assets_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'site-assets');

DROP POLICY IF EXISTS "site_assets_admin_all" ON storage.objects;
CREATE POLICY "site_assets_admin_all" ON storage.objects
  FOR ALL TO authenticated USING (bucket_id = 'site-assets' AND public.is_admin());

-- RLS for Categories
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "categories_public_read" ON categories;
DROP POLICY IF EXISTS "categories_admin_all" ON categories;
CREATE POLICY "categories_public_read" ON categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_all" ON categories FOR ALL USING (public.is_admin());

-- Reload Cache
NOTIFY pgrst, 'reload cache';
NOTIFY pgrst, 'reload schema';

-- ATOMIC ORDER CREATION RPC
CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_customer_id UUID,
  p_items JSONB,
  p_discount_code TEXT DEFAULT NULL,
  p_points_redeemed INTEGER DEFAULT 0,
  p_shipping_fee NUMERIC DEFAULT 2000
) RETURNS JSONB AS $$
DECLARE
  v_order_id UUID;
  v_item RECORD;
  v_product_price NUMERIC;
  v_product_stock INTEGER;
  v_subtotal NUMERIC := 0;
  v_discount_val NUMERIC := 0;
  v_final_total NUMERIC;
  v_points_rate NUMERIC;
  v_points_val NUMERIC := 0;
  v_dc RECORD;
  v_earned_points INTEGER;
BEGIN
  -- 1. Validate Customer
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_customer_id) THEN
    RAISE EXCEPTION 'Identity unverified in customer database.';
  END IF;

  -- 2. Validate & Verify Points
  IF p_points_redeemed > 0 THEN
    IF (SELECT loyalty_points FROM profiles WHERE id = p_customer_id) < p_points_redeemed THEN
      RAISE EXCEPTION 'Insufficient loyalty credits for this transaction.';
    END IF;
    
    SELECT COALESCE(value::numeric, 1) INTO v_points_rate FROM site_settings WHERE key = 'points_redemption_rate';
    v_points_val := p_points_redeemed * v_points_rate;
  END IF;

  -- 3. Calculate Subtotal and Verify Stock
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    SELECT price, stock_quantity INTO v_product_price, v_product_stock FROM products WHERE id = v_item.id;
    
    IF v_product_stock < v_item.quantity THEN
      RAISE EXCEPTION 'Stock depletion detected for item module %', v_item.id;
    END IF;
    
    v_subtotal := v_subtotal + (v_product_price * v_item.quantity);
    
    -- Decrement Stock Immediately
    UPDATE products SET stock_quantity = stock_quantity - v_item.quantity WHERE id = v_item.id;
  END LOOP;

  -- 4. Process Discount Engine
  IF p_discount_code IS NOT NULL AND p_discount_code != '' THEN
    SELECT * INTO v_dc FROM discount_codes 
    WHERE code = UPPER(p_discount_code) AND active = true AND (expires_at IS NULL OR expires_at > now());
    
    IF v_dc IS NULL THEN
      RAISE EXCEPTION 'Promo vector invalid or expired.';
    END IF;
    
    IF v_subtotal < v_dc.min_order THEN
      RAISE EXCEPTION 'Minimum acquisition threshold not met for this promo code.';
    END IF;
    
    IF v_dc.type = 'percentage' THEN
      v_discount_val := v_subtotal * (v_dc.value / 100);
    ELSE
      v_discount_val := v_dc.value;
    END IF;
    
    UPDATE discount_codes SET uses_count = uses_count + 1 WHERE code = v_dc.code;
  END IF;

  -- 5. Calculate Final Financials
  v_final_total := v_subtotal - v_discount_val - v_points_val + p_shipping_fee;
  IF v_final_total < 0 THEN v_final_total := 0; END IF;

  -- 6. Insert Order Header
  INSERT INTO orders (customer_id, status, total_amount, discount_code, points_redeemed, shipping_fee)
  VALUES (p_customer_id, 'pending', v_final_total, p_discount_code, p_points_redeemed, p_shipping_fee)
  RETURNING id INTO v_order_id;

  -- 7. Insert Order Items
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    INSERT INTO order_items (order_id, product_id, quantity, unit_price)
    SELECT v_order_id, id, v_item.quantity, price FROM products WHERE id = v_item.id;
  END LOOP;

  -- 8. Loyalty Transaction Engine
  v_earned_points := floor(v_final_total / 100);
  
  -- Record Redemption if applicable
  IF p_points_redeemed > 0 THEN
    INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
    VALUES (p_customer_id, v_order_id, 'redeemed', -p_points_redeemed, 'Redemption on Unified Order ' || left(v_order_id::text, 8));
  END IF;
  
  -- Record Earnings
  IF v_earned_points > 0 THEN
    INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
    VALUES (p_customer_id, v_order_id, 'earned', v_earned_points, 'Earnings from Unified Order ' || left(v_order_id::text, 8));
  END IF;

  -- Update Final Profile Balance
  UPDATE profiles 
  SET loyalty_points = loyalty_points - p_points_redeemed + v_earned_points
  WHERE id = p_customer_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'total_amount', v_final_total,
    'earned_points', v_earned_points
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
