//Our includes
const dbCommon = require("@db/common");

const apiRuleInfo = {
    summary: dbCommon.prepareApiRule("Dashboard cards, low stock and recent orders")
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
