//Our includes
const dbCommon = require("@db/common");

const apiRuleInfo = {
    admin: dbCommon.prepareApiRule("Tester login as admin, only with demoLogin=true"),
    customer: dbCommon.prepareApiRule("Tester login as customer, only with demoLogin=true")
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
