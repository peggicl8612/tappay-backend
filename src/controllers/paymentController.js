const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const paymentService = require('../services/paymentService');
const crypto = require('crypto');

class PaymentController {
  /**
   * 建立訂單
   */
  async createOrder(req, res) {
    try {
      const { userId, amount, currency, description, metadata } = req.body;

      if (!userId || !amount || amount <= 0) {
        return res.status(400).json({
          success: false,
          message: '請提供有效的用戶 ID 和金額'
        });
      }

      const orderNumber = `ORD${Date.now()}${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      const order = await Order.create({
        id: crypto.randomUUID(),
        orderNumber,
        userId,
        amount,
        currency: currency || 'TWD',
        description,
        metadata: metadata || {},
        status: 'pending'
      });

      return res.status(201).json({
        success: true,
        data: order,
        message: '訂單建立成功'
      });
    } catch (error) {
      console.error('建立訂單錯誤:', error);
      return res.status(500).json({
        success: false,
        message: '建立訂單失敗',
        error: error.message
      });
    }
  }

  /**
   * 刷卡支付
   */
  async processCreditCard(req, res) {
    try {
      console.log('--- Controller 接收到請求 ---');
      console.log('Request Body:', JSON.stringify(req.body, null, 2));
      const { orderId, cardData } = req.body;

      if (!orderId || !cardData || !cardData.prime) {
        return res.status(400).json({
          success: false,
          message: '請提供訂單 ID 和卡片資訊'
        });
      }

      const order = await Order.findByPk(orderId);
      if (!order) {
        return res.status(404).json({
          success: false,
          message: '訂單不存在'
        });
      }

      if (order.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: '訂單狀態不允許支付'
        });
      }

      // 更新訂單狀態為處理中
      await order.update({ status: 'processing' });

      // 建立交易記錄
      const transaction = await Transaction.create({
        id: crypto.randomUUID(),
        orderId: order.id,
        paymentMethod: 'credit_card',
        amount: order.amount,
        currency: order.currency,
        status: 'processing'
      });

      // 處理支付
      const paymentResult = await paymentService.processCreditCardPayment(
        {
          amount: order.amount,
          currency: order.currency,
          description: order.description,
          orderNumber: order.orderNumber
        },
        cardData
      );

      // 更新交易記錄
      if (paymentResult.success) {
        await transaction.update({
          status: 'success',
          tappayTransactionId: paymentResult.transactionId,
          tappayRecTradeId: paymentResult.transactionId,
          paymentGatewayResponse: paymentResult.data,
          completedAt: new Date()
        });

        await order.update({ status: 'completed' });
      } else {
        await transaction.update({
          status: 'failed',
          paymentGatewayResponse: paymentResult.data,
          errorMessage: paymentResult.message
        });

        await order.update({ status: 'failed' });
      }

      return res.json({
        success: paymentResult.success,
        data: {
          transaction,
          paymentResult
        },
        message: paymentResult.message
      });
    } catch (error) {
      console.error('刷卡支付錯誤:', error);
      return res.status(500).json({
        success: false,
        message: '刷卡支付失敗',
        error: error.message
      });
    }
  }

  /**
   * 轉帳支付
   */
  async processTransfer(req, res) {
    try {
      const { orderId, transferData } = req.body;

      if (!orderId || !transferData) {
        return res.status(400).json({
          success: false,
          message: '請提供訂單 ID 和轉帳資訊'
        });
      }

      const order = await Order.findByPk(orderId);
      if (!order) {
        return res.status(404).json({
          success: false,
          message: '訂單不存在'
        });
      }

      if (order.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: '訂單狀態不允許支付'
        });
      }

      await order.update({ status: 'processing' });

      const transaction = await Transaction.create({
        id: crypto.randomUUID(),
        orderId: order.id,
        paymentMethod: 'transfer',
        amount: order.amount,
        currency: order.currency,
        status: 'processing',
        bankCode: transferData.bankCode,
        accountNumber: transferData.accountNumber
      });

      const paymentResult = await paymentService.processTransferPayment(
        {
          amount: order.amount,
          currency: order.currency,
          description: order.description,
          orderNumber: order.orderNumber
        },
        transferData
      );

      if (paymentResult.success) {
        await transaction.update({
          status: 'success',
          tappayTransactionId: paymentResult.transactionId,
          paymentGatewayResponse: paymentResult.data,
          completedAt: new Date()
        });

        await order.update({ status: 'completed' });
      } else {
        await transaction.update({
          status: 'failed',
          paymentGatewayResponse: paymentResult.data,
          errorMessage: paymentResult.message
        });

        await order.update({ status: 'failed' });
      }

      return res.json({
        success: paymentResult.success,
        data: {
          transaction,
          paymentResult
        },
        message: paymentResult.message
      });
    } catch (error) {
      console.error('轉帳支付錯誤:', error);
      return res.status(500).json({
        success: false,
        message: '轉帳支付失敗',
        error: error.message
      });
    }
  }

  /**
   * LINE Pay 支付請求
   */
  async requestLinePay(req, res) {
    try {
      const { orderId } = req.body;

      if (!orderId) {
        return res.status(400).json({
          success: false,
          message: '請提供訂單 ID'
        });
      }

      const order = await Order.findByPk(orderId);
      if (!order) {
        return res.status(404).json({
          success: false,
          message: '訂單不存在'
        });
      }

      if (order.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: '訂單狀態不允許支付'
        });
      }

      await order.update({ status: 'processing' });

      const transaction = await Transaction.create({
        id: crypto.randomUUID(),
        orderId: order.id,
        paymentMethod: 'linepay',
        amount: order.amount,
        currency: order.currency,
        status: 'processing'
      });

      const paymentResult = await paymentService.requestLinePayPayment({
        amount: order.amount,
        currency: order.currency,
        description: order.description,
        orderNumber: order.orderNumber
      });

      if (paymentResult.success) {
        await transaction.update({
          linepayTransactionId: paymentResult.transactionId,
          linepayOrderId: paymentResult.orderId,
          paymentGatewayResponse: paymentResult.data
        });
      } else {
        await transaction.update({
          status: 'failed',
          paymentGatewayResponse: paymentResult.data,
          errorMessage: paymentResult.message
        });

        await order.update({ status: 'failed' });
      }

      return res.json({
        success: paymentResult.success,
        data: {
          transaction,
          paymentUrl: paymentResult.paymentUrl,
          ...paymentResult
        },
        message: paymentResult.message
      });
    } catch (error) {
      console.error('LINE Pay 請求錯誤:', error);
      return res.status(500).json({
        success: false,
        message: 'LINE Pay 支付請求失敗',
        error: error.message
      });
    }
  }

  /**
   * LINE Pay 支付確認
   */
  async confirmLinePay(req, res) {
    try {
      const { transactionId, orderId } = req.query;

      if (!transactionId || !orderId) {
        return res.status(400).json({
          success: false,
          message: '請提供交易 ID 和訂單 ID'
        });
      }

      const transaction = await Transaction.findOne({
        where: {
          linepayTransactionId: transactionId,
          linepayOrderId: orderId
        },
        include: [Order]
      });

      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: '交易記錄不存在'
        });
      }

      const paymentResult = await paymentService.confirmLinePayPayment(
        transactionId,
        orderId,
        transaction.amount
      );

      if (paymentResult.success) {
        await transaction.update({
          status: 'success',
          paymentGatewayResponse: paymentResult.data,
          completedAt: new Date()
        });

        await transaction.Order.update({ status: 'completed' });
      } else {
        await transaction.update({
          status: 'failed',
          paymentGatewayResponse: paymentResult.data,
          errorMessage: paymentResult.message
        });

        await transaction.Order.update({ status: 'failed' });
      }

      return res.json({
        success: paymentResult.success,
        data: {
          transaction,
          paymentResult
        },
        message: paymentResult.message
      });
    } catch (error) {
      console.error('LINE Pay 確認錯誤:', error);
      return res.status(500).json({
        success: false,
        message: 'LINE Pay 支付確認失敗',
        error: error.message
      });
    }
  }

  /**
   * 查詢訂單
   */
  async getOrder(req, res) {
    try {
      const { orderId } = req.params;

      const order = await Order.findByPk(orderId, {
        include: [Transaction]
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: '訂單不存在'
        });
      }

      return res.json({
        success: true,
        data: order
      });
    } catch (error) {
      console.error('查詢訂單錯誤:', error);
      return res.status(500).json({
        success: false,
        message: '查詢訂單失敗',
        error: error.message
      });
    }
  }

  /**
   * 查詢交易
   */
  async getTransaction(req, res) {
    try {
      const { transactionId } = req.params;

      const transaction = await Transaction.findByPk(transactionId, {
        include: [Order]
      });

      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: '交易記錄不存在'
        });
      }

      return res.json({
        success: true,
        data: transaction
      });
    } catch (error) {
      console.error('查詢交易錯誤:', error);
      return res.status(500).json({
        success: false,
        message: '查詢交易失敗',
        error: error.message
      });
    }
  }
}

module.exports = new PaymentController();

