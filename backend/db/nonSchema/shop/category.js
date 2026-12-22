//Our includes
const dbCommon = require("@db/common");

const apiRuleInfo = {
    list: dbCommon.prepareApiRule("Active categories")
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
