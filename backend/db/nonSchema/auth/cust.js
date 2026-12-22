//package includes
const { zod } = require("@npm");

//Our includes
const dbCommon = require("@db/common");

const { email, text } = dbCommon.zodFields;

const apiRuleInfo = {
    signUp: dbCommon.prepareApiRule("Register a customer", {
        name: text("Name", 80),
        email: email,
        mobileNo: text("Mobile number", 15),
        password: zod.string("Password is required").max(200)
    }),
    signIn: dbCommon.prepareApiRule("Customer login", {
        email: email,
        password: zod.string("Password is required").max(200)
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
