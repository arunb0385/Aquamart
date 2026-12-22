//Our includes
const dbCommon = require("@db/common");

const apiRuleInfo = {
    profile: dbCommon.prepareApiRule("Logged in customer"),
    signOut: dbCommon.prepareApiRule("Logout, the token stops working")
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
