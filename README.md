# TapPay 後端系統

支援刷卡、轉帳、LINE Pay 的後端支付系統。

## 功能特色

- ✅ 刷卡支付（TapPay）
- ✅ 轉帳支付（TapPay）
- ✅ LINE Pay 支付
- ✅ 訂單管理
- ✅ 交易記錄查詢
- ✅ 完整的資料庫設計

## 技術棧

- **框架**: Express.js
- **資料庫**: MySQL (使用 Sequelize ORM)
- **支付整合**: TapPay SDK, LINE Pay API

## 安裝步驟

### 1. 安裝依賴套件

```bash
npm install
```

### 2. 設定環境變數

複製 `.env.example` 並建立 `.env` 檔案：

```bash
cp .env.example .env
```

編輯 `.env` 檔案，填入您的設定：

```env
# 資料庫設定
DB_HOST=localhost
DB_PORT=3306
DB_NAME=tappay_db
DB_USER=root
DB_PASSWORD=your_password

# 伺服器設定
PORT=3000
NODE_ENV=development
BASE_URL=http://localhost:3000

# TapPay API 設定
TAPPAY_APP_ID=your_tappay_app_id
TAPPAY_APP_KEY=your_tappay_app_key
TAPPAY_PARTNER_KEY=your_tappay_partner_key
TAPPAY_MERCHANT_ID=your_tappay_merchant_id
TAPPAY_SANDBOX=true

# LINE Pay API 設定
LINEPAY_CHANNEL_ID=your_linepay_channel_id
LINEPAY_CHANNEL_SECRET=your_linepay_channel_secret
LINEPAY_SANDBOX=true
```

### 3. 建立資料庫

在 MySQL 中建立資料庫：

```sql
CREATE DATABASE tappay_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4. 啟動伺服器

開發模式（使用 nodemon）：
```bash
npm run dev
```

生產模式：
```bash
npm start
```

## API 文件

### 建立訂單

```http
POST /api/payment/orders
Content-Type: application/json

{
  "userId": "user123",
  "amount": 1000,
  "currency": "TWD",
  "description": "商品購買",
  "metadata": {}
}
```

### 刷卡支付

```http
POST /api/payment/credit-card
Content-Type: application/json

{
  "orderId": "訂單 UUID",
  "cardData": {
    "prime": "卡片 prime token",
    "cardholderName": "持卡人姓名",
    "phoneNumber": "0912345678",
    "email": "user@example.com"
  }
}
```

### 轉帳支付

```http
POST /api/payment/transfer
Content-Type: application/json

{
  "orderId": "訂單 UUID",
  "transferData": {
    "bankCode": "銀行代碼",
    "accountNumber": "帳號",
    "accountHolder": "戶名"
  }
}
```

### LINE Pay 支付請求

```http
POST /api/payment/linepay/request
Content-Type: application/json

{
  "orderId": "訂單 UUID"
}
```

回應會包含 `paymentUrl`，導向此 URL 完成支付。

### LINE Pay 支付確認

```http
GET /api/payment/linepay/confirm?transactionId=交易ID&orderId=訂單ID
```

### 查詢訂單

```http
GET /api/payment/orders/:orderId
```

### 查詢交易

```http
GET /api/payment/transactions/:transactionId
```

## 資料庫結構

### Orders 表
- `id`: UUID (主鍵)
- `order_number`: 訂單編號
- `user_id`: 用戶 ID
- `amount`: 金額
- `currency`: 幣別
- `status`: 訂單狀態 (pending, processing, completed, failed, cancelled)
- `description`: 訂單描述
- `metadata`: 額外資訊 (JSON)
- `created_at`, `updated_at`: 時間戳記

### Transactions 表
- `id`: UUID (主鍵)
- `order_id`: 訂單 ID (外鍵)
- `payment_method`: 支付方式 (credit_card, transfer, linepay)
- `transaction_type`: 交易類型 (payment, refund)
- `amount`: 交易金額
- `currency`: 幣別
- `status`: 交易狀態 (pending, processing, success, failed, cancelled)
- `tappay_transaction_id`: TapPay 交易 ID
- `linepay_transaction_id`: LINE Pay 交易 ID
- `bank_code`: 銀行代碼（轉帳用）
- `account_number`: 帳號（轉帳用）
- `payment_gateway_response`: 支付閘道回應 (JSON)
- `error_message`: 錯誤訊息
- `completed_at`: 完成時間
- `created_at`, `updated_at`: 時間戳記

## 專案結構

```
tappay-backend/
├── src/
│   ├── config/
│   │   └── database.js          # 資料庫配置
│   ├── models/
│   │   ├── Order.js             # 訂單模型
│   │   └── Transaction.js       # 交易模型
│   ├── services/
│   │   └── paymentService.js    # 支付服務
│   ├── controllers/
│   │   └── paymentController.js # 支付控制器
│   ├── routes/
│   │   └── paymentRoutes.js     # 支付路由
│   └── index.js                 # 應用程式入口
├── .env.example                 # 環境變數範例
├── .gitignore
├── package.json
└── README.md
```

## 注意事項

1. **生產環境**: 請確保設定正確的環境變數，並使用 migration 管理資料庫結構
2. **安全性**: 請妥善保管 API 金鑰，不要將 `.env` 檔案提交到版本控制
3. **測試**: 建議在沙盒環境中測試所有支付功能
4. **錯誤處理**: 所有 API 都包含完整的錯誤處理機制

## 授權

ISC

