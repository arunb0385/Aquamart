//package includes
const { zod } = require("@npm");

//Our includes
const { status, units } = require("@config/global");
const dbCommon          = require("@db/common");

const { number, objectId, page, perPage, searchVal, text } = dbCommon.zodFields;

const apiRuleInfo = {
    search: dbCommon.prepareApiRule("Search all products, including inactive", {
        searchVal: searchVal,
        category: objectId.optional(),
        status: zod.enum(status).optional(),
        lowStock: zod.boolean().optional(),
        page: page,
        perPage: perPage
    }),
    getById: dbCommon.prepareApiRule("Product details", {
        proId: objectId
    }),
    addUpd: dbCommon.prepareApiRule("Add a product, or update it when proId is sent", {
        proId: objectId.optional(),
        //Sent when editing: the editNo the form was opened with.
        editNo: zod.number().int().min(0).optional(),
        name: text("Name", 100),
        description: text("Description", 1000),
        category: zod.string("Select a category"),
        image: text("Image", 1000),
        //null = left empty in the form. core/shop/validation reports it together with the other fields.
        price: number("Price").nullable(),
        mrp: number("Original price").nullable().default(null),
        unit: zod.enum(units).default("kg"),
        //Optional on update: leaving it out keeps the current stock.
        stockQty: number("Stock").nullable().optional(),
        status: zod.enum(status).default("Active"),
        isFeatured: zod.boolean().default(false),
        isFreshCatch: zod.boolean().default(false)
    }),
    addStock: dbCommon.prepareApiRule("Add new stock to a product", {
        proId: objectId,
        qty: number("Quantity").nullable()
    }),
    uploadImage: dbCommon.prepareApiRule("Upload a PNG, JPG or WebP image as base64", {
        file: zod.string("Image is required")
    }),
    delete: dbCommon.prepareApiRule("Delete a product", {
        proId: objectId
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
