//Customer accounts. Admins are kept in the user collection.

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema            = mongoose.Schema;
const dbCommon          = require("@db/common");
const { status, regex } = require("@config/global");

const collectionInput = {
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        maxlength: 200
    },
    mobileNo: {
        type: String,
        required: true,
        match: regex.mobile
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    status: {
        type: String,
        enum: status,
        default: "Active"
    },
    defaultAddressId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "address",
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
tblInfo.index({ email: 1 }, { unique: true });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "customer" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
