//package includes
const { zod } = require("@npm");

//Our includes
const dbCommon = require("@db/common");

//Razorpay controls this body, so extra fields are allowed. The signature is checked in the model.
const apiRuleInfo = {
    razorpay: { title: "Razorpay webhook (needs the X-Razorpay-Signature header)", rule: zod.looseObject({}) }
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
