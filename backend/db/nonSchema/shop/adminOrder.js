//package includes
const { zod } = require("@npm");

//Our includes
const { orderStatus, paymentStatus } = require("@config/global");
const dbCommon                       = require("@db/common");

const { orderRef, page, perPage, searchVal } = dbCommon.zodFields;

const apiRuleInfo = {
    search: dbCommon.prepareApiRule("Search all orders", {
        searchVal: searchVal,
        status: zod.enum(orderStatus).optional(),
        paymentStatus: zod.enum(paymentStatus).optional(),
        page: page,
        perPage: perPage
    }),
    getByRef: dbCommon.prepareApiRule("Order details", {
        orderRef: orderRef
    }),
    updateStatus: dbCommon.prepareApiRule("Move an order to its next status", {
        orderRef: orderRef,
        status: zod.enum(orderStatus)
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
