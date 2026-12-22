//Our includes
const dbCommon = require("@db/common");

const apiRuleInfo = {
    info: dbCommon.prepareApiRule("Whether the tester login is switched on")
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
