const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

// 訂單相關路由
router.post('/orders', paymentController.createOrder.bind(paymentController));
router.get('/orders/:orderId', paymentController.getOrder.bind(paymentController));

// 支付相關路由
router.post('/credit-card', paymentController.processCreditCard.bind(paymentController));
router.post('/transfer', paymentController.processTransfer.bind(paymentController));
router.post('/linepay/request', paymentController.requestLinePay.bind(paymentController));
router.get('/linepay/confirm', paymentController.confirmLinePay.bind(paymentController));

// 交易查詢路由
router.get('/transactions/:transactionId', paymentController.getTransaction.bind(paymentController));

module.exports = router;

