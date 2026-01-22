// src/config/database.js
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './tappay_local.sqlite', // 資料庫會自動建立這個檔案
  logging: false // 關閉太多雜亂的 log
});

async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('SQLite 資料庫連線成功！');
  } catch (error) {
    console.error('無法連線到資料庫:', error);
  }
}

module.exports = { sequelize, testConnection };