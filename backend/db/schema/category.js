//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema     = mongoose.Schema;
const dbCommon   = require("@db/common");
const { status } = require("@config/global");

const collectionInput = {
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 60
    },
    slug: {
        type: String,
        required: true
    },
    description: {
        type: String,
        trim: true,
        maxlength: 300,
        default: ""
    },
    image: {
        type: String,
        default: ""
    },
    status: {
        type: String,
        enum: status,
        default: "Active"
    },
    //Goes up with every edit, so two admins cannot undo each other without noticing.
    editNo: {
        type: Number,
        default: 0
    }
};

const collectionName = path.basename(__filename, ".js");
const tblInfo = new Schema(collectionInput, {
    versionKey: false,
    collection: collectionName,
    timestamps: { createdAt: "createdDate", updatedAt: "updatedDate" }
});

//INDEXES
//Unique among live records only, so a deleted name can be used again.
tblInfo.index({ slug: 1 }, { unique: true, partialFilterExpression: { transSts: 1 } });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "user" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
