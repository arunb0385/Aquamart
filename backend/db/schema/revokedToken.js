//Tokens that were logged out. MongoDB removes them once the token would have expired anyway.

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema   = mongoose.Schema;
const dbCommon = require("@db/common");

const collectionInput = {
    tokenId: {
        type: String,
        required: true
    },
    expiresAt: {
        type: Date,
        required: true
    }
};

const collectionName = path.basename(__filename, ".js");
const tblInfo = new Schema(collectionInput, {
    versionKey: false,
    collection: collectionName,
    timestamps: { createdAt: "createdDate", updatedAt: "updatedDate" }
});

//INDEXES
tblInfo.index({ tokenId: 1 }, { unique: true });
tblInfo.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "user" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
