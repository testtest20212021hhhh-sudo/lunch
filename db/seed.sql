-- ============================================================
-- 堅樂快送・示範資料（可選）
-- 貼到 SQL Editor 執行後即可用下列戶口登入：
--   管理員   admin@jianle.hk   / admin123
--   派送員   runner@jianle.hk  / runner123
--   學生     student@jianle.hk / student123   （錢包 $120）
--   金會員   vip@jianle.hk     / vip123       （23 張優惠券）
--   同班同學 classmate@jianle.hk / class123   （錢包 $15・非金會員，用來測試八達通門檻）
--   停權中   late@jianle.hk    / late123      （停權倒數示範）
-- ============================================================
BEGIN;

TRUNCATE class_promo_codes, user_coupons, orders, users RESTART IDENTITY CASCADE;

INSERT INTO users (id,email,password_hash,name,class_name,class_number,role,wallet_balance,is_gold_member,gold_expires_at,banned_until,ban_reason,is_active_runner) VALUES
('a1000000-0000-4000-8000-000000000001','admin@jianle.hk','0123456789abcdef:b342ae1db57ba9b678ff6dde39884f9bc7b0bcde17beb2c93866d23940b494a3cd1be606d4265d1fbfb142ae6f4e196a810b6e32da1eae0c06e6c7ebcf6c824e','管理員・何主任','ADM',1,'ADMIN','0.00',false,NULL,NULL,NULL,false),
('a1000000-0000-4000-8000-000000000002','runner@jianle.hk','0123456789abcdef:3ea54a1cf61fd75e9f8bc9e47f83ee1b7f06c66b0ceda91d382d84db2e02d8608b8eaa2aca4fcde07132e9822831256368ced048912b51fe019c834faac8f3cb','派送員・阿強','4B',7,'RUNNER','0.00',false,NULL,NULL,NULL,true),
('a1000000-0000-4000-8000-000000000003','student@jianle.hk','0123456789abcdef:f39d486778382e712b01e14eb6065625bbba977573222250070cc050da7ce2918041875e008842aae744c3d89fc868b8f5875fc5ad187cb432d3c3d1f412bb70','陳小明','3C',15,'CUSTOMER','120.00',false,NULL,NULL,NULL,false),
('a1000000-0000-4000-8000-000000000004','vip@jianle.hk','0123456789abcdef:e3970e948659a7a951a8d7fbf66bde60b176576bc450388a08899b48fbbbb7bab454c6f04db1e0bc8275a10ea0c822f502d40692c061b97ca0a4c19a34a3ecb1','李慧儀','3C',8,'CUSTOMER','45.00',true, now() + interval '30 days',NULL,NULL,false),
('a1000000-0000-4000-8000-000000000005','classmate@jianle.hk','0123456789abcdef:a7cf64ff58130cc029316abdb771be1ce7033233f1992cb408022ce6828521c48f88f7eab156b50d6638e7c1d886dbc42c47eec5905fc333c3ef4bbdf66d8dd4','黃子豪','3C',22,'CUSTOMER','15.00',false,NULL,NULL,NULL,false),
('a1000000-0000-4000-8000-000000000006','late@jianle.hk','0123456789abcdef:e10d2f1fd038f44d4c27ed0175b28fb9916d9ff26671ec7f46dbcf036eaa40d785f591567c89e050684b8066999276b2429a0acdfa38ce660fd0d482e93ea00c','張偉','2A',3,'CUSTOMER','8.00',false,NULL, now() + interval '18 hours','餐廳拍卡餘額不足，精準停權 24 小時',false);

-- 金會員 23 張券（總值 $170）
INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,restricted_restaurant,status,issued_reason)
SELECT md5(random()::text || gs.i::text), 'a1000000-0000-4000-8000-000000000004', 'FREE_SIUMEI_25','25','0','SIUMEI','AVAILABLE','金會員開通禮包 $170'
FROM generate_series(1,4) AS gs(i);

INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,restricted_restaurant,status,issued_reason)
SELECT md5(random()::text || gs.i::text), 'a1000000-0000-4000-8000-000000000004', 'FREE_DELIVERY_3','3','0',NULL,'AVAILABLE','金會員開通禮包 $170'
FROM generate_series(1,10) AS gs(i);

INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,restricted_restaurant,status,issued_reason)
SELECT md5(random()::text || gs.i::text), 'a1000000-0000-4000-8000-000000000004', 'CASH_3_MIN30','3','30',NULL,'AVAILABLE','金會員開通禮包 $170'
FROM generate_series(1,5) AS gs(i);

INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,restricted_restaurant,status,issued_reason)
SELECT md5(random()::text || gs.i::text), 'a1000000-0000-4000-8000-000000000004', 'CASH_5_MIN50','5','50',NULL,'AVAILABLE','金會員開通禮包 $170'
FROM generate_series(1,3) AS gs(i);

INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,restricted_restaurant,status,issued_reason)
SELECT md5(random()::text || gs.i::text), 'a1000000-0000-4000-8000-000000000004', 'CASH_10_MIN100','10','100',NULL,'AVAILABLE','金會員開通禮包 $170'
FROM generate_series(1,1) AS gs(i);

-- 新會員禮
INSERT INTO user_coupons (id,user_id,coupon_type,discount_amount,min_spend,status,issued_reason) VALUES
(md5(random()::text),'a1000000-0000-4000-8000-000000000003','FREE_DELIVERY_3','3','0','AVAILABLE','新會員歡迎禮'),
(md5(random()::text),'a1000000-0000-4000-8000-000000000003','CASH_3_MIN30','3','30','AVAILABLE','新會員歡迎禮');

-- 今日同班優惠代碼（3C）
INSERT INTO class_promo_codes (id,code,class_name,creator_user_id,valid_date) VALUES
(md5(random()::text),'3C-8821','3C','a1000000-0000-4000-8000-000000000003',(now() AT TIME ZONE 'Asia/Hong_Kong')::date);

-- 示例訂單
INSERT INTO orders (id,order_number,user_id,runner_id,restaurant_type,items_snapshot,items_subtotal,delivery_fee,platform_fee,platform_fee_waived,wallet_applied,total_payable,payment_method,status,cash_collected,octopus_memo_tagged,note,created_at) VALUES
(md5('o1'),'#K018','a1000000-0000-4000-8000-000000000003','a1000000-0000-4000-8000-000000000002','SIUMEI','[{"itemId":"sm-duck","qty":1}]','36.00','3.00','0.00',true,'0.00','39.00','ALIPAY','DELIVERED',false,false,'已完成',now() - interval '90 minutes'),
(md5('o2'),'#K019','a1000000-0000-4000-8000-000000000003',NULL,'SIUMEI','[{"itemId":"sm-cha-siu","qty":1}]','32.00','3.00','0.00',true,'0.00','35.00','ALIPAY','PENDING_PAYMENT',false,false,NULL,now() - interval '25 minutes'),
(md5('o3'),'#K020','a1000000-0000-4000-8000-000000000005',NULL,'TWODISH','[{"itemId":"td-specified","qty":1,"note":"薯仔炆牛腩、豉油雞翼"}]','31.00','2.00','1.00',false,'5.00','29.00','OCTOPUS','PENDING_PAYMENT',false,false,NULL,now() - interval '20 minutes'),
(md5('o4'),'#K021','a1000000-0000-4000-8000-000000000004','a1000000-0000-4000-8000-000000000002','THAI','[{"itemId":"th-basil","qty":2}]','68.00','3.00','0.00',true,'0.00','71.00','CASH','PICKED_UP',true,false,'已領取・ETA 推送中',now() - interval '12 minutes');

UPDATE settings SET value = '21' WHERE key = 'order_counter';

COMMIT;
