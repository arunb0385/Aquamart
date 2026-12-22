//package includes
const { zod } = require("@npm");

//Our includes
const { addressLabels } = require("@config/global");
const dbCommon          = require("@db/common");

const { objectId, text } = dbCommon.zodFields;

const apiRuleInfo = {
    list: dbCommon.prepareApiRule("My saved addresses, the one to preselect comes first"),
    addUpd: dbCommon.prepareApiRule("Add an address, or update it when proId is sent", {
        proId: objectId.optional(),
        label: zod.enum(addressLabels).default("Home"),
        ...dbCommon.addressFields
    }),
    setDefault: dbCommon.prepareApiRule("Make an address the default", {
        proId: objectId
    }),
    delete: dbCommon.prepareApiRule("Delete a saved address", {
        proId: objectId
    }),
    getByPincode: dbCommon.prepareApiRule("City and state of a pincode", {
        pincode: text("Pincode", 10)
    })
};

exports.apiRuleInfo = apiRuleInfo;
exports.getApiRule  = async(apiName) => dbCommon.getApiRule(apiRuleInfo, apiName);
