//package includes
const { zod } = require("@npm");

//Our includes
const dbCommon = require("@db/common");

const { orderRef, text } = dbCommon.zodFields;

const apiRuleInfo = {
    create: dbCommon.prepareApiRule("Create the gateway order for my order", {
        orderRef: orderRef
    }),
    check: dbCommon.prepareApiRule("Ask the gateway whether my order was paid", {
        orderRef: orderRef
    }),
    verify: dbCommon.prepareApiRule("Verify the payment signature and confirm the order", {
        orderRef: orderRef,
        razorpay_order_id: text("Gateway order id", 100),
        razorpay_payment_id: text("Payment id", 100),
        razorpay_signature: text("Signature", 200)
    }),
    reportOutcome: dbCommon.prepareApiRule("Record a failed or cancelled payment try", {
        orderRef: orderRef,
        status: zod.enum(["Failed", "Cancelled"]),
        reason: zod.string().trim().max(300).default(""),
        gatewayPaymentId: zod.string().max(100).optional()
    }),
    mockPay: dbCommon.prepareApiRule("Mock mode only: simulate a successful payment", {
        orderRef: orderRef
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
