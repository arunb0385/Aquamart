//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage = require("@middlewares/errorMessage");

exports.verify = async(proInfo) => {
    try {
        const errors = {};
        const { razorpay_order_id: gatewayOrderId = "", razorpay_payment_id: gatewayPaymentId = "", razorpay_signature: signature = "" } = proInfo;

        if (!gatewayOrderId) {
            errors.razorpay_order_id = "Gateway order id is required";
        }

        if (!gatewayPaymentId) {
            errors.razorpay_payment_id = "Payment id is required";
        }

        if (!signature) {
            errors.razorpay_signature = "Signature is required";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - payment verify", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
