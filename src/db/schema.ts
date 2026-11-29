import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    className: text("class_name").notNull(),
    classNumber: integer("class_number").notNull(),
    role: text("role").notNull().default("CUSTOMER"), // CUSTOMER | RUNNER | ADMIN
    walletBalance: numeric("wallet_balance", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    isGoldMember: boolean("is_gold_member").notNull().default(false),
    goldExpiresAt: timestamp("gold_expires_at", { withTimezone: true }),
    bannedUntil: timestamp("banned_until", { withTimezone: true }),
    banReason: text("ban_reason"),
    is_active_runner: boolean("is_active_runner").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const userCoupons = pgTable(
  "user_coupons",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    couponType: text("coupon_type").notNull(),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull(),
    minSpend: numeric("min_spend", { precision: 10, scale: 2 }).notNull().default("0"),
    restrictedRestaurant: text("restricted_restaurant"),
    status: text("status").notNull().default("AVAILABLE"), // AVAILABLE | USED | CONFISCATED
    issuedReason: text("issued_reason"),
    usedOrderId: text("used_order_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_coupons_id_idx").on(t.id)]
);

export const classPromoCodes = pgTable(
  "class_promo_codes",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    className: text("class_name").notNull(),
    creatorUserId: text("creator_user_id")
      .notNull()
      .references(() => users.id),
    validDate: date("valid_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("class_promo_codes_code_idx").on(t.code)]
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    runnerId: text("runner_id").references(() => users.id),
    restaurantType: text("restaurant_type").notNull(), // SIUMEI | THAI | TWODISH
    itemsSnapshot: text("items_snapshot").notNull().default("[]"),
    itemsSubtotal: numeric("items_subtotal", { precision: 10, scale: 2 }).notNull(),
    actualStorePrice: numeric("actual_store_price", { precision: 10, scale: 2 }),
    deliveryFee: numeric("delivery_fee", { precision: 10, scale: 2 }).notNull().default("3.00"),
    platformFee: numeric("platform_fee", { precision: 10, scale: 2 }).notNull().default("0.00"),
    platformFeeWaived: boolean("platform_fee_waived").notNull().default(false),
    walletApplied: numeric("wallet_applied", { precision: 10, scale: 2 }).notNull().default("0.00"),
    appliedCouponId: text("applied_coupon_id"),
    appliedPromoCode: text("applied_promo_code"),
    totalPayable: numeric("total_payable", { precision: 10, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").notNull(), // ALIPAY | CASH | OCTOPUS
    paymentProofUrl: text("payment_proof_url"),
    octopusMemoTagged: boolean("octopus_memo_tagged").notNull().default(false),
    cashCollected: boolean("cash_collected").notNull().default(false),
    status: text("status").notNull().default("PENDING_PAYMENT"),
    cancelReason: text("cancel_reason"),
    refundDueAt: timestamp("refund_due_at", { withTimezone: true }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    priceSubsidy: numeric("price_subsidy", { precision: 10, scale: 2 }).notNull().default("0.00"),
    note: text("note"),
    pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
    estimatedDeliveryAt: timestamp("estimated_delivery_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("orders_number_idx").on(t.orderNumber)]
);

export const settings = pgTable(
  "settings",
  {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("settings_key_idx").on(t.key)]
);
