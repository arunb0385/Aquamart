//Webhook events already received, used to ignore repeated deliveries.

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema   = mongoose.Schema;
const dbCommon = require("@db/common");

const collectionInput = {
    eventId: {
        type: String,
        required: true
    },
    event: {
        type: String,
        required: true
    },
    isProcessed: {
        type: Boolean,
        default: false
    }
};

const collectionName = path.basename(__filename, ".js");
const tblInfo = new Schema(collectionInput, {
    versionKey: false,
    collection: collectionName,
    timestamps: { createdAt: "createdDate", updatedAt: "updatedDate" }
});

//INDEXES
tblInfo.index({ eventId: 1 }, { unique: true });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "user" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
