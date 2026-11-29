# 堅樂快送 — 校園午膳代購與派送系統

學生團隊於校內營運之午膳代購平台：無電話預訂、全現場即時購買、嚴格香港時間（UTC+8）截數與自動化獎懲規則。

> **部署只使用 GitHub 及 Vercel，全程網頁操作，無需終端機（Terminal）。**

---

## 一、技術架構

| 層級 | 技術 |
| --- | --- |
| 前端 | Next.js（App Router）＋ React ＋ Tailwind CSS（Mobile-First） |
| 後端 | Next.js Route Handlers（API） |
| 資料庫 | PostgreSQL ＋ Drizzle ORM |
| 部署 | GitHub（版本控制）→ Vercel（建置與託管） |
| 時區 | 一律 `Asia/Hong_Kong`（UTC+8），所有截數／停權／ ETA 判斷鎖定港時 |

---

## 二、部署步驟（純網頁操作）

### 1. 建立 GitHub 倉庫

1. 登入 [github.com](https://github.com) → **New repository** → 命名例如 `jianle-kuaigong`（Private 或 Public 皆可）。
2. 把本專案所有檔案上傳到該倉庫（GitHub 網頁 **Add file → Upload files**，或使用 GitHub Desktop 這類圖形介面工具；**不需要終端機**）。

### 2. 建立資料庫（Supabase 或 Neon，二選一，全部網頁操作）

1. 到 [supabase.com](https://supabase.com)（或 [neon.tech](https://neon.tech)）建立一個新專案。
2. 開啟 **SQL Editor**，把 `db/schema.sql` 整份貼上 → **Run**（建立資料表與預設營運參數）。
3. 可選：再貼上 `db/seed.sql` → **Run**（建立示範帳戶與示例訂單）。
4. 到 **Settings → Connection string** 複製 `PostgreSQL` 連線字串（Pooling 或 Session 皆可）。

### 3. 在 Vercel 匯入專案

1. 登入 [vercel.com](https://vercel.com) → **Add New → Project** → **Import** 剛才的 GitHub 倉庫。
2. 框架會自動偵測為 Next.js，**無需修改建置設定**。
3. 在 **Environment Variables** 加入：

   | 變數 | 說明 |
   | --- | --- |
   | `DATABASE_URL` | 第 2 步取得的 PostgreSQL 連線字串 |
   | `SESSION_SECRET` | 任意長字串，用於簽署登入 Cookie（例：`jianle-2026-secret`） |

4. 按 **Deploy**。完成後即得到 `https://你的專案.vercel.app`。
5. 之後每次 push 到 GitHub，Vercel 會自動重新建置與部署。

### 4. 重新部署資料表（改了資料結構時）

在 Supabase／Neon 的 **SQL Editor** 以網頁執行更新後的 `db/schema.sql` 即可，同樣不需要終端機。

---

## 三、示範帳戶（執行 `db/seed.sql` 後）

| 角色 | 電郵 | 密碼 | 備註 |
| --- | --- | --- | --- |
| 管理員 | `admin@jianle.hk` | `admin123` | 管理後台：跑馬燈、核數、404 室、結算、會員 |
| 派送員 | `runner@jianle.hk` | `runner123` | 今日當值，隨機派單目標 |
| 學生 | `student@jianle.hk` | `student123` | 錢包 $120、同班代碼 `3C-8821` 發起人 |
| 金會員 | `vip@jianle.hk` | `vip123` | 已派 23 張券（總值 $170） |
| 同班同學 | `classmate@jianle.hk` | `class123` | 錢包 $15・非金會員 → 測試八達通門檻 |
| 停權示範 | `late@jianle.hk` | `late123` | 首頁顯示 24 小時停權倒數 |

未執行 seed 時，可直接於 `/register` 自行註冊（電郵、密碼、班別、座號；同班座號可重複）。

---

## 四、功能對照規格書

- **跑馬燈**：管理後台即時儲存、首頁頂部橫向滾動，無需全站暫停。
- **錢包／金會員**：退款與現場減價一律退錢包；`$100` 升級即時原子性派發 23 張券（$170）；八達通免門檻。
- **三間餐廳**：燒味飯／泰國嘢／兩餸飯（$28 隨機 vs $31 指定＋必填備註）。
- **同班優惠**：結帳發起生成 `3C-8821` 代碼，同班同學當日輸入驗證後運費 $3→$2。
- **90% 隨機免手續費**：結帳時伺服器判定，收據顯示刪除線原價＋綠色「系統幸運全免」。
- **付款閘門**：07:30 後支付寶反灰；錢包 <$20 且非金會員時八達通反灰。
- **三種付款**：支付寶（截圖上載＋07:30 截數＋16:30 排程退款）、現金（第二個小息 404 室）、八達通（Memo 紙訂單編號）。
- **獎懲引擎**：我方／售罄取消＝全額退錢包＋雙倍退券；顧客責任取消＝券作廢＋隨機沒收 1 張；餘額不足＝不退運費手續費＋精準停權 24 小時。
- **隨機派單與 ETA**：確認付款後隨機指派當值派送員；派送員點「已領取餐點」即寫入 ETA，顧客頁每 4 秒輪詢即時更新並倒數。
- **價格浮動**：後台／派送員輸入現場實收，平咗自動退錢包，貴咗記錄由運費／手續費補貼。

---

## 五、本地開發（可選，僅供開發者）

```bash
npm install
npx drizzle-kit push   # 同步資料表結構
npm run dev
```

正式部署仍完全依賴 GitHub ＋ Vercel。
