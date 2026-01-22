const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

class PaymentService {
  constructor() {
    console.log('初始化 Partner Key:', process.env.TAPPAY_PARTNER_KEY);
    console.log('初始化 Merchant ID:', process.env.TAPPAY_MERCHANT_ID);
    this.tappayAppId = process.env.TAPPAY_APP_ID;
    this.tappayAppKey = process.env.TAPPAY_APP_KEY;
    this.tappayPartnerKey = process.env.TAPPAY_PARTNER_KEY;
    this.tappayMerchantId = process.env.TAPPAY_MERCHANT_ID;
    this.tappayBaseUrl = process.env.TAPPAY_SANDBOX === 'true'
      ? 'https://sandbox.tappaysdk.com'
      : 'https://prod.tappaysdk.com';

    this.linepayChannelId = process.env.LINEPAY_CHANNEL_ID;
    this.linepayChannelSecret = process.env.LINEPAY_CHANNEL_SECRET;
    this.linepayBaseUrl = process.env.LINEPAY_SANDBOX === 'true'
      ? 'https://sandbox-api-pay.line.me'
      : 'https://api-pay.line.me';
  }

  /**
   * TapPay 刷卡支付
   */
  async processCreditCardPayment(orderData, cardData) {
    console.log('--- 接收到的卡片資料 ---');
    console.log('Prime:', cardData.prime);

    try {
      const payload = {
        partner_key: this.tappayPartnerKey,
        app_id: this.tappayAppId,
        app_key: this.tappayAppKey,
        prime: cardData.prime,
        amount: orderData.amount,
        merchant_id: this.tappayMerchantId,
        currency: orderData.currency || 'TWD',
        details: orderData.description || '',
        // 資料來源，前端表單的 input，而非 TapPay iframe 提供的
        cardholder: {
          phone_number: cardData.phoneNumber,
          name: cardData.cardholderName,
          email: cardData.email
        },
        remember: false,
        // result_url 物件
        /*  result_url: {
           frontend_redirect_url: 'https://arnav-immodest-calvin.ngrok-free.dev/api/tappay/credit-card/result',
           backend_notify_url: 'https://arnav-immodest-calvin.ngrok-free.dev/api/tappay/credit-card/notify',
         }, */
        // 強制啟動 3DS 驗證 (建議加上，有些卡片沒這項不會跳驗證)
        three_domain_secure: false,
      };

      const response = await axios.post(
        `${this.tappayBaseUrl}/tpc/payment/pay-by-prime`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.tappayPartnerKey
          }
        }
      );

      return {
        success: response.data.status === 0,
        data: response.data,
        transactionId: response.data.rec_trade_id,
        paymentUrl: response.data.payment_url,
        message: response.data.msg || '交易成功'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: '刷卡交易失敗'
      };
    }
  }

  /**
   * TapPay 轉帳支付
   */
  async processTransferPayment(orderData, transferData) {
    try {
      // TapPay 轉帳通常需要透過虛擬帳號或 ATM 轉帳
      const payload = {
        partner_key: this.tappayPartnerKey,
        amount: orderData.amount,
        currency: orderData.currency || 'TWD',
        order_number: orderData.orderNumber,
        bank_code: transferData.bankCode,
        account_number: transferData.accountNumber,
        account_holder: transferData.accountHolder,
        memo: orderData.description || ''
      };


      const response = await axios.post(
        `${this.tappayBaseUrl}/tpc/payment/transfer`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.tappayPartnerKey
          }
        }
      );

      return {
        success: response.data.status === 0,
        data: response.data,
        transactionId: response.data.rec_trade_id,
        virtualAccount: response.data.virtual_account,
        message: response.data.msg || '轉帳交易建立成功'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: '轉帳交易失敗'
      };
    }
  }

  /**
   * LINE Pay 支付請求
   */
  async requestLinePayPayment(orderData) {
    try {
      const orderId = orderData.orderNumber;
      const amount = Math.floor(orderData.amount);
      const currency = orderData.currency || 'TWD';

      const requestBody = {
        amount: amount,
        currency: currency,
        orderId: orderId,
        packages: [
          {
            id: orderId,
            amount: amount,
            name: orderData.description || '商品',
            products: [
              {
                name: orderData.description || '商品',
                quantity: 1,
                price: amount
              }
            ]
          }
        ],
        redirectUrls: {
          confirmUrl: `${process.env.BASE_URL || 'http://localhost:3000'}/api/tappay/linepay/confirm`,
          cancelUrl: `${process.env.BASE_URL || 'http://localhost:3000'}/api/tappay/linepay/cancel`
        }
      };

      const nonce = crypto.randomBytes(16).toString('hex');
      const timestamp = Date.now().toString();
      const signature = this.generateLinePaySignature(
        this.linepayChannelSecret,
        '/v3/payments/request',
        JSON.stringify(requestBody),
        nonce,
        timestamp
      );

      const response = await axios.post(
        `${this.linepayBaseUrl}/v3/payments/request`,
        requestBody,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-LINE-ChannelId': this.linepayChannelId,
            'X-LINE-Authorization-Nonce': nonce,
            'X-LINE-Authorization': signature,
            'X-LINE-Authorization-Timestamp': timestamp
          }
        }
      );

      if (response.data.returnCode === '0000') {
        return {
          success: true,
          data: response.data,
          paymentUrl: response.data.info.paymentUrl.web,
          transactionId: response.data.info.transactionId,
          orderId: response.data.info.orderId,
          message: 'LINE Pay 支付請求成功'
        };
      } else {
        return {
          success: false,
          data: response.data,
          message: response.data.returnMessage || 'LINE Pay 支付請求失敗'
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'LINE Pay 支付請求失敗'
      };
    }
  }

  /**
   * LINE Pay 支付確認
   */
  async confirmLinePayPayment(transactionId, orderId, amount) {
    try {
      const requestBody = {
        amount: Math.floor(amount),
        currency: 'TWD'
      };

      const nonce = crypto.randomBytes(16).toString('hex');
      const timestamp = Date.now().toString();
      const signature = this.generateLinePaySignature(
        this.linepayChannelSecret,
        `/v3/payments/${transactionId}/confirm`,
        JSON.stringify(requestBody),
        nonce,
        timestamp
      );

      const response = await axios.post(
        `${this.linepayBaseUrl}/v3/payments/${transactionId}/confirm`,
        requestBody,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-LINE-ChannelId': this.linepayChannelId,
            'X-LINE-Authorization-Nonce': nonce,
            'X-LINE-Authorization': signature,
            'X-LINE-Authorization-Timestamp': timestamp
          }
        }
      );

      if (response.data.returnCode === '0000') {
        return {
          success: true,
          data: response.data,
          message: 'LINE Pay 支付確認成功'
        };
      } else {
        return {
          success: false,
          data: response.data,
          message: response.data.returnMessage || 'LINE Pay 支付確認失敗'
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'LINE Pay 支付確認失敗'
      };
    }
  }

  /**
   * 產生 LINE Pay 簽章
   */
  generateLinePaySignature(channelSecret, uri, requestBody, nonce, timestamp) {
    const message = channelSecret + uri + requestBody + nonce + timestamp;
    const signature = crypto
      .createHmac('sha256', channelSecret)
      .update(message)
      .digest('base64');
    return signature;
  }

  /**
   * 查詢交易狀態
   */
  async queryTransaction(transactionId, paymentMethod) {
    try {
      if (paymentMethod === 'linepay') {
        const nonce = crypto.randomBytes(16).toString('hex');
        const timestamp = Date.now().toString();
        const signature = this.generateLinePaySignature(
          this.linepayChannelSecret,
          `/v3/payments/authorizations?transactionId=${transactionId}`,
          '',
          nonce,
          timestamp
        );

        const response = await axios.get(
          `${this.linepayBaseUrl}/v3/payments/authorizations?transactionId=${transactionId}`,
          {
            headers: {
              'X-LINE-ChannelId': this.linepayChannelId,
              'X-LINE-Authorization-Nonce': nonce,
              'X-LINE-Authorization': signature,
              'X-LINE-Authorization-Timestamp': timestamp
            }
          }
        );

        return {
          success: response.data.returnCode === '0000',
          data: response.data
        };
      } else if (paymentMethod === 'credit_card') {
        const response = await axios.get(
          `${this.tappayBaseUrl}/tpc/transaction/query`,
          {
            params: { rec_trade_id: transactionId },
            headers: {
              'x-api-key': this.tappayPartnerKey
            }
          }
        );

        return {
          success: response.data.status === 0,
          data: response.data
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new PaymentService();

