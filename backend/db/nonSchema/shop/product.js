//package includes
const { zod } = require("@npm");

//Our includes
const dbCommon = require("@db/common");

const { objectId, page, perPage, searchVal } = dbCommon.zodFields;

const apiRuleInfo = {
    search: dbCommon.prepareApiRule("Search, filter, sort and paginate products", {
        searchVal: searchVal,
        category: objectId.optional(),
        categories: zod.array(objectId).max(50).optional(),
        minPrice: zod.number().min(0).optional(),
        maxPrice: zod.number().min(0).optional(),
        minDiscount: zod.number().min(1).max(99).optional(),
        inStock: zod.boolean().optional(),
        isFeatured: zod.boolean().optional(),
        isFreshCatch: zod.boolean().optional(),
        onOffer: zod.boolean().optional(),
        sortBy: zod.enum(["newest", "priceLow", "priceHigh", "name"]).default("newest"),
        page: page,
        perPage: perPage
    }),
    getById: dbCommon.prepareApiRule("Product details", {
        proId: objectId
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
