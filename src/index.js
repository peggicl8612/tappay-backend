const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { sequelize, testConnection } = require('./config/database');
const paymentRoutes = require('./routes/paymentRoutes');
const Order = require('./models/Order');
const Transaction = require('./models/Transaction');

const app = express();
// 後端預設跑 3000；前端（Vite）預設跑 3002
const PORT = Number(process.env.PORT) || 3000;
// 允許多個前端來源（用逗號分隔），例如：
// FRONTEND_ORIGIN=http://localhost:3002,http://localhost:3003
const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN || 'http://localhost:3002,http://localhost:3003';
const ALLOWED_ORIGINS = new Set(
  FRONTEND_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

// 中介軟體
app.use(cors({
  origin(origin, callback) {
    // 非瀏覽器/同源情境（例如 curl / postman）沒有 origin，直接放行
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.has(origin)) return callback(null, true);
    return callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 健康檢查路由
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'TapPay 後端服務運行中',
    timestamp: new Date().toISOString()
  });
});

// API 路由
app.use('/api/tappay', paymentRoutes);

// 錯誤處理中介軟體
app.use((err, req, res, next) => {
  if (req.url.includes('tappay')) {
    console.log(`[全域攔截] 收到請求: ${req.method} ${req.url}`);
  }
  next();
  console.error('錯誤:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || '伺服器內部錯誤',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 處理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: '路由不存在'
  });
});

// 初始化資料庫並啟動伺服器
const startServer = async () => {
  try {
    // 測試資料庫連線
    await testConnection();

    // 同步資料庫模型（開發環境使用，生產環境應使用 migration）
    // ⚠️ 注意：sync({ alter: true }) 會嘗試搬移舊資料到 backup table，
    // 若舊資料已違反 unique（例如 order_number 重複/空值），就會直接啟動失敗。
    //
    // 透過 DB_SYNC 控制是否要做 schema 同步：
    // - DB_SYNC=none  (預設) 不做 sync（最穩，不會因舊資料爆掉）
    // - DB_SYNC=alter 嘗試 alter（可能因舊資料 unique 問題失敗）
    // - DB_SYNC=force 直接重建（會清空資料，僅建議本機練習用）
    if ((process.env.NODE_ENV || 'development') === 'development') {
      const mode = (process.env.DB_SYNC || 'none').toLowerCase();
      if (mode === 'alter') {
        await sequelize.sync({ alter: true });
        console.log('資料庫模型同步完成（alter）');
      } else if (mode === 'force') {
        await sequelize.sync({ force: true });
        console.log('資料庫模型同步完成（force，已重建）');
      } else {
        console.log('略過資料庫模型同步（DB_SYNC=none）');
      }
    }

    // 啟動伺服器
    app.listen(PORT, () => {
      console.log(`伺服器運行在 http://localhost:${PORT}`);
      console.log(`環境: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('啟動伺服器失敗:', error);
    process.exit(1);
  }
};

startServer();

// 優雅關閉
process.on('SIGTERM', async () => {
  console.log('收到 SIGTERM，正在關閉伺服器...');
  await sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('收到 SIGINT，正在關閉伺服器...');
  await sequelize.close();
  process.exit(0);
});

module.exports = app;

