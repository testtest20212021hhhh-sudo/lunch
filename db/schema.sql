-- ============================================================
-- 堅樂快送・資料庫結構（PostgreSQL）
-- 部署時把整份內容貼到 Supabase / Neon / Vercel Postgres
-- 的「SQL Editor」按 Run 即可，無需使用終端機。
-- 與 src/db/schema.ts（Drizzle ORM）完全一致。
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id               text PRIMARY KEY,
  email            text NOT NULL,
  password_hash    text NOT NULL,
  name             text NOT NULL,
  class_name       text NOT NULL,
  class_number     integer NOT NULL,
  role             text NOT NULL DEFAULT 'CUSTOMER',
  wallet_balance   numeric(10,2) NOT NULL DEFAULT 0.00,
  is_gold_member   boolean NOT NULL DEFAULT false,
  gold_expires_at  timestamptz,
  banned_until     timestamptz,
  ban_reason       text,
  is_active_runner boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);

CREATE TABLE IF NOT EXISTS user_coupons (
  id                   text PRIMARY KEY,
  user_id              text NOT NULL REFERENCES users(id),
  coupon_type          text NOT NULL,
  discount_amount      numeric(10,2) NOT NULL,
  min_spend            numeric(10,2) NOT NULL DEFAULT 0,
  restricted_restaurant text,
  status               text NOT NULL DEFAULT 'AVAILABLE',
  issued_reason        text,
  used_order_id        text,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_coupons_id_idx ON user_coupons (id);

CREATE TABLE IF NOT EXISTS class_promo_codes (
  id              text PRIMARY KEY,
  code            text NOT NULL,
  class_name      text NOT NULL,
  creator_user_id text NOT NULL REFERENCES users(id),
  valid_date      date NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS class_promo_codes_code_idx ON class_promo_codes (code);

CREATE TABLE IF NOT EXISTS orders (
  id                     text PRIMARY KEY,
  order_number           text NOT NULL,
  user_id                text NOT NULL REFERENCES users(id),
  runner_id              text REFERENCES users(id),
  restaurant_type        text NOT NULL,
  items_snapshot         text NOT NULL DEFAULT '[]',
  items_subtotal         numeric(10,2) NOT NULL,
  actual_store_price     numeric(10,2),
  delivery_fee           numeric(10,2) NOT NULL DEFAULT 3.00,
  platform_fee           numeric(10,2) NOT NULL DEFAULT 0.00,
  platform_fee_waived    boolean NOT NULL DEFAULT false,
  wallet_applied         numeric(10,2) NOT NULL DEFAULT 0.00,
  applied_coupon_id      text,
  applied_promo_code     text,
  total_payable          numeric(10,2) NOT NULL,
  payment_method         text NOT NULL,
  payment_proof_url      text,
  octopus_memo_tagged    boolean NOT NULL DEFAULT false,
  cash_collected         boolean NOT NULL DEFAULT false,
  status                 text NOT NULL DEFAULT 'PENDING_PAYMENT',
  cancel_reason          text,
  refund_due_at          timestamptz,
  refunded_at            timestamptz,
  price_subsidy          numeric(10,2) NOT NULL DEFAULT 0.00,
  note                   text,
  picked_up_at           timestamptz,
  estimated_delivery_at  timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS orders_number_idx ON orders (order_number);

CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS settings_key_idx ON settings (key);

-- 預設營運參數（香港時間 UTC+8）
INSERT INTO settings (key, value) VALUES
  ('marquee', '堅樂快送・午膳代購開始接受預訂　★　支付寶須於 07:30 前完成轉帳並上載截圖　★　現金／八達通請於第二個小息結束前親臨 404 室繳付　★　金會員 $100 享 $170 優惠券禮包　★　同班拼單運費低至 $2'),
  ('delivery_fee', '3.00'),
  ('promo_delivery_fee', '2.00'),
  ('platform_fee', '1.00'),
  ('platform_waive_rate', '90'),
  ('eta_minutes', '10'),
  ('break2_end', '11:15'),
  ('alipay_cutoff', '07:30'),
  ('refund_time', '16:30'),
  ('order_counter', '18')
ON CONFLICT (key) DO NOTHING;
