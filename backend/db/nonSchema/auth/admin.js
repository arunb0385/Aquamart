//package includes
const { zod } = require("@npm");

//Our includes
const dbCommon = require("@db/common");

const { email } = dbCommon.zodFields;

const apiRuleInfo = {
    signIn: dbCommon.prepareApiRule("Admin login", {
        email: email,
        password: zod.string("Password is required").max(200)
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
