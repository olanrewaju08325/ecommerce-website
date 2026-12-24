-- ============================================================
-- LIMA ESSENTIAL VARIETY STORE — FULL MIGRATION & SECURITY FIX
-- Safe to re-run | Admin: olanrewajuhamilot@gmail.com
-- Includes: Berger shipping zones, manual payment methods (no Paystack),
--           editable seasonal campaigns, realtime product/order sync
-- ============================================================

-- 1. ADMIN CHECK (supports one or multiple admin emails)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN LOWER(COALESCE(auth.jwt() ->> 'email', '')) IN (
    LOWER('olanrewajuhamilot@gmail.com')
    -- To also allow another email, uncomment the line below:
    -- , LOWER('olanrewajurodia31@gmail.com')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "site_settings_public_read" ON site_settings;
DROP POLICY IF EXISTS "site_settings_admin_all"   ON site_settings;
CREATE POLICY "site_settings_public_read" ON site_settings
  FOR SELECT USING (true);
CREATE POLICY "site_settings_admin_all" ON site_settings
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO site_settings (key, value) VALUES
  ('admin_email',             'olanrewajuhamilot@gmail.com'),
  ('promo_enabled',           'false'),
  ('promo_badge',             'New Year Sale'),
  ('promo_title',             'NEW YEAR'),
  ('promo_highlight',         'MEGA SALE'),
  ('promo_subtitle',          'Fresh deals on everyday essentials. Limited-time seasonal offers!'),
  ('promo_banner_text',       'New Year Sale is live — shop seasonal deals now!'),
  ('promo_ends_at',           '')
ON CONFLICT (key) DO UPDATE SET
  value = CASE
    WHEN site_settings.key = 'admin_email' THEN EXCLUDED.value
    ELSE site_settings.value
  END;

-- Default editable branding & landing page content (preserves any edits already made in Admin)
INSERT INTO site_settings (key, value) VALUES
  ('logo_url',                '/lima-logo.jpg'),
  ('logo_text',               'Lima Essential Variety Store'),
  ('brand_motto',             'Everyday Quality, Delivered with Care'),
  ('primary_color',           '#1e3a8a'),
  ('accent_color',            '#c2410c'),
  ('hero_badge',              'New Arrivals • Everyday Essentials'),
  ('banner_headline',         'Quality Essentials Delivered To You'),
  ('banner_subtext',          'Discover trusted everyday electronics, home goods, fashion, and lifestyle essentials at fair prices — delivered fast across Berger and nationwide.'),
  ('hero_cta_primary_text',   'Shop Now'),
  ('hero_cta_secondary_text', 'Explore Featured'),
  ('categories_eyebrow',      'Browse Store'),
  ('categories_title',        'Shop by Category'),
  ('featured_eyebrow',        'Customer Favorites'),
  ('featured_title',          'Featured Products'),
  ('featured_subtitle',       'Hand-picked quality essentials loved by our shoppers'),
  ('testimonials_eyebrow',    'Customer Reviews'),
  ('testimonials_title',      'What Our Customers Say'),
  ('testimonials_json',       '[{"name":"Tunde O.","role":"Verified Buyer","body":"Delivery was super fast and my order arrived neatly packed in great condition.","rate":5},{"name":"Amaka R.","role":"Verified Buyer","body":"Great quality products at honest prices. You can tell everything is carefully selected.","rate":5},{"name":"Ibrahim K.","role":"Verified Buyer","body":"Smooth manual transfer and quick confirmation on WhatsApp. Very helpful team!","rate":5}]'),
  ('features_json',           '[{"name":"Fast Delivery","desc":"Quick dispatch in Berger and reliable nationwide shipping","icon":"Truck","color":"blue"},{"name":"Quality Guarantee","desc":"Every item is checked for durability and authenticity","icon":"ShieldCheck","color":"green"},{"name":"Easy Returns","desc":"Simple 7-day support if an item has any issue","icon":"RefreshCw","color":"amber"},{"name":"Friendly Support","desc":"Real help via WhatsApp before and after your order","icon":"Headphones","color":"primary"}]'),
  ('newsletter_title',        'Join Our Newsletter'),
  ('newsletter_subtitle',     'Get seasonal sales, restock alerts, and special discounts delivered to your inbox.'),
  ('newsletter_note',         'No spam — unsubscribe anytime.')
ON CONFLICT (key) DO NOTHING;


-- 2. SHIPPING ZONES TABLE (Main location: Berger + editable other locations)
CREATE TABLE IF NOT EXISTS shipping_zones (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text        UNIQUE NOT NULL,
  fee            numeric     NOT NULL DEFAULT 0 CHECK (fee >= 0),
  estimated_days text        DEFAULT 'Same day / Next day',
  is_default     boolean     DEFAULT false,
  active         boolean     DEFAULT true,
  sort_order     integer     DEFAULT 0,
  created_at     timestamptz DEFAULT now()
);

ALTER TABLE shipping_zones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "shipping_zones_public_read" ON shipping_zones;
DROP POLICY IF EXISTS "shipping_zones_admin_all"   ON shipping_zones;
CREATE POLICY "shipping_zones_public_read" ON shipping_zones
  FOR SELECT USING (true);
CREATE POLICY "shipping_zones_admin_all" ON shipping_zones
  FOR ALL USING (public.is_admin());

INSERT INTO shipping_zones (name, fee, estimated_days, is_default, active, sort_order) VALUES
  ('Berger', 1000, 'Same day delivery', true, true, 1),
  ('Other Locations (Outside Berger)', 2500, '1–3 business days', false, true, 2)
ON CONFLICT (name) DO NOTHING;


-- 3. PAYMENT METHODS TABLE (Manual transfer first — NO Paystack)
CREATE TABLE IF NOT EXISTS payment_methods (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text        UNIQUE NOT NULL,
  type           text        NOT NULL DEFAULT 'bank_transfer'
                             CHECK (type IN ('bank_transfer', 'cash_on_delivery', 'mobile_money', 'other')),
  bank_name      text,
  account_name   text,
  account_number text,
  instructions   text,
  active         boolean     DEFAULT true,
  is_default     boolean     DEFAULT false,
  sort_order     integer     DEFAULT 0,
  created_at     timestamptz DEFAULT now()
);

ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payment_methods_public_read" ON payment_methods;
DROP POLICY IF EXISTS "payment_methods_admin_all"   ON payment_methods;
CREATE POLICY "payment_methods_public_read" ON payment_methods
  FOR SELECT USING (true);
CREATE POLICY "payment_methods_admin_all" ON payment_methods
  FOR ALL USING (public.is_admin());

INSERT INTO payment_methods (name, type, bank_name, account_name, account_number, instructions, active, is_default, sort_order) VALUES
  (
    'Manual Bank Transfer',
    'bank_transfer',
    'Enter Bank Name in Admin',
    'Lima Essential Variety Store',
    '0000000000',
    'Transfer the exact total to the account above, enter your transfer reference or sender name, and send your receipt on WhatsApp to confirm.',
    true,
    true,
    1
  ),
  (
    'Cash on Delivery (Berger Only)',
    'cash_on_delivery',
    NULL,
    NULL,
    NULL,
    'Pay with cash when your order is delivered to your address in Berger.',
    true,
    false,
    2
  )
ON CONFLICT (name) DO NOTHING;

-- Safely rename any previously seeded "Begoro" entries to "Berger" (safe to re-run)
UPDATE shipping_zones
SET name = REPLACE(name, 'Begoro', 'Berger')
WHERE name LIKE '%Begoro%'
  AND NOT EXISTS (
    SELECT 1 FROM shipping_zones sz2 WHERE sz2.name = REPLACE(shipping_zones.name, 'Begoro', 'Berger')
  );

UPDATE payment_methods
SET
  name = REPLACE(name, 'Begoro', 'Berger'),
  instructions = REPLACE(instructions, 'Begoro', 'Berger')
WHERE (name LIKE '%Begoro%' OR instructions LIKE '%Begoro%')
  AND NOT EXISTS (
    SELECT 1 FROM payment_methods pm2 WHERE pm2.name = REPLACE(payment_methods.name, 'Begoro', 'Berger')
  );

UPDATE site_settings
SET value = REPLACE(value, 'Begoro', 'Berger')
WHERE value LIKE '%Begoro%';


-- 4. FIX NOTIFICATIONS SELF-UPDATE POLICY
DROP POLICY IF EXISTS "notifications_self_update" ON notifications;
CREATE POLICY "notifications_self_update" ON notifications
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- 5. HARDEN STORAGE BUCKETS, REVIEWS & NEWSLETTER POLICIES
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images',   'product-images',   true,  5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
  ('site-assets',      'site-assets',      true,  5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
  ('payment-receipts', 'payment-receipts', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "product_images_admin_upload" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_delete" ON storage.objects;
CREATE POLICY "product_images_admin_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "product_images_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "product_images_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "site_assets_public_read" ON storage.objects;
DROP POLICY IF EXISTS "site_assets_admin_upload" ON storage.objects;
DROP POLICY IF EXISTS "site_assets_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "site_assets_admin_delete" ON storage.objects;
CREATE POLICY "site_assets_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'site-assets');
CREATE POLICY "site_assets_admin_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());
CREATE POLICY "site_assets_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'site-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());
CREATE POLICY "site_assets_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'site-assets' AND public.is_admin());

-- Private payment receipts: customers upload/read only inside their own user-id folder; admin can read/manage all
DROP POLICY IF EXISTS "payment_receipts_owner_upload" ON storage.objects;
DROP POLICY IF EXISTS "payment_receipts_owner_or_admin_read" ON storage.objects;
DROP POLICY IF EXISTS "payment_receipts_admin_delete" ON storage.objects;
CREATE POLICY "payment_receipts_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
CREATE POLICY "payment_receipts_owner_or_admin_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-receipts'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );
CREATE POLICY "payment_receipts_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'payment-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "reviews_auth_insert" ON reviews;
DROP POLICY IF EXISTS "reviews_self_update" ON reviews;
DROP POLICY IF EXISTS "reviews_self_delete" ON reviews;
CREATE POLICY "reviews_auth_insert" ON reviews
  FOR INSERT WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "reviews_self_update" ON reviews
  FOR UPDATE USING (auth.uid() = customer_id)
  WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "reviews_self_delete" ON reviews
  FOR DELETE USING (auth.uid() = customer_id);

CREATE OR REPLACE FUNCTION public.update_product_rating()
RETURNS trigger AS $$
DECLARE
  v_product_id uuid := COALESCE(NEW.product_id, OLD.product_id);
BEGIN
  UPDATE products
  SET
    rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE product_id = v_product_id), 5),
    review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = v_product_id)
  WHERE id = v_product_id;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_review_inserted ON reviews;
DROP TRIGGER IF EXISTS on_review_changed ON reviews;
CREATE TRIGGER on_review_changed
  AFTER INSERT OR UPDATE OR DELETE ON reviews
  FOR EACH ROW EXECUTE PROCEDURE public.update_product_rating();

DROP POLICY IF EXISTS "newsletter_admin_all" ON newsletter_subscribers;
CREATE POLICY "newsletter_admin_all" ON newsletter_subscribers
  FOR ALL USING (public.is_admin());


-- 6. PREVENT USERS FROM TAMPERING WITH LOYALTY POINTS
CREATE OR REPLACE FUNCTION public.protect_profile_loyalty_points()
RETURNS trigger AS $$
BEGIN
  IF NEW.loyalty_points IS DISTINCT FROM OLD.loyalty_points
     AND NOT public.is_admin()
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND COALESCE(current_setting('app.allow_points_update', true), '') <> 'true' THEN
    NEW.loyalty_points := OLD.loyalty_points;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_loyalty_points ON profiles;
CREATE TRIGGER trg_protect_profile_loyalty_points
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE PROCEDURE public.protect_profile_loyalty_points();


-- 7. ADD DELIVERY, SHIPPING ZONE, PAYMENT & TIMESTAMP COLUMNS ON ORDERS
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name     text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone    text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_address  text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_location text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method    text DEFAULT 'Manual Bank Transfer';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status    text DEFAULT 'pending_verification';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference   text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_receipt_url text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at          timestamptz DEFAULT now();

ALTER TABLE loyalty_transactions ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
UPDATE loyalty_transactions SET created_at = earned_at WHERE created_at IS NULL AND earned_at IS NOT NULL;

DROP POLICY IF EXISTS "orders_customer_update" ON orders;
CREATE POLICY "orders_customer_update" ON orders
  FOR UPDATE USING (auth.uid() = customer_id AND status = 'pending')
  WITH CHECK (auth.uid() = customer_id AND status = 'cancelled');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'admin_activity_log_admin_profile_fkey'
  ) THEN
    ALTER TABLE admin_activity_log
      ADD CONSTRAINT admin_activity_log_admin_profile_fkey
      FOREIGN KEY (admin_id) REFERENCES public.profiles(id) ON DELETE SET NULL NOT VALID;
  END IF;
END $$;


-- 8. OPTIONAL CROSS-DEVICE WISHLISTS TABLE
CREATE TABLE IF NOT EXISTS wishlists (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, product_id)
);
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "wishlists_self_all" ON wishlists;
CREATE POLICY "wishlists_self_all" ON wishlists
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- 9. SAFE PUBLIC ORDER TRACKING RPC
DROP FUNCTION IF EXISTS public.track_order_public(uuid);
CREATE OR REPLACE FUNCTION public.track_order_public(p_order_id uuid)
RETURNS TABLE (id uuid, status text, created_at timestamptz) AS $$
BEGIN
  RETURN QUERY
  SELECT o.id, o.status, o.created_at
  FROM orders o
  WHERE o.id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

GRANT EXECUTE ON FUNCTION public.track_order_public(uuid) TO anon, authenticated;


-- 10. HARDENED ATOMIC CHECKOUT RPC (with shipping zone, manual payment & receipt screenshot support)
DROP FUNCTION IF EXISTS public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC);
DROP FUNCTION IF EXISTS public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_customer_id         UUID,
  p_items               JSONB,
  p_discount_code       TEXT DEFAULT NULL,
  p_points_redeemed     INTEGER DEFAULT 0,
  p_shipping_fee        NUMERIC DEFAULT 2000,
  p_customer_name       TEXT DEFAULT NULL,
  p_customer_phone      TEXT DEFAULT NULL,
  p_delivery_address    TEXT DEFAULT NULL,
  p_shipping_zone_id    UUID DEFAULT NULL,
  p_shipping_location   TEXT DEFAULT NULL,
  p_payment_method      TEXT DEFAULT NULL,
  p_payment_reference   TEXT DEFAULT NULL,
  p_payment_receipt_url TEXT DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_order_id      UUID;
  v_item          RECORD;
  v_unit_price    NUMERIC;
  v_product_stock INTEGER;
  v_subtotal      NUMERIC := 0;
  v_discount_val  NUMERIC := 0;
  v_final_total   NUMERIC;
  v_points_rate   NUMERIC := 1;
  v_points_val    NUMERIC := 0;
  v_dc            RECORD;
  v_earned_points INTEGER;
  v_user_points   INTEGER;
  v_shipping      NUMERIC := GREATEST(COALESCE(p_shipping_fee, 0), 0);
  v_zone_name     TEXT := p_shipping_location;
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() <> p_customer_id AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized order request.';
  END IF;

  IF p_points_redeemed < 0 THEN
    RAISE EXCEPTION 'Invalid points amount.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 100 line items.';
  END IF;

  IF LENGTH(COALESCE(p_customer_name, '')) > 150
     OR LENGTH(COALESCE(p_customer_phone, '')) > 40
     OR LENGTH(COALESCE(p_delivery_address, '')) > 500
     OR LENGTH(COALESCE(p_payment_reference, '')) > 200
     OR LENGTH(COALESCE(p_payment_receipt_url, '')) > 400 THEN
    RAISE EXCEPTION 'One or more order fields exceed allowed length.';
  END IF;

  -- Restrict uploaded receipt path to the authenticated customer's folder
  IF p_payment_receipt_url IS NOT NULL AND TRIM(p_payment_receipt_url) <> '' THEN
    IF NOT (
      p_payment_receipt_url LIKE (p_customer_id::text || '/%')
      AND p_payment_receipt_url !~ '\.\.'
    ) THEN
      RAISE EXCEPTION 'Invalid receipt upload path.';
    END IF;
  END IF;

  -- Authoritative shipping fee lookup when a shipping zone is selected
  IF p_shipping_zone_id IS NOT NULL THEN
    SELECT fee, name INTO v_shipping, v_zone_name
    FROM shipping_zones
    WHERE id = p_shipping_zone_id AND active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected shipping location is no longer available.';
    END IF;
  END IF;

  SELECT loyalty_points INTO v_user_points
  FROM profiles WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found.';
  END IF;

  IF p_points_redeemed > 0 THEN
    IF COALESCE(v_user_points, 0) < p_points_redeemed THEN
      RAISE EXCEPTION 'Insufficient loyalty points.';
    END IF;
    SELECT COALESCE(NULLIF(value, '')::numeric, 1) INTO v_points_rate
    FROM site_settings WHERE key = 'points_redemption_rate';
    v_points_val := p_points_redeemed * COALESCE(v_points_rate, 1);
  END IF;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity.';
    END IF;

    SELECT
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END,
      stock_quantity
    INTO v_unit_price, v_product_stock
    FROM products WHERE id = v_item.id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found.', v_item.id;
    END IF;
    IF v_product_stock < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product %.', v_item.id;
    END IF;

    v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);

    UPDATE products
    SET
      stock_quantity = stock_quantity - v_item.quantity,
      in_stock = (stock_quantity - v_item.quantity) > 0
    WHERE id = v_item.id;
  END LOOP;

  IF p_discount_code IS NOT NULL AND TRIM(p_discount_code) <> '' THEN
    SELECT * INTO v_dc FROM discount_codes
    WHERE code = UPPER(TRIM(p_discount_code))
      AND active = true
      AND (expires_at IS NULL OR expires_at > now())
      AND (max_uses IS NULL OR uses_count < max_uses)
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Discount code is invalid, expired, or maxed out.';
    END IF;
    IF v_subtotal < COALESCE(v_dc.min_order, 0) THEN
      RAISE EXCEPTION 'Minimum order amount not met for this discount code.';
    END IF;

    IF v_dc.type = 'percentage' THEN
      v_discount_val := v_subtotal * (v_dc.value / 100);
    ELSE
      v_discount_val := v_dc.value;
    END IF;

    UPDATE discount_codes SET uses_count = uses_count + 1 WHERE id = v_dc.id;
  END IF;

  v_final_total := GREATEST(v_subtotal - v_discount_val - v_points_val + v_shipping, 0);

  INSERT INTO orders (
    customer_id, status, total_amount, discount_code,
    points_redeemed, shipping_fee, customer_name, customer_phone,
    delivery_address, shipping_location, payment_method, payment_reference,
    payment_receipt_url, payment_status, whatsapp_sent
  )
  VALUES (
    p_customer_id, 'pending', v_final_total, NULLIF(UPPER(TRIM(p_discount_code)), ''),
    p_points_redeemed, v_shipping, TRIM(p_customer_name), TRIM(p_customer_phone),
    TRIM(p_delivery_address), v_zone_name, COALESCE(NULLIF(TRIM(p_payment_method), ''), 'Manual Bank Transfer'),
    NULLIF(TRIM(p_payment_reference), ''), NULLIF(TRIM(p_payment_receipt_url), ''),
    'pending_verification', true
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    INSERT INTO order_items (order_id, product_id, quantity, unit_price)
    SELECT
      v_order_id, id, v_item.quantity,
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END
    FROM products WHERE id = v_item.id;
  END LOOP;

  v_earned_points := floor(v_final_total / 100);
  IF p_points_redeemed > 0 THEN
    INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
    VALUES (p_customer_id, v_order_id, 'redeemed', -p_points_redeemed, 'Redeemed on Order #' || left(v_order_id::text, 8));
  END IF;
  IF v_earned_points > 0 THEN
    INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
    VALUES (p_customer_id, v_order_id, 'earned', v_earned_points, 'Earned from Order #' || left(v_order_id::text, 8));
  END IF;

  PERFORM set_config('app.allow_points_update', 'true', true);
  UPDATE profiles
  SET loyalty_points = COALESCE(loyalty_points, 0) - p_points_redeemed + v_earned_points
  WHERE id = p_customer_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'total_amount', v_final_total,
    'shipping_fee', v_shipping,
    'shipping_location', v_zone_name,
    'earned_points', v_earned_points
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;


-- 11. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_products_category        ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_flash_sale      ON products(is_flash_sale) WHERE is_flash_sale = true;
CREATE INDEX IF NOT EXISTS idx_products_created_at      ON products(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_images_product   ON product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_orders_customer_created  ON orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status            ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order        ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_created  ON reviews(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read  ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_user_earned      ON loyalty_transactions(user_id, earned_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipping_zones_active    ON shipping_zones(active, sort_order);
CREATE INDEX IF NOT EXISTS idx_payment_methods_active   ON payment_methods(active, sort_order);


-- 12. ENABLE REALTIME FOR INSTANT PRODUCT, SETTING & ORDER SYNC
DO $$
DECLARE
  t text;
  tables_to_publish text[] := ARRAY[
    'products',
    'categories',
    'site_settings',
    'shipping_zones',
    'payment_methods',
    'notifications',
    'orders'
  ];
BEGIN
  FOREACH t IN ARRAY tables_to_publish LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', t);
    END IF;
  END LOOP;
END $$;

-- 13. PROFILES PERSISTENCE, SIGNUP TRIGGER & AVATARS STORAGE BUCKET
CREATE TABLE IF NOT EXISTS public.profiles (
  id             uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email          text,
  full_name      text,
  phone          text,
  address        text,
  avatar_url     text,
  loyalty_points integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email          text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name      text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone          text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address        text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url     text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS loyalty_points integer NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at     timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at     timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_self_read"   ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_insert" ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_read"  ON public.profiles;

CREATE POLICY "profiles_self_read" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "profiles_self_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_self_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_admin_read" ON public.profiles
  FOR SELECT USING (public.is_admin());

-- Prevent client INSERT or UPDATE from forging loyalty_points
CREATE OR REPLACE FUNCTION public.protect_profile_loyalty_points()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.loyalty_points, 0) <> 0
       AND NOT public.is_admin()
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      NEW.loyalty_points := 0;
    END IF;
    NEW.created_at := COALESCE(NEW.created_at, now());
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF NEW.loyalty_points IS DISTINCT FROM OLD.loyalty_points
     AND NOT public.is_admin()
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND COALESCE(current_setting('app.allow_points_update', true), '') <> 'true' THEN
    NEW.loyalty_points := OLD.loyalty_points;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_loyalty_points ON public.profiles;
CREATE TRIGGER trg_protect_profile_loyalty_points
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.protect_profile_loyalty_points();

-- Auto-create profile row for every new email or Google OAuth user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(public.profiles.email, EXCLUDED.email),
    full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Backfill any existing auth.users missing a profiles row
INSERT INTO public.profiles (id, email, full_name, avatar_url)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Avatars Storage bucket (public read, owner-only upload/update/delete)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "avatars_public_read"  ON storage.objects;
DROP POLICY IF EXISTS "avatars_owner_upload" ON storage.objects;
DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;

CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "avatars_owner_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- =====================================================================
-- 14. REVIEW MODERATION & TESTIMONIALS PUBLISHING
-- =====================================================================
-- Adds moderation status ('pending' | 'approved' | 'rejected') and
-- landing-page featuring flag so unapproved/bad reviews never appear
-- automatically on the storefront or landing page.

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending';

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS show_on_home boolean NOT NULL DEFAULT false;

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reviews_status_check'
  ) THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_status_check
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- Helpful composite index for landing page & /testimonials queries
CREATE INDEX IF NOT EXISTS idx_reviews_moderation
  ON public.reviews (status, show_on_home, created_at DESC);

-- Prevent non-admin users from forging 'approved' status or featuring themselves
CREATE OR REPLACE FUNCTION public.protect_review_moderation()
RETURNS trigger AS $$
BEGIN
  IF public.is_admin() THEN
    -- Keep show_on_home false unless the review is actually approved
    IF NEW.status <> 'approved' THEN
      NEW.show_on_home := false;
    END IF;
    IF TG_OP = 'UPDATE' AND (NEW.status IS DISTINCT FROM OLD.status) THEN
      NEW.reviewed_at := now();
    END IF;
    RETURN NEW;
  END IF;

  -- Non-admins always submit/edit reviews into pending moderation queue
  NEW.status := 'pending';
  NEW.show_on_home := false;
  NEW.reviewed_at := NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_review_moderation ON public.reviews;
CREATE TRIGGER trg_protect_review_moderation
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE PROCEDURE public.protect_review_moderation();

-- Replace RLS policies on reviews so public visitors only see approved reviews
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_public_read" ON public.reviews;
DROP POLICY IF EXISTS "reviews_auth_insert" ON public.reviews;
DROP POLICY IF EXISTS "reviews_self_update" ON public.reviews;
DROP POLICY IF EXISTS "reviews_self_delete" ON public.reviews;
DROP POLICY IF EXISTS "reviews_admin_all"   ON public.reviews;

CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (
    status = 'approved'
    OR auth.uid() = customer_id
    OR public.is_admin()
  );

CREATE POLICY "reviews_auth_insert" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = customer_id
    AND status = 'pending'
    AND show_on_home = false
  );

CREATE POLICY "reviews_self_update" ON public.reviews
  FOR UPDATE
  USING (auth.uid() = customer_id)
  WITH CHECK (
    auth.uid() = customer_id
    AND status = 'pending'
    AND show_on_home = false
  );

CREATE POLICY "reviews_self_delete" ON public.reviews
  FOR DELETE USING (auth.uid() = customer_id);

CREATE POLICY "reviews_admin_all" ON public.reviews
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Recalculate product rating & review_count using ONLY approved reviews
CREATE OR REPLACE FUNCTION public.update_product_rating()
RETURNS trigger AS $$
DECLARE
  v_product_id uuid := COALESCE(NEW.product_id, OLD.product_id);
BEGIN
  IF v_product_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  UPDATE public.products
  SET
    rating = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 1)
      FROM public.reviews
      WHERE product_id = v_product_id
        AND status = 'approved'
    ), 0),
    review_count = (
      SELECT COUNT(*)
      FROM public.reviews
      WHERE product_id = v_product_id
        AND status = 'approved'
    )
  WHERE id = v_product_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_review_inserted ON public.reviews;
DROP TRIGGER IF EXISTS on_review_changed  ON public.reviews;
CREATE TRIGGER on_review_changed
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE PROCEDURE public.update_product_rating();

-- Enable realtime updates for reviews (safe if already added)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- =====================================================================
-- 15. ENHANCED PUBLIC ORDER TRACKING (FULL UUID OR SHORT #CODE)
-- =====================================================================
-- Lets customers track orders using either the full UUID or the short
-- 8-character code shown on receipts and WhatsApp (#XXXXXXXX / ORD-XXXXXXXX).
-- Never exposes private PII (name, phone, address, or payment receipt).

DROP FUNCTION IF EXISTS public.track_order_by_ref(text);
CREATE OR REPLACE FUNCTION public.track_order_by_ref(p_ref text)
RETURNS TABLE (
  id                uuid,
  status            text,
  payment_status    text,
  shipping_location text,
  created_at        timestamptz
) AS $$
DECLARE
  v_clean text;
BEGIN
  v_clean := LOWER(TRIM(COALESCE(p_ref, '')));
  -- Strip common prefixes (# or ORD-) and whitespace
  v_clean := REGEXP_REPLACE(v_clean, '^(ord[-\s]?|#|\s)+', '', 'i');
  v_clean := TRIM(v_clean);

  -- Require a full UUID or at least 8 hex characters (prevents enumeration)
  IF v_clean ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN QUERY
    SELECT o.id, o.status, o.payment_status, o.shipping_location, o.created_at
    FROM public.orders o
    WHERE o.id = v_clean::uuid
    LIMIT 1;
    RETURN;
  ELSIF v_clean ~ '^[0-9a-f]{8,}$' THEN
    RETURN QUERY
    SELECT o.id, o.status, o.payment_status, o.shipping_location, o.created_at
    FROM public.orders o
    WHERE LOWER(o.id::text) LIKE v_clean || '%'
    ORDER BY o.created_at DESC
    LIMIT 1;
    RETURN;
  END IF;

  RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.track_order_by_ref(text) TO anon, authenticated;

-- =====================================================================
-- 16. ADMIN DASHBOARD ENHANCEMENTS, NOTES, SAFE PRODUCT DELETES & DEFAULTS
-- =====================================================================

-- 16A. Store internal delivery / dispatch notes on orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS admin_note text;

-- 16B. Store reply notes on customer messages & allow admin manage/delete cleanly
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS admin_reply_note text;
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

DROP POLICY IF EXISTS "contact_messages_admin_all" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_all" ON public.contact_messages
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 16C. Allow deleting old/discontinued products even if they appeared in past orders
-- Automatically snapshots product_name on order_items so order history stays accurate
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS product_name text;

UPDATE public.order_items oi
SET product_name = p.name
FROM public.products p
WHERE oi.product_id = p.id
  AND (oi.product_name IS NULL OR oi.product_name = '');

CREATE OR REPLACE FUNCTION public.snapshot_order_item_product_name()
RETURNS trigger AS $$
BEGIN
  IF (NEW.product_name IS NULL OR NEW.product_name = '') AND NEW.product_id IS NOT NULL THEN
    SELECT name INTO NEW.product_name FROM public.products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_snapshot_order_item_name ON public.order_items;
CREATE TRIGGER trg_snapshot_order_item_name
  BEFORE INSERT ON public.order_items
  FOR EACH ROW EXECUTE PROCEDURE public.snapshot_order_item_product_name();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'order_items'
      AND constraint_name = 'order_items_product_id_fkey'
  ) THEN
    ALTER TABLE public.order_items DROP CONSTRAINT order_items_product_id_fkey;
  END IF;
  ALTER TABLE public.order_items
    ADD CONSTRAINT order_items_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;
END $$;

-- 16D. Categories explicit WITH CHECK policy for Admin create/update/delete
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "categories_admin_all" ON public.categories;
CREATE POLICY "categories_admin_all" ON public.categories
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 16E. Ensure all essential Store Settings keys exist (preserves existing saved values)
INSERT INTO public.site_settings (key, value) VALUES
  ('maintenance_mode',       'false'),
  ('whatsapp_number',        '2348160787438'),
  ('contact_phone',          '+234 816 078 7438'),
  ('contact_email',          'support@lima.store'),
  ('contact_address',        'Berger'),
  ('points_redemption_rate', '1'),
  ('instagram_url',          '#'),
  ('facebook_url',           '#'),
  ('twitter_url',            '#'),
  ('tiktok_url',             '#'),
  ('footer_tagline',         'Your one-stop shop for essential lifestyle products with premium quality.'),
  ('footer_copyright',       'Lima Essential Variety Store. All rights reserved.'),
  ('categories_cta_text',    'View All Categories'),
  ('featured_cta_text',      'Browse All Products'),
  ('newsletter_highlight',   'Inner Circle')
ON CONFLICT (key) DO NOTHING;

-- 16F. Admin activity log RLS explicit WITH CHECK
ALTER TABLE public.admin_activity_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_logs_admin_all" ON public.admin_activity_log;
CREATE POLICY "admin_logs_admin_all" ON public.admin_activity_log
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =====================================================================
-- 17. FULL ADMIN SIDEBAR & FEATURED REVIEWS REPAIR SCRIPT (IDEMPOTENT)
-- =====================================================================
-- Ensures featured customer reviews reflect on the Home Page immediately
-- and every Admin sidebar table supports full create/edit/delete operations.

-- 17A. Guarantee admin check uses the active owner email
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN LOWER(COALESCE(auth.jwt() ->> 'email', '')) IN (
    LOWER('olanrewajuhamilot@gmail.com')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

-- 17B. Guarantee reviews moderation columns, indexes, and triggers exist
ALTER TABLE public.reviews
  ALTER COLUMN product_id DROP NOT NULL;

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS show_on_home boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reviews_status_check'
  ) THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_status_check CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reviews_moderation
  ON public.reviews (status, show_on_home, reviewed_at DESC, created_at DESC);

CREATE OR REPLACE FUNCTION public.protect_review_moderation()
RETURNS trigger AS $$
BEGIN
  IF public.is_admin() THEN
    IF NEW.status <> 'approved' THEN
      NEW.show_on_home := false;
    END IF;
    IF TG_OP = 'UPDATE' AND (
      NEW.status IS DISTINCT FROM OLD.status
      OR NEW.show_on_home IS DISTINCT FROM OLD.show_on_home
    ) THEN
      NEW.reviewed_at := COALESCE(NEW.reviewed_at, now());
    END IF;
    RETURN NEW;
  END IF;

  NEW.status := 'pending';
  NEW.show_on_home := false;
  NEW.reviewed_at := NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_review_moderation ON public.reviews;
CREATE TRIGGER trg_protect_review_moderation
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE PROCEDURE public.protect_review_moderation();

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reviews_public_read" ON public.reviews;
DROP POLICY IF EXISTS "reviews_admin_all"   ON public.reviews;

CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (
    status = 'approved'
    OR auth.uid() = customer_id
    OR public.is_admin()
  );

CREATE POLICY "reviews_admin_all" ON public.reviews
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Ensure reviews broadcast realtime changes to the Landing Page & Testimonials page
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- 17C. Ensure explicit WITH CHECK policies across all Admin sidebar tables
DROP POLICY IF EXISTS "products_admin_all" ON public.products;
CREATE POLICY "products_admin_all" ON public.products
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "product_images_admin_all" ON public.product_images;
CREATE POLICY "product_images_admin_all" ON public.product_images
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "orders_admin_all" ON public.orders;
CREATE POLICY "orders_admin_all" ON public.orders
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "order_items_admin_all" ON public.order_items;
CREATE POLICY "order_items_admin_all" ON public.order_items
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "discounts_admin_all" ON public.discount_codes;
CREATE POLICY "discounts_admin_all" ON public.discount_codes
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "shipping_zones_admin_all" ON public.shipping_zones;
CREATE POLICY "shipping_zones_admin_all" ON public.shipping_zones
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "payment_methods_admin_all" ON public.payment_methods;
CREATE POLICY "payment_methods_admin_all" ON public.payment_methods
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "newsletter_admin_read" ON public.newsletter_subscribers;
CREATE POLICY "newsletter_admin_read" ON public.newsletter_subscribers
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "notifications_admin_all" ON public.notifications;
CREATE POLICY "notifications_admin_all" ON public.notifications
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Reload PostgREST schema cache so new columns & relationships work immediately
NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- 18. PAUSE LOYALTY POINTS, ORDER INTEGRITY & VERIFIED REFUNDS SYSTEM
-- =====================================================================
-- Covers:
--   18A. Pausing Loyalty Points safely in site_settings & create_order_secure
--   18B. Order column protection trigger, stock-restore on cancel trigger,
--        and cancel_order_secure() RPC
--   18C. Anti-scam refund_requests table, double-refund prevention index,
--        submit_refund_request_secure() RPC, & private return-evidence bucket
--   18D. Optional admin helper auto_cancel_stale_unpaid_orders() RPC

-- 18A. Pause Loyalty Points until relaunch (Feb/Mar next year)
INSERT INTO public.site_settings (key, value)
VALUES ('loyalty_enabled', 'false')
ON CONFLICT (key) DO UPDATE SET value = 'false';

CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_customer_id         UUID,
  p_items               JSONB,
  p_discount_code       TEXT DEFAULT NULL,
  p_points_redeemed     INTEGER DEFAULT 0,
  p_shipping_fee        NUMERIC DEFAULT 2000,
  p_customer_name       TEXT DEFAULT NULL,
  p_customer_phone      TEXT DEFAULT NULL,
  p_delivery_address    TEXT DEFAULT NULL,
  p_shipping_zone_id    UUID DEFAULT NULL,
  p_shipping_location   TEXT DEFAULT NULL,
  p_payment_method      TEXT DEFAULT NULL,
  p_payment_reference   TEXT DEFAULT NULL,
  p_payment_receipt_url TEXT DEFAULT NULL
) RETURNS JSONB AS $lima_order$
DECLARE
  v_order_id           UUID;
  v_item               RECORD;
  v_unit_price         NUMERIC;
  v_product_stock      INTEGER;
  v_subtotal           NUMERIC := 0;
  v_discount_val       NUMERIC := 0;
  v_final_total        NUMERIC;
  v_points_rate        NUMERIC := 1;
  v_points_val         NUMERIC := 0;
  v_dc                 RECORD;
  v_earned_points      INTEGER := 0;
  v_effective_redeemed INTEGER := 0;
  v_user_points        INTEGER := 0;
  v_loyalty_enabled    TEXT := 'false';
  v_shipping           NUMERIC := GREATEST(COALESCE(p_shipping_fee, 0), 0);
  v_zone_name          TEXT := p_shipping_location;
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() <> p_customer_id AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized order request.';
  END IF;

  IF COALESCE(p_points_redeemed, 0) < 0 THEN
    RAISE EXCEPTION 'Invalid points amount.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 100 line items.';
  END IF;

  IF LENGTH(COALESCE(p_customer_name, '')) > 150
     OR LENGTH(COALESCE(p_customer_phone, '')) > 40
     OR LENGTH(COALESCE(p_delivery_address, '')) > 500
     OR LENGTH(COALESCE(p_payment_reference, '')) > 200
     OR LENGTH(COALESCE(p_payment_receipt_url, '')) > 400 THEN
    RAISE EXCEPTION 'One or more order fields exceed allowed length.';
  END IF;

  IF p_payment_receipt_url IS NOT NULL AND TRIM(p_payment_receipt_url) <> '' THEN
    IF NOT (
      p_payment_receipt_url LIKE (p_customer_id::text || '/%')
      AND p_payment_receipt_url !~ '\.\.'
    ) THEN
      RAISE EXCEPTION 'Invalid receipt upload path.';
    END IF;
  END IF;

  IF p_shipping_zone_id IS NOT NULL THEN
    SELECT fee, name INTO v_shipping, v_zone_name
    FROM shipping_zones
    WHERE id = p_shipping_zone_id AND active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected shipping location is no longer available.';
    END IF;
  END IF;

  SELECT loyalty_points INTO v_user_points
  FROM profiles WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found.';
  END IF;

  SELECT LOWER(TRIM(COALESCE(value, 'false')))
  INTO v_loyalty_enabled
  FROM site_settings
  WHERE key = 'loyalty_enabled';

  IF v_loyalty_enabled = 'true' AND COALESCE(p_points_redeemed, 0) > 0 THEN
    IF COALESCE(v_user_points, 0) < p_points_redeemed THEN
      RAISE EXCEPTION 'Insufficient loyalty points.';
    END IF;
    SELECT COALESCE(NULLIF(value, '')::numeric, 1) INTO v_points_rate
    FROM site_settings WHERE key = 'points_redemption_rate';
    v_effective_redeemed := p_points_redeemed;
    v_points_val := v_effective_redeemed * COALESCE(v_points_rate, 1);
  ELSE
    v_effective_redeemed := 0;
    v_points_val := 0;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity.';
    END IF;

    SELECT
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END,
      stock_quantity
    INTO v_unit_price, v_product_stock
    FROM products WHERE id = v_item.id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found.', v_item.id;
    END IF;
    IF v_product_stock < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product %.', v_item.id;
    END IF;

    v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);

    UPDATE products
    SET
      stock_quantity = stock_quantity - v_item.quantity,
      in_stock = (stock_quantity - v_item.quantity) > 0
    WHERE id = v_item.id;
  END LOOP;

  IF p_discount_code IS NOT NULL AND TRIM(p_discount_code) <> '' THEN
    SELECT * INTO v_dc FROM discount_codes
    WHERE code = UPPER(TRIM(p_discount_code))
      AND active = true
      AND (expires_at IS NULL OR expires_at > now())
      AND (max_uses IS NULL OR uses_count < max_uses)
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Discount code is invalid, expired, or maxed out.';
    END IF;
    IF v_subtotal < COALESCE(v_dc.min_order, 0) THEN
      RAISE EXCEPTION 'Minimum order amount not met for this discount code.';
    END IF;

    IF v_dc.type = 'percentage' THEN
      v_discount_val := v_subtotal * (v_dc.value / 100);
    ELSE
      v_discount_val := v_dc.value;
    END IF;

    UPDATE discount_codes SET uses_count = uses_count + 1 WHERE id = v_dc.id;
  END IF;

  v_final_total := GREATEST(v_subtotal - v_discount_val - v_points_val + v_shipping, 0);

  INSERT INTO orders (
    customer_id, status, total_amount, discount_code,
    points_redeemed, shipping_fee, customer_name, customer_phone,
    delivery_address, shipping_location, payment_method, payment_reference,
    payment_receipt_url, payment_status, whatsapp_sent
  )
  VALUES (
    p_customer_id, 'pending', v_final_total, NULLIF(UPPER(TRIM(p_discount_code)), ''),
    v_effective_redeemed, v_shipping, TRIM(p_customer_name), TRIM(p_customer_phone),
    TRIM(p_delivery_address), v_zone_name, COALESCE(NULLIF(TRIM(p_payment_method), ''), 'Manual Bank Transfer'),
    NULLIF(TRIM(p_payment_reference), ''), NULLIF(TRIM(p_payment_receipt_url), ''),
    'pending_verification', true
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    INSERT INTO order_items (order_id, product_id, quantity, unit_price)
    SELECT
      v_order_id, id, v_item.quantity,
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END
    FROM products WHERE id = v_item.id;
  END LOOP;

  IF v_loyalty_enabled = 'true' THEN
    IF v_effective_redeemed > 0 THEN
      INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
      VALUES (p_customer_id, v_order_id, 'redeemed', -v_effective_redeemed, 'Redeemed on Order #' || left(v_order_id::text, 8));

      PERFORM set_config('app.allow_points_update', 'true', true);
      UPDATE profiles
      SET loyalty_points = GREATEST(COALESCE(loyalty_points, 0) - v_effective_redeemed, 0)
      WHERE id = p_customer_id;
    END IF;
    v_earned_points := 0;
  ELSE
    v_earned_points := 0;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'total_amount', v_final_total,
    'shipping_fee', v_shipping,
    'shipping_location', v_zone_name,
    'earned_points', v_earned_points
  );
END;
$lima_order$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 18B. Order Column Integrity Trigger, Stock Restore on Cancel Trigger, & cancel_order_secure()
CREATE OR REPLACE FUNCTION public.protect_order_integrity()
RETURNS trigger AS $lima_protect_order$
BEGIN
  IF public.is_admin()
     OR current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR COALESCE(current_setting('app.allow_order_mutation', true), '') = 'true' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.discount_code IS DISTINCT FROM OLD.discount_code
     OR NEW.points_redeemed IS DISTINCT FROM OLD.points_redeemed
     OR NEW.shipping_fee IS DISTINCT FROM OLD.shipping_fee
     OR NEW.shipping_location IS DISTINCT FROM OLD.shipping_location
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
     OR NEW.payment_receipt_url IS DISTINCT FROM OLD.payment_receipt_url
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.admin_note IS DISTINCT FROM OLD.admin_note THEN
    RAISE EXCEPTION 'Protected order fields cannot be modified.';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status = 'pending' AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'Only pending orders can be cancelled.';
    END IF;
  END IF;

  RETURN NEW;
END;
$lima_protect_order$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_order_integrity ON public.orders;
CREATE TRIGGER trg_protect_order_integrity
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE PROCEDURE public.protect_order_integrity();

CREATE OR REPLACE FUNCTION public.restore_order_stock_on_cancel()
RETURNS trigger AS $lima_restore_stock$
BEGIN
  IF OLD.status IS DISTINCT FROM 'cancelled' AND NEW.status = 'cancelled' THEN
    UPDATE public.products p
    SET
      stock_quantity = COALESCE(p.stock_quantity, 0) + agg.qty,
      in_stock = true
    FROM (
      SELECT product_id, SUM(quantity)::integer AS qty
      FROM public.order_items
      WHERE order_id = NEW.id AND product_id IS NOT NULL
      GROUP BY product_id
    ) agg
    WHERE p.id = agg.product_id;
  END IF;
  RETURN NEW;
END;
$lima_restore_stock$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_restore_order_stock_on_cancel ON public.orders;
CREATE TRIGGER trg_restore_order_stock_on_cancel
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE PROCEDURE public.restore_order_stock_on_cancel();

DROP POLICY IF EXISTS "orders_customer_update" ON public.orders;
CREATE POLICY "orders_customer_update" ON public.orders
  FOR UPDATE
  USING (auth.uid() = customer_id AND status = 'pending')
  WITH CHECK (auth.uid() = customer_id AND status = 'cancelled');

DROP FUNCTION IF EXISTS public.cancel_order_secure(uuid);
CREATE OR REPLACE FUNCTION public.cancel_order_secure(p_order_id uuid)
RETURNS jsonb AS $lima_cancel_order$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please sign in to cancel an order.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.customer_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You are not allowed to cancel this order.';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object('order_id', p_order_id, 'status', 'cancelled');
  END IF;

  IF NOT public.is_admin() AND v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending orders can be cancelled directly. Please contact support for shipped or delivered orders.';
  END IF;

  PERFORM set_config('app.allow_order_mutation', 'true', true);
  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = p_order_id;

  RETURN jsonb_build_object('order_id', p_order_id, 'status', 'cancelled');
END;
$lima_cancel_order$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.cancel_order_secure(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_order_secure(uuid) TO authenticated;

-- 18C. Verified Refund & Return Requests System (Anti-Scam & Double-Refund Lock)
CREATE TABLE IF NOT EXISTS public.refund_requests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason_type           text NOT NULL CHECK (reason_type IN ('damaged', 'wrong_item', 'missing_item', 'cancelled_paid', 'change_of_mind', 'other')),
  resolution_preference text NOT NULL DEFAULT 'refund' CHECK (resolution_preference IN ('refund', 'exchange')),
  details               text NOT NULL CHECK (char_length(trim(details)) >= 5),
  evidence_url          text,
  bank_name             text,
  account_number        text,
  account_name          text,
  requested_amount      numeric NOT NULL DEFAULT 0 CHECK (requested_amount >= 0),
  approved_amount       numeric CHECK (approved_amount IS NULL OR approved_amount >= 0),
  refund_reference      text,
  admin_note            text,
  status                text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'refunded')),
  reviewed_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_refund_requests_one_active_per_order
  ON public.refund_requests (order_id)
  WHERE status IN ('pending', 'under_review', 'approved', 'refunded');

CREATE INDEX IF NOT EXISTS idx_refund_requests_customer_created
  ON public.refund_requests (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refund_requests_status_created
  ON public.refund_requests (status, created_at DESC);

CREATE OR REPLACE FUNCTION public.protect_refund_request_integrity()
RETURNS trigger AS $lima_protect_refund$
BEGIN
  IF NEW.approved_amount IS NOT NULL AND NEW.approved_amount > NEW.requested_amount THEN
    RAISE EXCEPTION 'Approved refund amount cannot exceed the verified order total (%).', NEW.requested_amount;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$lima_protect_refund$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_refund_request_integrity ON public.refund_requests;
CREATE TRIGGER trg_protect_refund_request_integrity
  BEFORE INSERT OR UPDATE ON public.refund_requests
  FOR EACH ROW EXECUTE PROCEDURE public.protect_refund_request_integrity();

ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "refund_requests_self_read" ON public.refund_requests;
DROP POLICY IF EXISTS "refund_requests_admin_all" ON public.refund_requests;

CREATE POLICY "refund_requests_self_read" ON public.refund_requests
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "refund_requests_admin_all" ON public.refund_requests
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP FUNCTION IF EXISTS public.submit_refund_request_secure(uuid, text, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.submit_refund_request_secure(
  p_order_id              uuid,
  p_reason_type           text,
  p_resolution_preference text DEFAULT 'refund',
  p_details               text DEFAULT '',
  p_evidence_url          text DEFAULT NULL,
  p_bank_name             text DEFAULT NULL,
  p_account_number        text DEFAULT NULL,
  p_account_name          text DEFAULT NULL
) RETURNS public.refund_requests AS $lima_submit_refund$
DECLARE
  v_order public.orders%ROWTYPE;
  v_row   public.refund_requests%ROWTYPE;
  v_clean_acct text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please sign in to submit a return or refund request.';
  END IF;

  IF p_reason_type NOT IN ('damaged', 'wrong_item', 'missing_item', 'cancelled_paid', 'change_of_mind', 'other') THEN
    RAISE EXCEPTION 'Invalid return or refund reason.';
  END IF;

  IF p_resolution_preference NOT IN ('refund', 'exchange') THEN
    RAISE EXCEPTION 'Invalid resolution preference.';
  END IF;

  IF LENGTH(TRIM(COALESCE(p_details, ''))) < 5 OR LENGTH(TRIM(COALESCE(p_details, ''))) > 2000 THEN
    RAISE EXCEPTION 'Please provide a clear description (between 5 and 2000 characters).';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.customer_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You can only request a refund for your own orders.';
  END IF;

  IF COALESCE(v_order.payment_status, '') <> 'confirmed' THEN
    RAISE EXCEPTION 'Only orders with confirmed payments are eligible for a refund or return request.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.refund_requests
    WHERE order_id = p_order_id
      AND status IN ('pending', 'under_review', 'approved', 'refunded')
  ) THEN
    RAISE EXCEPTION 'A return or refund request is already open or completed for this order.';
  END IF;

  IF p_evidence_url IS NOT NULL AND TRIM(p_evidence_url) <> '' THEN
    IF NOT (
      p_evidence_url LIKE (v_order.customer_id::text || '/%')
      AND p_evidence_url !~ '\.\.'
      AND LENGTH(p_evidence_url) <= 400
    ) THEN
      RAISE EXCEPTION 'Invalid evidence image upload path.';
    END IF;
  END IF;

  v_clean_acct := REGEXP_REPLACE(TRIM(COALESCE(p_account_number, '')), '\s+', '', 'g');
  IF p_resolution_preference = 'refund' THEN
    IF TRIM(COALESCE(p_bank_name, '')) = ''
       OR TRIM(COALESCE(p_account_name, '')) = ''
       OR v_clean_acct !~ '^[0-9]{8,16}$' THEN
      RAISE EXCEPTION 'Please provide your bank name, account holder name, and valid account number.';
    END IF;
  END IF;

  INSERT INTO public.refund_requests (
    order_id,
    customer_id,
    reason_type,
    resolution_preference,
    details,
    evidence_url,
    bank_name,
    account_number,
    account_name,
    requested_amount,
    status
  )
  VALUES (
    p_order_id,
    v_order.customer_id,
    p_reason_type,
    p_resolution_preference,
    TRIM(p_details),
    NULLIF(TRIM(p_evidence_url), ''),
    NULLIF(TRIM(p_bank_name), ''),
    NULLIF(v_clean_acct, ''),
    NULLIF(TRIM(p_account_name), ''),
    GREATEST(COALESCE(v_order.total_amount, 0), 0),
    'pending'
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$lima_submit_refund$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.submit_refund_request_secure(uuid, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_refund_request_secure(uuid, text, text, text, text, text, text, text) TO authenticated;

-- Private storage bucket for customer damage/return evidence photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'return-evidence',
  'return-evidence',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

DROP POLICY IF EXISTS "return_evidence_owner_upload" ON storage.objects;
DROP POLICY IF EXISTS "return_evidence_owner_read"   ON storage.objects;
DROP POLICY IF EXISTS "return_evidence_admin_all"    ON storage.objects;

CREATE POLICY "return_evidence_owner_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'return-evidence'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "return_evidence_owner_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'return-evidence'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "return_evidence_admin_all" ON storage.objects
  FOR ALL USING (
    bucket_id = 'return-evidence'
    AND public.is_admin()
  );

-- 18D. Optional Admin Helper: Expire Unpaid Pending Orders Older Than N Hours
DROP FUNCTION IF EXISTS public.auto_cancel_stale_unpaid_orders(integer);
CREATE OR REPLACE FUNCTION public.auto_cancel_stale_unpaid_orders(p_hours integer DEFAULT 24)
RETURNS integer AS $lima_auto_cancel$
DECLARE
  v_count integer := 0;
BEGIN
  IF NOT public.is_admin() AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    RAISE EXCEPTION 'Only store admins can run unpaid order cleanup.';
  END IF;

  PERFORM set_config('app.allow_order_mutation', 'true', true);
  WITH cancelled AS (
    UPDATE public.orders
    SET
      status = 'cancelled',
      admin_note = COALESCE(admin_note || ' | ', '') || 'Auto-cancelled after ' || GREATEST(COALESCE(p_hours, 24), 1) || 'h without confirmed payment'
    WHERE status = 'pending'
      AND COALESCE(payment_status, 'pending_verification') <> 'confirmed'
      AND created_at < now() - make_interval(hours => GREATEST(COALESCE(p_hours, 24), 1))
    RETURNING id
  )
  SELECT COUNT(*) INTO v_count FROM cancelled;

  RETURN v_count;
END;
$lima_auto_cancel$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auto_cancel_stale_unpaid_orders(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_cancel_stale_unpaid_orders(integer) TO authenticated;

-- Reload PostgREST schema cache so new refund_requests table & RPCs are live immediately
NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- 19. ATOMIC FASTEST-TAP PRE-ORDERS SYSTEM (SERVER LOCK + MILLISECOND RANK)
-- =====================================================================
-- Covers:
--   19A. Pre-Order columns on products & orders + preorder_claims table + RLS
--   19B. Expired hold cleanup + atomic claim_preorder_secure() fastest-tap RPC
--   19C. Pre-Order checkout completion, cancellation & order sync triggers
--   19D. Block Pre-Order items from normal Cart checkout (create_order_secure)

-- 19A. Pre-Order Columns, Claims Table & RLS
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_preorder boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preorder_release_date date,
  ADD COLUMN IF NOT EXISTS preorder_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS preorder_max_per_user integer NOT NULL DEFAULT 1;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_preorder_max_per_user_check;
ALTER TABLE public.products
  ADD CONSTRAINT products_preorder_max_per_user_check CHECK (preorder_max_per_user >= 1);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS is_preorder boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preorder_release_date date;

CREATE TABLE IF NOT EXISTS public.preorder_claims (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id    uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quantity    integer NOT NULL CHECK (quantity >= 1),
  unit_price  numeric NOT NULL CHECK (unit_price >= 0),
  claim_rank  integer NOT NULL CHECK (claim_rank >= 1),
  claimed_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at  timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'reserved'
              CHECK (status IN ('reserved', 'payment_submitted', 'confirmed', 'expired', 'cancelled')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_preorder_claims_product_rank
  ON public.preorder_claims (product_id, claimed_at ASC, claim_rank ASC);

CREATE INDEX IF NOT EXISTS idx_preorder_claims_customer
  ON public.preorder_claims (customer_id, claimed_at DESC);

CREATE INDEX IF NOT EXISTS idx_preorder_claims_expiry
  ON public.preorder_claims (status, expires_at);

ALTER TABLE public.preorder_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "preorder_claims_self_read" ON public.preorder_claims;
DROP POLICY IF EXISTS "preorder_claims_admin_all" ON public.preorder_claims;

CREATE POLICY "preorder_claims_self_read" ON public.preorder_claims
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "preorder_claims_admin_all" ON public.preorder_claims
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 19B. Expired Hold Cleanup + Atomic Fastest-Tap Claim RPC
DROP FUNCTION IF EXISTS public.release_expired_preorder_holds(uuid);
CREATE OR REPLACE FUNCTION public.release_expired_preorder_holds(
  p_product_id uuid DEFAULT NULL
) RETURNS integer AS $lima_po_holds$
DECLARE
  v_claim record;
  v_count integer := 0;
BEGIN
  IF NOT public.is_admin()
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND COALESCE(current_setting('app.allow_preorder_cleanup', true), '') <> 'true' THEN
    RAISE EXCEPTION 'Only store admins can run global pre-order hold cleanup.';
  END IF;

  PERFORM set_config('app.allow_order_mutation', 'true', true);

  FOR v_claim IN
    SELECT pc.id, pc.order_id
    FROM public.preorder_claims pc
    WHERE pc.status = 'reserved'
      AND pc.expires_at <= clock_timestamp()
      AND (p_product_id IS NULL OR pc.product_id = p_product_id)
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.preorder_claims
    SET status = 'expired', updated_at = clock_timestamp()
    WHERE id = v_claim.id;

    UPDATE public.orders
    SET
      status = 'cancelled',
      admin_note = COALESCE(admin_note || ' | ', '') || 'Pre-order 30-minute hold expired'
    WHERE id = v_claim.order_id
      AND status = 'pending';

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$lima_po_holds$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.release_expired_preorder_holds(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_expired_preorder_holds(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.claim_preorder_secure(uuid, integer);
CREATE OR REPLACE FUNCTION public.claim_preorder_secure(
  p_product_id uuid,
  p_quantity   integer DEFAULT 1
) RETURNS public.preorder_claims AS $lima_po_claim$
DECLARE
  v_user_id      uuid := auth.uid();
  v_product      public.products%ROWTYPE;
  v_profile      record;
  v_existing_qty integer := 0;
  v_unit_price   numeric;
  v_next_rank    integer := 1;
  v_claim_time   timestamptz;
  v_expires_at   timestamptz;
  v_order_id     uuid;
  v_claim_row    public.preorder_claims%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in before tapping to pre-order.';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 20 THEN
    RAISE EXCEPTION 'Invalid pre-order quantity requested.';
  END IF;

  -- Serialize simultaneous millisecond taps strictly at database row level
  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pre-order product not found.';
  END IF;

  IF NOT COALESCE(v_product.is_preorder, false) THEN
    RAISE EXCEPTION 'This product is not configured as a pre-order drop.';
  END IF;

  IF v_product.preorder_starts_at IS NOT NULL AND v_product.preorder_starts_at > clock_timestamp() THEN
    RAISE EXCEPTION 'This pre-order drop has not opened yet. Please wait for the countdown to hit zero.';
  END IF;

  -- Reclaim any expired 30-min unpaid holds for this product immediately
  PERFORM set_config('app.allow_preorder_cleanup', 'true', true);
  PERFORM public.release_expired_preorder_holds(p_product_id);

  -- Refresh locked row values after reclaiming holds
  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF COALESCE(v_product.stock_quantity, 0) < p_quantity THEN
    IF COALESCE(v_product.stock_quantity, 0) = 0 THEN
      RAISE EXCEPTION 'Too late — someone else tapped slightly faster and claimed the last slot!';
    ELSE
      RAISE EXCEPTION 'Only % slot(s) remaining for this pre-order.', COALESCE(v_product.stock_quantity, 0);
    END IF;
  END IF;

  SELECT COALESCE(SUM(quantity), 0)::integer INTO v_existing_qty
  FROM public.preorder_claims
  WHERE product_id = p_product_id
    AND customer_id = v_user_id
    AND status IN ('reserved', 'payment_submitted', 'confirmed');

  IF (v_existing_qty + p_quantity) > GREATEST(COALESCE(v_product.preorder_max_per_user, 1), 1) THEN
    RAISE EXCEPTION 'Buyer limit reached: maximum % unit(s) allowed per customer for this drop.', GREATEST(COALESCE(v_product.preorder_max_per_user, 1), 1);
  END IF;

  v_unit_price := CASE
    WHEN v_product.sale_price IS NOT NULL AND v_product.sale_price < v_product.price
    THEN v_product.sale_price
    ELSE v_product.price
  END;

  v_claim_time := clock_timestamp();
  v_expires_at := v_claim_time + interval '30 minutes';

  SELECT COALESCE(MAX(claim_rank), 0) + 1 INTO v_next_rank
  FROM public.preorder_claims
  WHERE product_id = p_product_id;

  SELECT full_name, phone, address INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id;

  UPDATE public.products
  SET
    stock_quantity = stock_quantity - p_quantity,
    in_stock = (stock_quantity - p_quantity) > 0
  WHERE id = p_product_id;

  INSERT INTO public.orders (
    customer_id,
    status,
    total_amount,
    shipping_fee,
    customer_name,
    customer_phone,
    delivery_address,
    shipping_location,
    payment_method,
    payment_status,
    whatsapp_sent,
    is_preorder,
    preorder_release_date,
    admin_note
  )
  VALUES (
    v_user_id,
    'pending',
    v_unit_price * p_quantity,
    0,
    NULLIF(TRIM(COALESCE(v_profile.full_name, '')), ''),
    NULLIF(TRIM(COALESCE(v_profile.phone, '')), ''),
    NULLIF(TRIM(COALESCE(v_profile.address, '')), ''),
    'Berger',
    'Manual Bank Transfer',
    'pending_verification',
    false,
    true,
    v_product.preorder_release_date,
    'Pre-Order Spot #' || v_next_rank || ' locked at ' || to_char(v_claim_time AT TIME ZONE 'UTC', 'HH24:MI:SS.MS "UTC"')
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, product_name)
  VALUES (v_order_id, p_product_id, p_quantity, v_unit_price, v_product.name);

  INSERT INTO public.preorder_claims (
    product_id,
    order_id,
    customer_id,
    quantity,
    unit_price,
    claim_rank,
    claimed_at,
    expires_at,
    status
  )
  VALUES (
    p_product_id,
    v_order_id,
    v_user_id,
    p_quantity,
    v_unit_price,
    v_next_rank,
    v_claim_time,
    v_expires_at,
    'reserved'
  )
  RETURNING * INTO v_claim_row;

  RETURN v_claim_row;
END;
$lima_po_claim$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.claim_preorder_secure(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_preorder_secure(uuid, integer) TO authenticated;

-- 19C. Pre-Order Checkout Completion, Cancel & Order Sync Triggers
DROP FUNCTION IF EXISTS public.complete_preorder_checkout_secure(uuid, text, text, text, uuid, text, numeric, text, text, text);
CREATE OR REPLACE FUNCTION public.complete_preorder_checkout_secure(
  p_claim_id            uuid,
  p_customer_name       text,
  p_customer_phone      text,
  p_delivery_address    text,
  p_shipping_zone_id    uuid DEFAULT NULL,
  p_shipping_location   text DEFAULT NULL,
  p_shipping_fee        numeric DEFAULT 0,
  p_payment_method      text DEFAULT 'Manual Bank Transfer',
  p_payment_reference   text DEFAULT NULL,
  p_payment_receipt_url text DEFAULT NULL
) RETURNS jsonb AS $lima_po_finish$
DECLARE
  v_user_id         uuid := auth.uid();
  v_claim           public.preorder_claims%ROWTYPE;
  v_shipping        numeric := GREATEST(COALESCE(p_shipping_fee, 0), 0);
  v_zone_name       text := COALESCE(NULLIF(TRIM(p_shipping_location), ''), 'Berger');
  v_total           numeric;
  v_tracking_number text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to complete your pre-order.';
  END IF;

  IF LENGTH(COALESCE(p_customer_name, '')) < 2 OR LENGTH(p_customer_name) > 150
     OR LENGTH(COALESCE(p_customer_phone, '')) < 6 OR LENGTH(p_customer_phone) > 40
     OR LENGTH(COALESCE(p_delivery_address, '')) < 4 OR LENGTH(p_delivery_address) > 500
     OR LENGTH(COALESCE(p_payment_reference, '')) > 200
     OR LENGTH(COALESCE(p_payment_receipt_url, '')) > 400 THEN
    RAISE EXCEPTION 'Please check your delivery and payment details.';
  END IF;

  SELECT * INTO v_claim
  FROM public.preorder_claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pre-order claim not found.';
  END IF;

  IF v_claim.customer_id <> v_user_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You are not allowed to update this pre-order spot.';
  END IF;

  IF v_claim.status <> 'reserved' THEN
    RAISE EXCEPTION 'This pre-order spot is already %.', v_claim.status;
  END IF;

  IF v_claim.expires_at <= clock_timestamp() THEN
    PERFORM set_config('app.allow_preorder_cleanup', 'true', true);
    PERFORM public.release_expired_preorder_holds(v_claim.product_id);
    RAISE EXCEPTION 'Your 30-minute hold expired before checkout was completed.';
  END IF;

  IF p_payment_receipt_url IS NOT NULL AND TRIM(p_payment_receipt_url) <> '' THEN
    IF NOT (
      p_payment_receipt_url LIKE (v_claim.customer_id::text || '/%')
      AND p_payment_receipt_url !~ '\.\.'
    ) THEN
      RAISE EXCEPTION 'Invalid receipt upload path.';
    END IF;
  END IF;

  IF p_shipping_zone_id IS NOT NULL THEN
    SELECT fee, name INTO v_shipping, v_zone_name
    FROM public.shipping_zones
    WHERE id = p_shipping_zone_id AND active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected shipping location is no longer available.';
    END IF;
  END IF;

  v_total := GREATEST((v_claim.unit_price * v_claim.quantity) + v_shipping, 0);

  PERFORM set_config('app.allow_order_mutation', 'true', true);
  UPDATE public.orders
  SET
    customer_name       = TRIM(p_customer_name),
    customer_phone      = TRIM(p_customer_phone),
    delivery_address    = TRIM(p_delivery_address),
    shipping_location   = v_zone_name,
    shipping_fee        = v_shipping,
    total_amount        = v_total,
    payment_method      = COALESCE(NULLIF(TRIM(p_payment_method), ''), 'Manual Bank Transfer'),
    payment_reference   = NULLIF(TRIM(p_payment_reference), ''),
    payment_receipt_url = NULLIF(TRIM(p_payment_receipt_url), ''),
    whatsapp_sent       = true,
    tracking_number     = CASE
      WHEN UPPER(TRIM(COALESCE(tracking_number, ''))) ~ '^LI[0-9]{4}$'
      THEN UPPER(TRIM(tracking_number))
      ELSE public.generate_lima_tracking_number()
    END
  WHERE id = v_claim.order_id
  RETURNING tracking_number INTO v_tracking_number;

  UPDATE public.preorder_claims
  SET status = 'payment_submitted', updated_at = clock_timestamp()
  WHERE id = v_claim.id;

  RETURN jsonb_build_object(
    'order_id', v_claim.order_id,
    'tracking_number', v_tracking_number,
    'claim_id', v_claim.id,
    'total_amount', v_total,
    'shipping_fee', v_shipping,
    'shipping_location', v_zone_name
  );
END;
$lima_po_finish$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.complete_preorder_checkout_secure(uuid, text, text, text, uuid, text, numeric, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_preorder_checkout_secure(uuid, text, text, text, uuid, text, numeric, text, text, text) TO authenticated;

DROP FUNCTION IF EXISTS public.cancel_preorder_claim_secure(uuid);
CREATE OR REPLACE FUNCTION public.cancel_preorder_claim_secure(p_claim_id uuid)
RETURNS jsonb AS $lima_po_cancel$
DECLARE
  v_claim public.preorder_claims%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please sign in first.';
  END IF;

  SELECT * INTO v_claim
  FROM public.preorder_claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pre-order claim not found.';
  END IF;

  IF v_claim.customer_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized request.';
  END IF;

  IF v_claim.status IN ('cancelled', 'expired') THEN
    RETURN jsonb_build_object('claim_id', p_claim_id, 'status', v_claim.status);
  END IF;

  PERFORM set_config('app.allow_order_mutation', 'true', true);
  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = v_claim.order_id;

  UPDATE public.preorder_claims
  SET status = 'cancelled', updated_at = clock_timestamp()
  WHERE id = p_claim_id;

  RETURN jsonb_build_object('claim_id', p_claim_id, 'status', 'cancelled');
END;
$lima_po_cancel$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.cancel_preorder_claim_secure(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_preorder_claim_secure(uuid) TO authenticated;

-- Sync preorder_claims status whenever an order is cancelled or payment confirmed
CREATE OR REPLACE FUNCTION public.sync_preorder_claim_on_order_change()
RETURNS trigger AS $lima_po_sync$
BEGIN
  IF OLD.status IS DISTINCT FROM 'cancelled' AND NEW.status = 'cancelled' THEN
    UPDATE public.preorder_claims
    SET status = CASE WHEN status = 'expired' THEN 'expired' ELSE 'cancelled' END,
        updated_at = clock_timestamp()
    WHERE order_id = NEW.id
      AND status NOT IN ('cancelled', 'expired');
  ELSIF COALESCE(OLD.payment_status, '') <> 'confirmed' AND COALESCE(NEW.payment_status, '') = 'confirmed' THEN
    UPDATE public.preorder_claims
    SET status = 'confirmed',
        updated_at = clock_timestamp()
    WHERE order_id = NEW.id
      AND status IN ('reserved', 'payment_submitted');
  END IF;
  RETURN NEW;
END;
$lima_po_sync$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_sync_preorder_claim_on_order_change ON public.orders;
CREATE TRIGGER trg_sync_preorder_claim_on_order_change
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE PROCEDURE public.sync_preorder_claim_on_order_change();

-- 19D. Block Pre-Order items from bypassing Drop Locks through Standard Cart
CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_customer_id         UUID,
  p_items               JSONB,
  p_discount_code       TEXT DEFAULT NULL,
  p_points_redeemed     INTEGER DEFAULT 0,
  p_shipping_fee        NUMERIC DEFAULT 2000,
  p_customer_name       TEXT DEFAULT NULL,
  p_customer_phone      TEXT DEFAULT NULL,
  p_delivery_address    TEXT DEFAULT NULL,
  p_shipping_zone_id    UUID DEFAULT NULL,
  p_shipping_location   TEXT DEFAULT NULL,
  p_payment_method      TEXT DEFAULT NULL,
  p_payment_reference   TEXT DEFAULT NULL,
  p_payment_receipt_url TEXT DEFAULT NULL
) RETURNS JSONB AS $lima_order$
DECLARE
  v_order_id           UUID;
  v_tracking_number    TEXT;
  v_item               RECORD;
  v_unit_price         NUMERIC;
  v_product_stock      INTEGER;
  v_is_preorder        BOOLEAN;
  v_subtotal           NUMERIC := 0;
  v_discount_val       NUMERIC := 0;
  v_final_total        NUMERIC;
  v_points_rate        NUMERIC := 1;
  v_points_val         NUMERIC := 0;
  v_dc                 RECORD;
  v_earned_points      INTEGER := 0;
  v_effective_redeemed INTEGER := 0;
  v_user_points        INTEGER := 0;
  v_loyalty_enabled    TEXT := 'false';
  v_shipping           NUMERIC := GREATEST(COALESCE(p_shipping_fee, 0), 0);
  v_zone_name          TEXT := p_shipping_location;
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() <> p_customer_id AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized order request.';
  END IF;

  IF COALESCE(p_points_redeemed, 0) < 0 THEN
    RAISE EXCEPTION 'Invalid points amount.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 100 line items.';
  END IF;

  IF LENGTH(COALESCE(p_customer_name, '')) > 150
     OR LENGTH(COALESCE(p_customer_phone, '')) > 40
     OR LENGTH(COALESCE(p_delivery_address, '')) > 500
     OR LENGTH(COALESCE(p_payment_reference, '')) > 200
     OR LENGTH(COALESCE(p_payment_receipt_url, '')) > 400 THEN
    RAISE EXCEPTION 'One or more order fields exceed allowed length.';
  END IF;

  IF p_payment_receipt_url IS NOT NULL AND TRIM(p_payment_receipt_url) <> '' THEN
    IF NOT (
      p_payment_receipt_url LIKE (p_customer_id::text || '/%')
      AND p_payment_receipt_url !~ '\.\.'
    ) THEN
      RAISE EXCEPTION 'Invalid receipt upload path.';
    END IF;
  END IF;

  IF p_shipping_zone_id IS NOT NULL THEN
    SELECT fee, name INTO v_shipping, v_zone_name
    FROM shipping_zones
    WHERE id = p_shipping_zone_id AND active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected shipping location is no longer available.';
    END IF;
  END IF;

  SELECT loyalty_points INTO v_user_points
  FROM profiles WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found.';
  END IF;

  SELECT LOWER(TRIM(COALESCE(value, 'false')))
  INTO v_loyalty_enabled
  FROM site_settings
  WHERE key = 'loyalty_enabled';

  IF v_loyalty_enabled = 'true' AND COALESCE(p_points_redeemed, 0) > 0 THEN
    IF COALESCE(v_user_points, 0) < p_points_redeemed THEN
      RAISE EXCEPTION 'Insufficient loyalty points.';
    END IF;
    SELECT COALESCE(NULLIF(value, '')::numeric, 1) INTO v_points_rate
    FROM site_settings WHERE key = 'points_redemption_rate';
    v_effective_redeemed := p_points_redeemed;
    v_points_val := v_effective_redeemed * COALESCE(v_points_rate, 1);
  ELSE
    v_effective_redeemed := 0;
    v_points_val := 0;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity.';
    END IF;

    SELECT
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END,
      stock_quantity,
      COALESCE(is_preorder, false)
    INTO v_unit_price, v_product_stock, v_is_preorder
    FROM products WHERE id = v_item.id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found.', v_item.id;
    END IF;
    IF v_is_preorder THEN
      RAISE EXCEPTION 'Pre-order products must be claimed directly from the Pre-Orders page.';
    END IF;
    IF v_product_stock < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for product %.', v_item.id;
    END IF;

    v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);

    UPDATE products
    SET
      stock_quantity = stock_quantity - v_item.quantity,
      in_stock = (stock_quantity - v_item.quantity) > 0
    WHERE id = v_item.id;
  END LOOP;

  IF p_discount_code IS NOT NULL AND TRIM(p_discount_code) <> '' THEN
    SELECT * INTO v_dc FROM discount_codes
    WHERE code = UPPER(TRIM(p_discount_code))
      AND active = true
      AND (expires_at IS NULL OR expires_at > now())
      AND (max_uses IS NULL OR uses_count < max_uses)
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Discount code is invalid, expired, or maxed out.';
    END IF;
    IF v_subtotal < COALESCE(v_dc.min_order, 0) THEN
      RAISE EXCEPTION 'Minimum order amount not met for this discount code.';
    END IF;

    IF v_dc.type = 'percentage' THEN
      v_discount_val := v_subtotal * (v_dc.value / 100);
    ELSE
      v_discount_val := v_dc.value;
    END IF;

    UPDATE discount_codes SET uses_count = uses_count + 1 WHERE id = v_dc.id;
  END IF;

  v_final_total := GREATEST(v_subtotal - v_discount_val - v_points_val + v_shipping, 0);

  INSERT INTO orders (
    customer_id, status, total_amount, discount_code,
    points_redeemed, shipping_fee, customer_name, customer_phone,
    delivery_address, shipping_location, payment_method, payment_reference,
    payment_receipt_url, payment_status, whatsapp_sent
  )
  VALUES (
    p_customer_id, 'pending', v_final_total, NULLIF(UPPER(TRIM(p_discount_code)), ''),
    v_effective_redeemed, v_shipping, TRIM(p_customer_name), TRIM(p_customer_phone),
    TRIM(p_delivery_address), v_zone_name, COALESCE(NULLIF(TRIM(p_payment_method), ''), 'Manual Bank Transfer'),
    NULLIF(TRIM(p_payment_reference), ''), NULLIF(TRIM(p_payment_receipt_url), ''),
    'pending_verification', true
  )
  RETURNING id, tracking_number INTO v_order_id, v_tracking_number;

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(id UUID, quantity INTEGER) LOOP
    INSERT INTO order_items (order_id, product_id, quantity, unit_price)
    SELECT
      v_order_id, id, v_item.quantity,
      CASE
        WHEN sale_price IS NOT NULL
          AND sale_price < price
          AND (
            is_flash_sale = false
            OR (
              (flash_sale_starts_at IS NULL OR flash_sale_starts_at <= now())
              AND (flash_sale_ends_at IS NULL OR flash_sale_ends_at > now())
            )
          )
        THEN sale_price
        ELSE price
      END
    FROM products WHERE id = v_item.id;
  END LOOP;

  IF v_loyalty_enabled = 'true' THEN
    IF v_effective_redeemed > 0 THEN
      INSERT INTO loyalty_transactions (user_id, order_id, type, points, description)
      VALUES (p_customer_id, v_order_id, 'redeemed', -v_effective_redeemed, 'Redeemed on Order ' || COALESCE(v_tracking_number, left(v_order_id::text, 8)));

      PERFORM set_config('app.allow_points_update', 'true', true);
      UPDATE profiles
      SET loyalty_points = GREATEST(COALESCE(loyalty_points, 0) - v_effective_redeemed, 0)
      WHERE id = p_customer_id;
    END IF;
    v_earned_points := 0;
  ELSE
    v_earned_points := 0;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'tracking_number', v_tracking_number,
    'total_amount', v_final_total,
    'shipping_fee', v_shipping,
    'shipping_location', v_zone_name,
    'earned_points', v_earned_points
  );
END;
$lima_order$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_secure(UUID, JSONB, TEXT, INTEGER, NUMERIC, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- 20. COMPLETE SCHEMA & COLUMN AUDIT REPAIR (SAFE RE-RUN)
-- Guarantees EVERY table, column, FK, trigger, RLS policy,
-- storage bucket & realtime table required by the platform exists.
-- Fixes: orders.shipping_fee missing, order_items.product_name,
-- profiles.email backfill, admin_activity_log->profiles FK,
-- contact_messages/newsletter/categories/storage policies.
-- ============================================================

-- 20A. ORDERS & ORDER_ITEMS (Fixes shipping_fee & all order columns)
CREATE TABLE IF NOT EXISTS public.orders (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id           uuid        REFERENCES auth.users(id),
  status                text        NOT NULL DEFAULT 'pending',
  total_amount          numeric     NOT NULL DEFAULT 0,
  discount_code         text,
  shipping_fee          numeric     NOT NULL DEFAULT 0,
  shipping_zone_id      uuid,
  shipping_location     text,
  points_redeemed       integer     NOT NULL DEFAULT 0,
  payment_method        text        DEFAULT 'Manual Bank Transfer',
  payment_status        text        DEFAULT 'pending_verification',
  payment_reference     text,
  payment_receipt_url   text,
  customer_name         text,
  customer_phone        text,
  delivery_address      text,
  whatsapp_sent         boolean     NOT NULL DEFAULT false,
  admin_note            text,
  is_preorder           boolean     NOT NULL DEFAULT false,
  preorder_release_date date,
  created_at            timestamptz DEFAULT now(),
  updated_at            timestamptz DEFAULT now()
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_code         text,
  ADD COLUMN IF NOT EXISTS shipping_fee          numeric     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_zone_id      uuid,
  ADD COLUMN IF NOT EXISTS shipping_location     text,
  ADD COLUMN IF NOT EXISTS points_redeemed       integer     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_method        text        DEFAULT 'Manual Bank Transfer',
  ADD COLUMN IF NOT EXISTS payment_status        text        DEFAULT 'pending_verification',
  ADD COLUMN IF NOT EXISTS payment_reference     text,
  ADD COLUMN IF NOT EXISTS payment_receipt_url   text,
  ADD COLUMN IF NOT EXISTS customer_name         text,
  ADD COLUMN IF NOT EXISTS customer_phone        text,
  ADD COLUMN IF NOT EXISTS delivery_address      text,
  ADD COLUMN IF NOT EXISTS whatsapp_sent         boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_note            text,
  ADD COLUMN IF NOT EXISTS is_preorder           boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preorder_release_date date,
  ADD COLUMN IF NOT EXISTS created_at            timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at            timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders (customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at  ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_is_preorder ON public.orders (is_preorder);

CREATE TABLE IF NOT EXISTS public.order_items (
  id           uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid    REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id   uuid    REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text,
  quantity     integer NOT NULL,
  unit_price   numeric NOT NULL
);

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS product_name text;

ALTER TABLE public.order_items DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;
ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

-- 20B. PRODUCTS, PRODUCT IMAGES, CATEGORIES & PROFILES
CREATE TABLE IF NOT EXISTS public.products (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  text        NOT NULL,
  price                 numeric     NOT NULL DEFAULT 0,
  sale_price            numeric,
  description           text,
  category              text        NOT NULL DEFAULT 'General',
  image_url             text,
  rating                numeric     DEFAULT 5,
  review_count          integer     DEFAULT 0,
  in_stock              boolean     DEFAULT true,
  stock_quantity        integer     DEFAULT 10,
  tags                  text[]      DEFAULT '{}',
  is_flash_sale         boolean     DEFAULT false,
  flash_sale_starts_at  timestamptz,
  flash_sale_ends_at    timestamptz,
  is_preorder           boolean     NOT NULL DEFAULT false,
  preorder_release_date date,
  preorder_starts_at    timestamptz,
  preorder_max_per_user integer     NOT NULL DEFAULT 1,
  created_at            timestamptz DEFAULT now()
);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sale_price            numeric,
  ADD COLUMN IF NOT EXISTS description           text,
  ADD COLUMN IF NOT EXISTS image_url             text,
  ADD COLUMN IF NOT EXISTS rating                numeric     DEFAULT 5,
  ADD COLUMN IF NOT EXISTS review_count          integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS in_stock              boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS stock_quantity        integer     DEFAULT 10,
  ADD COLUMN IF NOT EXISTS tags                  text[]      DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_flash_sale         boolean     DEFAULT false,
  ADD COLUMN IF NOT EXISTS flash_sale_starts_at  timestamptz,
  ADD COLUMN IF NOT EXISTS flash_sale_ends_at    timestamptz,
  ADD COLUMN IF NOT EXISTS is_preorder           boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preorder_release_date date,
  ADD COLUMN IF NOT EXISTS preorder_starts_at    timestamptz,
  ADD COLUMN IF NOT EXISTS preorder_max_per_user integer     NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS created_at            timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_products_preorder ON public.products (is_preorder) WHERE is_preorder = true;
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category);

CREATE TABLE IF NOT EXISTS public.product_images (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        REFERENCES public.products(id) ON DELETE CASCADE,
  url        text        NOT NULL,
  is_primary boolean     DEFAULT false,
  sort_order integer     DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS is_primary boolean     DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS public.categories (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text        UNIQUE NOT NULL,
  slug       text        UNIQUE NOT NULL,
  icon       text,
  sort_order integer     DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS icon       text,
  ADD COLUMN IF NOT EXISTS sort_order integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
  ('Electronics',    'electronics',  'Laptop',      1),
  ('Wearables',      'wearables',    'Watch',       2),
  ('Home & Kitchen', 'home-kitchen', 'Home',        3),
  ('Sports',         'sports',       'Dumbbell',    4),
  ('Accessories',    'accessories',  'ShoppingBag', 5),
  ('Home & Office',  'home-office',  'Lightbulb',   6),
  ('Stationery',     'stationery',   'BookOpen',    7)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.profiles (
  id             uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email          text,
  full_name      text,
  phone          text,
  address        text,
  avatar_url     text,
  loyalty_points integer     DEFAULT 0,
  created_at     timestamptz DEFAULT now(),
  updated_at     timestamptz DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email          text,
  ADD COLUMN IF NOT EXISTS full_name      text,
  ADD COLUMN IF NOT EXISTS phone          text,
  ADD COLUMN IF NOT EXISTS address        text,
  ADD COLUMN IF NOT EXISTS avatar_url     text,
  ADD COLUMN IF NOT EXISTS loyalty_points integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at     timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at     timestamptz DEFAULT now();

INSERT INTO public.profiles (id, email, full_name, loyalty_points)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(COALESCE(u.email, ''), '@', 1)),
  0
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET
  email = COALESCE(public.profiles.email, EXCLUDED.email);

-- 20C. REVIEWS, DISCOUNTS, SHIPPING ZONES, PAYMENT METHODS & SITE SETTINGS
CREATE TABLE IF NOT EXISTS public.reviews (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid        REFERENCES public.products(id) ON DELETE CASCADE,
  customer_id   uuid        REFERENCES auth.users(id),
  customer_name text,
  rating        integer     NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body          text        NOT NULL,
  status        text        NOT NULL DEFAULT 'pending',
  show_on_home  boolean     NOT NULL DEFAULT false,
  reviewed_at   timestamptz,
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE public.reviews ALTER COLUMN product_id DROP NOT NULL;
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS status        text        NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS show_on_home  boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reviewed_at   timestamptz,
  ADD COLUMN IF NOT EXISTS created_at    timestamptz DEFAULT now();

DO $lima_rev_chk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_status_check') THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_status_check CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $lima_rev_chk$;

CREATE TABLE IF NOT EXISTS public.discount_codes (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  code       text        UNIQUE NOT NULL,
  type       text        NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value      numeric     NOT NULL,
  min_order  numeric     DEFAULT 0,
  max_uses   integer,
  uses_count integer     DEFAULT 0,
  active     boolean     DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.discount_codes
  ADD COLUMN IF NOT EXISTS min_order  numeric     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_uses   integer,
  ADD COLUMN IF NOT EXISTS uses_count integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active     boolean     DEFAULT true,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text        UNIQUE NOT NULL,
  fee            numeric     NOT NULL DEFAULT 0,
  estimated_days text        DEFAULT '1-3 business days',
  is_default     boolean     DEFAULT false,
  active         boolean     DEFAULT true,
  sort_order     integer     DEFAULT 0,
  created_at     timestamptz DEFAULT now()
);

ALTER TABLE public.shipping_zones
  ADD COLUMN IF NOT EXISTS estimated_days text    DEFAULT '1-3 business days',
  ADD COLUMN IF NOT EXISTS is_default     boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS active         boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order     integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at     timestamptz DEFAULT now();

INSERT INTO public.shipping_zones (name, fee, estimated_days, is_default, active, sort_order) VALUES
  ('Berger',                         1000, 'Same day delivery', true,  true, 1),
  ('Other Locations (Outside Berger)', 2500, '1-3 business days', false, true, 2)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text        UNIQUE NOT NULL,
  type           text        NOT NULL DEFAULT 'bank_transfer' CHECK (type IN ('bank_transfer', 'cash_on_delivery', 'mobile_money', 'other')),
  bank_name      text,
  account_name   text,
  account_number text,
  instructions   text,
  active         boolean     DEFAULT true,
  is_default     boolean     DEFAULT false,
  sort_order     integer     DEFAULT 0,
  created_at     timestamptz DEFAULT now()
);

ALTER TABLE public.payment_methods
  ADD COLUMN IF NOT EXISTS bank_name      text,
  ADD COLUMN IF NOT EXISTS account_name   text,
  ADD COLUMN IF NOT EXISTS account_number text,
  ADD COLUMN IF NOT EXISTS instructions   text,
  ADD COLUMN IF NOT EXISTS active         boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_default     boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order     integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at     timestamptz DEFAULT now();

INSERT INTO public.payment_methods (name, type, bank_name, account_name, account_number, instructions, active, is_default, sort_order) VALUES
  ('Manual Bank Transfer',          'bank_transfer',    'Enter Bank Name in Admin', 'Lima Essential Variety Store', '0000000000', 'Transfer your exact order total, enter your transfer reference or sender name, and confirm via WhatsApp.', true, true,  1),
  ('Cash on Delivery (Berger Only)', 'cash_on_delivery', NULL,                       NULL,                         NULL,         'Pay cash on delivery within Berger.',                                                                        true, false, 2)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.site_settings (
  key   text PRIMARY KEY,
  value text
);

INSERT INTO public.site_settings (key, value) VALUES
  ('loyalty_enabled',        'false'),
  ('points_redemption_rate', '1'),
  ('shipping_fee',           '1000'),
  ('admin_email',            'olanrewajuhamilot@gmail.com'),
  ('contact_address',        'Berger')
ON CONFLICT (key) DO NOTHING;

-- 20D. SUPPORT, LOGS, REFUNDS & PRE-ORDER CLAIMS TABLES
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text        NOT NULL,
  email            text,
  phone            text,
  subject          text,
  message          text        NOT NULL,
  is_read          boolean     DEFAULT false,
  admin_reply_note text,
  created_at       timestamptz DEFAULT now(),
  updated_at       timestamptz DEFAULT now()
);

ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS email            text,
  ADD COLUMN IF NOT EXISTS phone            text,
  ADD COLUMN IF NOT EXISTS subject          text,
  ADD COLUMN IF NOT EXISTS is_read          boolean     DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_reply_note text,
  ADD COLUMN IF NOT EXISTS created_at       timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at       timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text        UNIQUE NOT NULL,
  subscribed_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text        NOT NULL,
  message    text        NOT NULL,
  type       text        DEFAULT 'info',
  is_read    boolean     DEFAULT false,
  link       text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS type       text        DEFAULT 'info',
  ADD COLUMN IF NOT EXISTS is_read    boolean     DEFAULT false,
  ADD COLUMN IF NOT EXISTS link       text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id    uuid        REFERENCES public.orders(id) ON DELETE SET NULL,
  type        text        NOT NULL CHECK (type IN ('earned', 'redeemed', 'expired')),
  points      integer     NOT NULL,
  description text,
  earned_at   timestamptz DEFAULT now(),
  expires_at  timestamptz DEFAULT (now() + INTERVAL '12 months'),
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE public.loyalty_transactions
  ADD COLUMN IF NOT EXISTS order_id    uuid        REFERENCES public.orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS earned_at   timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS expires_at  timestamptz DEFAULT (now() + INTERVAL '12 months'),
  ADD COLUMN IF NOT EXISTS created_at  timestamptz DEFAULT now();

UPDATE public.loyalty_transactions SET created_at = COALESCE(created_at, earned_at, now()) WHERE created_at IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_activity_log (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id   uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  action     text        NOT NULL,
  entity     text,
  entity_id  text,
  details    jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.admin_activity_log
  ADD COLUMN IF NOT EXISTS entity     text,
  ADD COLUMN IF NOT EXISTS entity_id  text,
  ADD COLUMN IF NOT EXISTS details    jsonb,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.admin_activity_log DROP CONSTRAINT IF EXISTS admin_activity_log_admin_profile_fkey;
ALTER TABLE public.admin_activity_log
  ADD CONSTRAINT admin_activity_log_admin_profile_fkey
  FOREIGN KEY (admin_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.refund_requests (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              uuid        NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id           uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason_type           text        NOT NULL,
  resolution_preference text        NOT NULL DEFAULT 'refund',
  details               text        NOT NULL,
  evidence_url          text,
  bank_name             text,
  account_number        text,
  account_name          text,
  requested_amount      numeric     NOT NULL DEFAULT 0,
  approved_amount       numeric,
  status                text        NOT NULL DEFAULT 'pending',
  refund_reference      text,
  admin_note            text,
  reviewed_by           uuid        REFERENCES auth.users(id),
  reviewed_at           timestamptz,
  refunded_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.preorder_claims (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid        NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id    uuid        NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quantity    integer     NOT NULL DEFAULT 1,
  unit_price  numeric     NOT NULL DEFAULT 0,
  claim_rank  integer     NOT NULL DEFAULT 1,
  claimed_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at  timestamptz NOT NULL,
  status      text        NOT NULL DEFAULT 'reserved',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- 20E. TRIGGER FUNCTIONS (NEW USER, ORDER ITEM NAME SNAPSHOT, ORDER INTEGRITY)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $lima_new_user$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, loyalty_points)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    0
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(public.profiles.email, EXCLUDED.email);
  RETURN new;
END;
$lima_new_user$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

CREATE OR REPLACE FUNCTION public.snapshot_order_item_name()
RETURNS trigger AS $lima_item_name$
BEGIN
  IF (NEW.product_name IS NULL OR TRIM(NEW.product_name) = '') AND NEW.product_id IS NOT NULL THEN
    SELECT name INTO NEW.product_name FROM public.products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$lima_item_name$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_snapshot_order_item_name ON public.order_items;
CREATE TRIGGER trg_snapshot_order_item_name
  BEFORE INSERT ON public.order_items
  FOR EACH ROW EXECUTE PROCEDURE public.snapshot_order_item_name();

CREATE OR REPLACE FUNCTION public.protect_order_integrity()
RETURNS trigger AS $lima_protect_order$
BEGIN
  NEW.updated_at := now();

  IF public.is_admin()
     OR current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR COALESCE(current_setting('app.allow_order_mutation', true), '') = 'true' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.discount_code IS DISTINCT FROM OLD.discount_code
     OR NEW.points_redeemed IS DISTINCT FROM OLD.points_redeemed
     OR NEW.shipping_fee IS DISTINCT FROM OLD.shipping_fee
     OR NEW.shipping_location IS DISTINCT FROM OLD.shipping_location
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
     OR NEW.payment_receipt_url IS DISTINCT FROM OLD.payment_receipt_url
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.admin_note IS DISTINCT FROM OLD.admin_note THEN
    RAISE EXCEPTION 'Protected order fields cannot be modified.';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status = 'pending' AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'Only pending orders can be cancelled.';
    END IF;
  END IF;

  RETURN NEW;
END;
$lima_protect_order$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_order_integrity ON public.orders;
CREATE TRIGGER trg_protect_order_integrity
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE PROCEDURE public.protect_order_integrity();

-- 20F. ENABLE RLS & CLEAN POLICIES ON ALL 18 TABLES
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_codes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_transactions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_log     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_requests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preorder_claims        ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_self_read"   ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_insert" ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_all"   ON public.profiles;
CREATE POLICY "profiles_self_read"   ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_self_insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_admin_all"   ON public.profiles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Products
DROP POLICY IF EXISTS "products_public_read"  ON public.products;
DROP POLICY IF EXISTS "products_admin_write"  ON public.products;
DROP POLICY IF EXISTS "products_admin_all"    ON public.products;
CREATE POLICY "products_public_read" ON public.products FOR SELECT USING (true);
CREATE POLICY "products_admin_all"   ON public.products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Product images
DROP POLICY IF EXISTS "product_images_public_read" ON public.product_images;
DROP POLICY IF EXISTS "product_images_admin_write" ON public.product_images;
DROP POLICY IF EXISTS "product_images_admin_all"   ON public.product_images;
CREATE POLICY "product_images_public_read" ON public.product_images FOR SELECT USING (true);
CREATE POLICY "product_images_admin_all"   ON public.product_images FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Categories
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_all"   ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_all"   ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Orders
DROP POLICY IF EXISTS "orders_customer_read"   ON public.orders;
DROP POLICY IF EXISTS "orders_customer_insert" ON public.orders;
DROP POLICY IF EXISTS "orders_customer_update" ON public.orders;
DROP POLICY IF EXISTS "orders_admin_all"       ON public.orders;
CREATE POLICY "orders_customer_read"   ON public.orders FOR SELECT USING (auth.uid() = customer_id);
CREATE POLICY "orders_customer_insert" ON public.orders FOR INSERT WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "orders_customer_update" ON public.orders FOR UPDATE USING (auth.uid() = customer_id AND status = 'pending') WITH CHECK (auth.uid() = customer_id AND status = 'cancelled');
CREATE POLICY "orders_admin_all"       ON public.orders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Order items
DROP POLICY IF EXISTS "order_items_customer_read"   ON public.order_items;
DROP POLICY IF EXISTS "order_items_customer_insert" ON public.order_items;
DROP POLICY IF EXISTS "order_items_admin_all"       ON public.order_items;
CREATE POLICY "order_items_customer_read" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.customer_id = auth.uid())
);
CREATE POLICY "order_items_customer_insert" ON public.order_items FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.customer_id = auth.uid())
);
CREATE POLICY "order_items_admin_all" ON public.order_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reviews
DROP POLICY IF EXISTS "reviews_public_read" ON public.reviews;
DROP POLICY IF EXISTS "reviews_auth_insert" ON public.reviews;
DROP POLICY IF EXISTS "reviews_admin_all"   ON public.reviews;
CREATE POLICY "reviews_public_read" ON public.reviews FOR SELECT USING (status = 'approved' OR auth.uid() = customer_id OR public.is_admin());
CREATE POLICY "reviews_auth_insert" ON public.reviews FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND (customer_id IS NULL OR customer_id = auth.uid()));
CREATE POLICY "reviews_admin_all"   ON public.reviews FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Discount codes, Shipping zones, Payment methods & Site settings
DROP POLICY IF EXISTS "discount_codes_auth_read" ON public.discount_codes;
DROP POLICY IF EXISTS "discount_codes_admin_all" ON public.discount_codes;
CREATE POLICY "discount_codes_auth_read" ON public.discount_codes FOR SELECT USING (auth.uid() IS NOT NULL AND active = true);
CREATE POLICY "discount_codes_admin_all" ON public.discount_codes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "shipping_zones_public_read" ON public.shipping_zones;
DROP POLICY IF EXISTS "shipping_zones_admin_all"   ON public.shipping_zones;
CREATE POLICY "shipping_zones_public_read" ON public.shipping_zones FOR SELECT USING (true);
CREATE POLICY "shipping_zones_admin_all"   ON public.shipping_zones FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "payment_methods_public_read" ON public.payment_methods;
DROP POLICY IF EXISTS "payment_methods_admin_all"   ON public.payment_methods;
CREATE POLICY "payment_methods_public_read" ON public.payment_methods FOR SELECT USING (true);
CREATE POLICY "payment_methods_admin_all"   ON public.payment_methods FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
DROP POLICY IF EXISTS "site_settings_admin_all"   ON public.site_settings;
CREATE POLICY "site_settings_public_read" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "site_settings_admin_all"   ON public.site_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Contact messages & Newsletter
DROP POLICY IF EXISTS "contact_messages_insert"    ON public.contact_messages;
DROP POLICY IF EXISTS "contact_messages_admin_all" ON public.contact_messages;
CREATE POLICY "contact_messages_insert"    ON public.contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_messages_admin_all" ON public.contact_messages FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "newsletter_insert"     ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_admin_read" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_admin_all"  ON public.newsletter_subscribers;
CREATE POLICY "newsletter_insert"    ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY "newsletter_admin_all" ON public.newsletter_subscribers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Notifications, Loyalty, Admin logs, Refunds & Pre-order claims
DROP POLICY IF EXISTS "notifications_self_read"   ON public.notifications;
DROP POLICY IF EXISTS "notifications_self_update" ON public.notifications;
DROP POLICY IF EXISTS "notifications_admin_all"   ON public.notifications;
CREATE POLICY "notifications_self_read"   ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_self_update" ON public.notifications FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notifications_admin_all"   ON public.notifications FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "loyalty_self_read" ON public.loyalty_transactions;
DROP POLICY IF EXISTS "loyalty_admin_all" ON public.loyalty_transactions;
CREATE POLICY "loyalty_self_read" ON public.loyalty_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "loyalty_admin_all" ON public.loyalty_transactions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_logs_admin_all" ON public.admin_activity_log;
CREATE POLICY "admin_logs_admin_all" ON public.admin_activity_log FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "refund_requests_customer_read" ON public.refund_requests;
DROP POLICY IF EXISTS "refund_requests_admin_all"     ON public.refund_requests;
CREATE POLICY "refund_requests_customer_read" ON public.refund_requests FOR SELECT USING (auth.uid() = customer_id);
CREATE POLICY "refund_requests_admin_all"     ON public.refund_requests FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "preorder_claims_customer_read" ON public.preorder_claims;
DROP POLICY IF EXISTS "preorder_claims_admin_all"     ON public.preorder_claims;
CREATE POLICY "preorder_claims_customer_read" ON public.preorder_claims FOR SELECT USING (auth.uid() = customer_id);
CREATE POLICY "preorder_claims_admin_all"     ON public.preorder_claims FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 20G. STORAGE BUCKETS, REALTIME PUBLICATION & SCHEMA RELOAD
INSERT INTO storage.buckets (id, name, public) VALUES
  ('product-images',   'product-images',   true),
  ('site-assets',      'site-assets',      true),
  ('avatars',          'avatars',          true),
  ('payment-receipts', 'payment-receipts', false),
  ('return-evidence',  'return-evidence',  false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "product_images_public_read_storage" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_upload"        ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_update"        ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_delete"        ON storage.objects;
CREATE POLICY "product_images_public_read_storage" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "product_images_admin_upload"        ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "product_images_admin_update"        ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'product-images' AND public.is_admin()) WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "product_images_admin_delete"        ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "site_assets_public_read" ON storage.objects;
DROP POLICY IF EXISTS "site_assets_admin_all"   ON storage.objects;
CREATE POLICY "site_assets_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'site-assets');
CREATE POLICY "site_assets_admin_all"   ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'site-assets' AND public.is_admin()) WITH CHECK (bucket_id = 'site-assets' AND public.is_admin());

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_upload" ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_update" ON storage.objects;
DROP POLICY IF EXISTS "avatars_self_delete" ON storage.objects;
CREATE POLICY "avatars_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "avatars_self_upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "avatars_self_update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "avatars_self_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "receipts_self_upload" ON storage.objects;
DROP POLICY IF EXISTS "receipts_owner_read"  ON storage.objects;
DROP POLICY IF EXISTS "receipts_admin_del"   ON storage.objects;
CREATE POLICY "receipts_self_upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'payment-receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "receipts_owner_read"  ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'payment-receipts' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin()));
CREATE POLICY "receipts_admin_del"   ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'payment-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "return_evidence_self_upload" ON storage.objects;
DROP POLICY IF EXISTS "return_evidence_owner_read"  ON storage.objects;
DROP POLICY IF EXISTS "return_evidence_admin_all"   ON storage.objects;
CREATE POLICY "return_evidence_self_upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'return-evidence' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "return_evidence_owner_read"  ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'return-evidence' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin()));
CREATE POLICY "return_evidence_admin_all"   ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'return-evidence' AND public.is_admin()) WITH CHECK (bucket_id = 'return-evidence' AND public.is_admin());

DO $lima_rt20$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY['products','categories','site_settings','shipping_zones','payment_methods','notifications','orders','reviews'];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
    END IF;
  END LOOP;
EXCEPTION WHEN OTHERS THEN NULL;
END $lima_rt20$;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- 21. STORE-BRANDED TRACKING NUMBERS (LI + STRICTLY 4 DIGITS)
-- Example: LI4829 (No hashtag, automatic on every order)
-- ============================================================

-- 21A. Ensure tracking_number & updated_at columns + unique index
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_number
  ON public.orders (tracking_number)
  WHERE tracking_number IS NOT NULL;

-- 21B. 4-digit generator + BEFORE INSERT trigger
CREATE OR REPLACE FUNCTION public.generate_lima_tracking_number()
RETURNS text AS $lima_gen_trk$
DECLARE
  v_code  text;
  v_tries integer := 0;
BEGIN
  LOOP
    v_tries := v_tries + 1;
    IF v_tries <= 100 THEN
      v_code := 'LI' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    ELSE
      v_code := 'LI' || lpad(floor(random() * 10000)::int::text, 4, '0');
    END IF;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE tracking_number = v_code);
    IF v_tries >= 500 THEN
      RAISE EXCEPTION 'Unable to allocate unique 4-digit tracking code.';
    END IF;
  END LOOP;
  RETURN v_code;
END;
$lima_gen_trk$ LANGUAGE plpgsql VOLATILE SET search_path = public;

CREATE OR REPLACE FUNCTION public.set_order_tracking_number()
RETURNS trigger AS $lima_set_trk$
BEGIN
  IF NEW.tracking_number IS NULL OR UPPER(TRIM(NEW.tracking_number)) !~ '^LI[0-9]{4}$' THEN
    NEW.tracking_number := public.generate_lima_tracking_number();
  ELSE
    NEW.tracking_number := UPPER(TRIM(NEW.tracking_number));
  END IF;
  RETURN NEW;
END;
$lima_set_trk$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_set_order_tracking_number ON public.orders;
CREATE TRIGGER trg_set_order_tracking_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE PROCEDURE public.set_order_tracking_number();

-- 21C. Protect tracking_number from customer edits + backfill 4-digit LI codes
CREATE OR REPLACE FUNCTION public.protect_order_integrity()
RETURNS trigger AS $lima_protect_order$
BEGIN
  NEW.updated_at := now();

  IF public.is_admin()
     OR current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR COALESCE(current_setting('app.allow_order_mutation', true), '') = 'true' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.tracking_number IS DISTINCT FROM OLD.tracking_number
     OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.discount_code IS DISTINCT FROM OLD.discount_code
     OR NEW.points_redeemed IS DISTINCT FROM OLD.points_redeemed
     OR NEW.shipping_fee IS DISTINCT FROM OLD.shipping_fee
     OR NEW.shipping_location IS DISTINCT FROM OLD.shipping_location
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
     OR NEW.payment_receipt_url IS DISTINCT FROM OLD.payment_receipt_url
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.admin_note IS DISTINCT FROM OLD.admin_note THEN
    RAISE EXCEPTION 'Protected order fields cannot be modified.';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status = 'pending' AND NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'Only pending orders can be cancelled.';
    END IF;
  END IF;

  RETURN NEW;
END;
$lima_protect_order$ LANGUAGE plpgsql SET search_path = public;

UPDATE public.orders
SET tracking_number = public.generate_lima_tracking_number()
WHERE tracking_number IS NULL OR tracking_number !~ '^LI[0-9]{4}$';

-- 21D. Update Public Order Tracking RPCs for LI + 4 digits
DROP FUNCTION IF EXISTS public.track_order_public(uuid);
CREATE OR REPLACE FUNCTION public.track_order_public(p_order_id uuid)
RETURNS TABLE (
  id                uuid,
  tracking_number   text,
  status            text,
  payment_status    text,
  shipping_location text,
  created_at        timestamptz
) AS $lima_trk_pub$
BEGIN
  RETURN QUERY
  SELECT o.id, o.tracking_number, o.status, o.payment_status, o.shipping_location, o.created_at
  FROM public.orders o
  WHERE o.id = p_order_id;
END;
$lima_trk_pub$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;
GRANT EXECUTE ON FUNCTION public.track_order_public(uuid) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.track_order_by_ref(text);
CREATE OR REPLACE FUNCTION public.track_order_by_ref(p_ref text)
RETURNS TABLE (
  id                uuid,
  tracking_number   text,
  status            text,
  payment_status    text,
  shipping_location text,
  created_at        timestamptz
) AS $lima_trk_ref$
DECLARE
  v_raw      text;
  v_li_clean text;
  v_hex      text;
BEGIN
  v_raw := TRIM(COALESCE(p_ref, ''));
  v_li_clean := UPPER(REGEXP_REPLACE(v_raw, '[\s#-]+', '', 'g'));

  IF v_li_clean ~ '^LI[0-9]{4}$' THEN
    RETURN QUERY
    SELECT o.id, o.tracking_number, o.status, o.payment_status, o.shipping_location, o.created_at
    FROM public.orders o
    WHERE UPPER(o.tracking_number) = v_li_clean
    LIMIT 1;
    RETURN;
  END IF;

  v_hex := LOWER(TRIM(REGEXP_REPLACE(v_raw, '^(ord[-\s]?|#|\s)+', '', 'i')));

  IF v_hex ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN QUERY
    SELECT o.id, o.tracking_number, o.status, o.payment_status, o.shipping_location, o.created_at
    FROM public.orders o
    WHERE o.id = v_hex::uuid
    LIMIT 1;
    RETURN;
  ELSIF v_hex ~ '^[0-9a-f]{8,}$' THEN
    RETURN QUERY
    SELECT o.id, o.tracking_number, o.status, o.payment_status, o.shipping_location, o.created_at
    FROM public.orders o
    WHERE LOWER(o.id::text) LIKE v_hex || '%'
    ORDER BY o.created_at DESC
    LIMIT 1;
    RETURN;
  END IF;

  RETURN;
END;
$lima_trk_ref$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;
GRANT EXECUTE ON FUNCTION public.track_order_by_ref(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';





