//package includes
const { zod } = require("@npm");

//Our includes
const { paymentStatus } = require("@config/global");
const dbCommon          = require("@db/common");

const { page, perPage, searchVal } = dbCommon.zodFields;

const apiRuleInfo = {
    search: dbCommon.prepareApiRule("Search all payments", {
        searchVal: searchVal,
        status: zod.enum(paymentStatus).optional(),
        refundRequired: zod.boolean().optional(),
        page: page,
        perPage: perPage
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
