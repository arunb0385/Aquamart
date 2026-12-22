//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema            = mongoose.Schema;
const dbCommon          = require("@db/common");
const { status, units } = require("@config/global");

const collectionInput = {
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    slug: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "category",
        required: true
    },
    image: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    //Original price. Shown as an offer when it is higher than price.
    mrp: {
        type: Number,
        min: 0,
        default: null
    },
    unit: {
        type: String,
        enum: units,
        default: "kg"
    },
    stockQty: {
        type: Number,
        required: true,
        min: 0,
        validate: { validator: Number.isInteger, message: "Stock must be a whole number" }
    },
    status: {
        type: String,
        enum: status,
        default: "Active"
    },
    isFeatured: {
        type: Boolean,
        default: false
    },
    isFreshCatch: {
        type: Boolean,
        default: false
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
tblInfo.index({ slug: 1 }, { unique: true, partialFilterExpression: { transSts: 1 } });
tblInfo.index({ transSts: 1, status: 1, category: 1, price: 1 });
tblInfo.index({ transSts: 1, status: 1, createdDate: -1 });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "user" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
