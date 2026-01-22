const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Order = sequelize.define('Order', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  orderNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    comment: '訂單編號'
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: '用戶 ID'
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    comment: '訂單金額'
  },
  currency: {
    type: DataTypes.STRING(3),
    defaultValue: 'TWD',
    comment: '幣別'
  },
  status: {
    type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed', 'cancelled'),
    defaultValue: 'pending',
    comment: '訂單狀態'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '訂單描述'
  },
  metadata: {
    type: DataTypes.JSON,
    comment: '額外資訊'
  }
}, {
  tableName: 'orders',
  timestamps: true,
  underscored: true
});

module.exports = Order;

