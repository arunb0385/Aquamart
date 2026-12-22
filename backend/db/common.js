//package includes
const { zod, mongoose } = require("@npm");

//Our includes
const { regex } = require("@config/global");

//DEFAULT FIELDS ADDED TO SCHEMA. transSts 1 = live record, 0 = deleted record.
exports.schemaDefaultFields = (schema, options) => {
    const { ref } = options;
    schema.add({
        transSts: {
            type: Number,
            enum: [0, 1],
            default: 1
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: ref,
            default: null
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: ref,
            default: null
        }
    });
};

//ZOD FIELDS shared by db/nonSchema. They check type and size, core/<module>/validation checks the rest.
exports.zodFields = {
    text: (label, max) => zod.string(`${label} is required`).trim().max(max, `${label} must be at most ${max} characters`),
    number: (label) => zod.number(`${label} must be a number`),
    email: zod.string("Email is required").trim().toLowerCase().max(200, "Email must be at most 200 characters"),
    objectId: zod.string("Id is required").regex(regex.objectId, "Invalid id"),
    orderRef: zod.string("Order reference is required").regex(regex.orderRef, "Invalid order reference"),
    searchVal: zod.string().trim().max(100).default(""),
    page: zod.number().int().min(1).max(100000).default(1),
    perPage: zod.number().int().min(1).max(50).default(12)
};

//Address fields, used by the address book and by orders.
exports.addressFields = {
    fullName: exports.zodFields.text("Full name", 80),
    mobileNo: exports.zodFields.text("Mobile number", 15),
    line1: exports.zodFields.text("Address", 200),
    line2: zod.string().trim().max(200).default(""),
    city: exports.zodFields.text("City", 80),
    state: exports.zodFields.text("State", 80),
    pincode: exports.zodFields.text("Pincode", 10)
};

//One API rule: a title for the API docs and the zod rule. Fields that are not listed are rejected.
exports.prepareApiRule = (title, fields = {}) => ({ title, rule: zod.strictObject(fields) });

//Returns the rule of one API from the rules of a nonSchema file.
exports.getApiRule = (apiRuleInfo, apiName) => {
    if (!Object.hasOwn(apiRuleInfo, apiName)) {
        return { sts: false, code: 404, msg: "API not found", rslt: [], error: [] };
    }
    return { sts: true, msg: "Api rule info", rslt: apiRuleInfo[apiName], error: [] };
};
