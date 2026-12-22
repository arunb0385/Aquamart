//Payment gateway. paymentMode decides between real Razorpay and the local mock.
//Both use the same signature format, so verification code is identical for both.
const { crypto, Razorpay } = require("@npm");
const { env }              = require("@config/global");

const isMock    = (env.paymentMode === "mock");
//The mock secret is random and never leaves this process.
const keySecret = isMock ? crypto.randomBytes(32).toString("hex") : env.razorpayKeySecret;
const client    = isMock ? null : new Razorpay({ key_id: env.razorpayKeyId, key_secret: keySecret });

const sign = (content, secret) => crypto.createHmac("sha256", secret).update(content).digest("hex");

//Compares in constant time.
const isSame = (expected, received) => {
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(String(received || ""));
    return (expectedBuffer.length === receivedBuffer.length) && crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
};

module.exports = {
    gateway: isMock ? "mock" : "razorpay",
    isMock,
    keyId: isMock ? "mock_key" : env.razorpayKeyId,

    //amount is in paise
    async createOrder({ amount, currency, receipt }) {
        if (isMock) {
            return { sts: true, msg: "Gateway order created", rslt: { id: `order_mock_${crypto.randomBytes(8).toString("hex")}`, amount, currency }, error: [] };
        }
        try {
            const order = await client.orders.create({ amount, currency, receipt });
            return { sts: true, msg: "Gateway order created", rslt: order, error: [] };
        } catch (error) {
            console.error("Razorpay order failed:", error?.statusCode, error?.error?.description || error?.message);
            return { sts: false, code: 502, msg: "Payment gateway is not available. Please try again.", rslt: [], error: [] };
        }
    },

    //Asks the gateway whether this order was paid. rslt is the payment, or null.
    async findPaid(gatewayOrderId) {
        if (isMock) {
            return { sts: true, msg: "Not paid", rslt: null, error: [] };
        }
        try {
            const { items } = await client.orders.fetchPayments(gatewayOrderId);
            return { sts: true, msg: "Gateway checked", rslt: items.find(item => item.status === "captured") || null, error: [] };
        } catch (error) {
            console.error("Razorpay check failed:", error?.statusCode, error?.error?.description || error?.message);
            return { sts: false, code: 502, msg: "Payment gateway is not available. Please try again.", rslt: [], error: [] };
        }
    },

    verifyPayment: ({ gatewayOrderId, gatewayPaymentId, signature }) => isSame(sign(`${gatewayOrderId}|${gatewayPaymentId}`, keySecret), signature),

    verifyWebhook: (rawBody, signature) => Boolean(env.razorpayWebhookSecret) && isSame(sign(rawBody, env.razorpayWebhookSecret), signature),

    //Mock only: plays the role of the Razorpay popup after a successful payment.
    mockPayment(gatewayOrderId) {
        const gatewayPaymentId = `pay_mock_${crypto.randomBytes(8).toString("hex")}`;
        return { razorpay_order_id: gatewayOrderId, razorpay_payment_id: gatewayPaymentId, razorpay_signature: sign(`${gatewayOrderId}|${gatewayPaymentId}`, keySecret) };
    }
};
