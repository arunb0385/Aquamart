//Saved delivery addresses of customers. The default address is kept on the customer.

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema                           = mongoose.Schema;
const dbCommon                         = require("@db/common");
const { addressLabels, states, regex } = require("@config/global");

const collectionInput = {
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "customer",
        required: true
    },
    label: {
        type: String,
        enum: addressLabels,
        default: "Home"
    },
    fullName: {
        type: String,
        required: true
    },
    mobileNo: {
        type: String,
        required: true,
        match: regex.mobile
    },
    line1: {
        type: String,
        required: true
    },
    line2: {
        type: String,
        default: ""
    },
    city: {
        type: String,
        required: true
    },
    state: {
        type: String,
        enum: states,
        required: true
    },
    pincode: {
        type: String,
        required: true,
        match: regex.pincode
    },
    lastUsedDate: {
        type: Date,
        default: null
    }
};

const collectionName = path.basename(__filename, ".js");
const tblInfo = new Schema(collectionInput, {
    versionKey: false,
    collection: collectionName,
    timestamps: { createdAt: "createdDate", updatedAt: "updatedDate" }
});

//INDEXES
tblInfo.index({ userId: 1, transSts: 1, lastUsedDate: -1 });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "customer" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
