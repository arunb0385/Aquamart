//One payment record per order. Every try is kept in "attempts".

//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema                      = mongoose.Schema;
const dbCommon                    = require("@db/common");
const { paymentStatus, currency } = require("@config/global");

const collectionInput = {
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "order",
        required: true
    },
    orderRef: {
        type: String,
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "customer",
        required: true
    },
    gateway: {
        type: String,
        enum: ["mock", "razorpay"],
        required: true
    },
    gatewayOrderId: {
        type: String,
        required: true
    },
    gatewayPaymentId: {
        type: String,
        default: null
    },
    //Amount in paise, the same unit the gateway uses.
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    currency: {
        type: String,
        default: currency
    },
    status: {
        type: String,
        enum: paymentStatus,
        default: "Pending"
    },
    refundRequired: {
        type: Boolean,
        default: false
    },
    paidDate: {
        type: Date,
        default: null
    },
    attempts: [{
        _id: false,
        gatewayPaymentId: {
            type: String,
            default: null
        },
        status: {
            type: String,
            required: true
        },
        source: {
            type: String,
            enum: ["checkout", "webhook", "gateway"],
            required: true
        },
        reason: {
            type: String,
            default: ""
        },
        at: {
            type: Date,
            default: Date.now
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
tblInfo.index({ orderId: 1 }, { unique: true });
tblInfo.index({ gatewayOrderId: 1 }, { unique: true });
tblInfo.index({ gatewayPaymentId: 1 }, { unique: true, partialFilterExpression: { gatewayPaymentId: { $type: "string" } } });
tblInfo.index({ status: 1, createdDate: -1 });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "customer" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
