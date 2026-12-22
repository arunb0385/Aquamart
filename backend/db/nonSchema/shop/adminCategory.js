//package includes
const { zod } = require("@npm");

//Our includes
const { status } = require("@config/global");
const dbCommon   = require("@db/common");

const { objectId, text } = dbCommon.zodFields;

const apiRuleInfo = {
    list: dbCommon.prepareApiRule("All categories with product count"),
    getById: dbCommon.prepareApiRule("Category details", {
        proId: objectId
    }),
    addUpd: dbCommon.prepareApiRule("Add a category, or update it when proId is sent", {
        proId: objectId.optional(),
        //Sent when editing: the editNo the form was opened with.
        editNo: zod.number().int().min(0).optional(),
        name: text("Name", 60),
        description: zod.string().trim().max(300, "Description can have at most 300 characters").default(""),
        image: zod.string().trim().max(1000).default(""),
        status: zod.enum(status).default("Active")
    }),
    delete: dbCommon.prepareApiRule("Delete a category without products", {
        proId: objectId
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
