const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Order = require('./Order');

const Transaction = sequelize.define('Transaction', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  orderId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Order,
      key: 'id'
    },
    comment: '訂單 ID'
  },
  paymentMethod: {
    type: DataTypes.ENUM('credit_card', 'transfer', 'linepay'),
    allowNull: false,
    comment: '支付方式：刷卡、轉帳、LINE Pay'
  },
  transactionType: {
    type: DataTypes.ENUM('payment', 'refund'),
    defaultValue: 'payment',
    comment: '交易類型：付款、退款'
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    comment: '交易金額'
  },
  currency: {
    type: DataTypes.STRING(3),
    defaultValue: 'TWD',
    comment: '幣別'
  },
  status: {
    type: DataTypes.ENUM('pending', 'processing', 'success', 'failed', 'cancelled'),
    defaultValue: 'pending',
    comment: '交易狀態'
  },
  // TapPay 相關欄位
  tappayTransactionId: {
    type: DataTypes.STRING,
    comment: 'TapPay 交易 ID'
  },
  tappayRecTradeId: {
    type: DataTypes.STRING,
    comment: 'TapPay RecTradeId'
  },
  // LINE Pay 相關欄位
  linepayTransactionId: {
    type: DataTypes.STRING,
    comment: 'LINE Pay 交易 ID'
  },
  linepayOrderId: {
    type: DataTypes.STRING,
    comment: 'LINE Pay 訂單 ID'
  },
  // 轉帳相關欄位
  bankCode: {
    type: DataTypes.STRING,
    comment: '銀行代碼'
  },
  accountNumber: {
    type: DataTypes.STRING,
    comment: '帳號'
  },
  // 通用欄位
  paymentGatewayResponse: {
    type: DataTypes.JSON,
    comment: '支付閘道回應資料'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    comment: '錯誤訊息'
  },
  completedAt: {
    type: DataTypes.DATE,
    comment: '完成時間'
  }
}, {
  tableName: 'transactions',
  timestamps: true,
  underscored: true
});

// 建立關聯
Transaction.belongsTo(Order, { foreignKey: 'orderId' });
Order.hasMany(Transaction, { foreignKey: 'orderId' });

module.exports = Transaction;

