//Our includes
const dbCommon = require("@db/common");

const { number, objectId } = dbCommon.zodFields;

const apiRuleInfo = {
    get: dbCommon.prepareApiRule("Cart with prices and totals calculated by the server"),
    add: dbCommon.prepareApiRule("Add a product to the cart", {
        productId: objectId,
        qty: number("Quantity").default(1)
    }),
    update: dbCommon.prepareApiRule("Change the quantity of a cart item", {
        productId: objectId,
        qty: number("Quantity")
    }),
    remove: dbCommon.prepareApiRule("Remove a product from the cart", {
        productId: objectId
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
