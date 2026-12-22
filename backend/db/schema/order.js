//package Includes
const { mongoose, mongoosePaginate, path } = require("@npm");

//Our includes
const Schema                                = mongoose.Schema;
const dbCommon                              = require("@db/common");
const { orderStatus, paymentStatus, regex } = require("@config/global");

const collectionInput = {
    orderRef: {
        type: String,
        required: true,
        match: regex.orderRef
    },
    //Sent by the browser once per checkout, so a double click cannot create two orders.
    requestKey: {
        type: String,
        required: true
    },
    //Number of the cart this order was made from.
    cartNo: {
        type: Number
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "customer",
        required: true
    },
    //Snapshot of the product at purchase time. Later product edits do not change it.
    items: [{
        _id: false,
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "product",
            required: true
        },
        name: {
            type: String,
            required: true
        },
        image: {
            type: String,
            default: ""
        },
        unit: {
            type: String,
            required: true
        },
        unitPrice: {
            type: Number,
            required: true,
            min: 0
        },
        qty: {
            type: Number,
            required: true,
            min: 1
        },
        lineTotal: {
            type: Number,
            required: true,
            min: 0
        }
    }],
    address: {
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
            required: true
        },
        pincode: {
            type: String,
            required: true,
            match: regex.pincode
        }
    },
    subTotal: {
        type: Number,
        required: true,
        min: 0
    },
    //GST that is already included in subTotal. Saved with the order, so a later change of the rate does not alter it.
    gstRate: {
        type: Number,
        default: 0,
        min: 0
    },
    gstAmount: {
        type: Number,
        default: 0,
        min: 0
    },
    deliveryFee: {
        type: Number,
        required: true,
        min: 0
    },
    grandTotal: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: orderStatus,
        default: "Pending"
    },
    paymentStatus: {
        type: String,
        enum: paymentStatus,
        default: "Pending"
    },
    //True when money was received for an order that ended up cancelled.
    refundRequired: {
        type: Boolean,
        default: false
    },
    expiresAt: {
        type: Date,
        required: true
    },
    paidDate: {
        type: Date,
        default: null
    },
    history: [{
        _id: false,
        status: {
            type: String,
            enum: orderStatus,
            required: true
        },
        note: {
            type: String,
            default: ""
        },
        //Id of the customer or the admin.
        by: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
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
//Two checkout tabs open at the same time cannot order the same cart twice.
tblInfo.index({ userId: 1, cartNo: 1 }, { unique: true, partialFilterExpression: { cartNo: { $type: "number" } } });
tblInfo.index({ orderRef: 1 }, { unique: true });
tblInfo.index({ userId: 1, requestKey: 1 }, { unique: true });
tblInfo.index({ userId: 1, createdDate: -1 });
tblInfo.index({ status: 1, createdDate: -1 });
tblInfo.index({ status: 1, expiresAt: 1 });

tblInfo.plugin(mongoosePaginate);
tblInfo.plugin(dbCommon.schemaDefaultFields, { ref: "customer" });

module.exports = mongoose.models[collectionName] || mongoose.model(collectionName, tblInfo);
