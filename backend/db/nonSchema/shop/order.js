//package includes
const { zod } = require("@npm");

//Our includes
const { addressLabels } = require("@config/global");
const dbCommon          = require("@db/common");

const { objectId, orderRef, page, perPage } = dbCommon.zodFields;

const apiRuleInfo = {
    create: dbCommon.prepareApiRule("Create an order from the cart. Items, prices and totals are read on the server.", {
        requestKey: zod.uuid("Invalid request key"),
        //Only compared with the server total, never used as the amount.
        expectedTotal: zod.number().min(0).optional(),
        //Send addressId for a saved address, or address for a new one.
        addressId: objectId.optional(),
        address: zod.strictObject(dbCommon.addressFields).optional(),
        //Also saves the new address under this label.
        saveAs: zod.enum(addressLabels).optional()
    }),
    history: dbCommon.prepareApiRule("My orders", {
        page: page,
        perPage: perPage
    }),
    getByRef: dbCommon.prepareApiRule("My order details", {
        orderRef: orderRef
    }),
    cancel: dbCommon.prepareApiRule("Cancel my unpaid order", {
        orderRef: orderRef
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
