//Prices are not stored here. They are always read from the product.

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema   = mongoose.Schema;
const dbCommon = require("@db/common");

const collectionInput = {
    //Goes up with every order. See the index on order.
    cartNo: {
        type: Number,
        default: 0
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "customer",
        required: true
    },
    items: [{
        _id: false,
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "product",
            required: true
        },
        qty: {
            type: Number,
            required: true,
            min: 1
        }
    }]
};

const collectionName = path.basename(__filename, ".js");
const tblInfo = new Schema(collectionInput, {
    versionKey: false,
    collection: collectionName,
    timestamps: { createdAt: "createdDate", updatedAt: "updatedDate" }
});

//INDEXES
tblInfo.index({ userId: 1 }, { unique: true });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "customer" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
