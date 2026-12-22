//package includes
const { mongoose } = require("@npm");

//our includes
const { env, orderFlow, maxOrderAmount } = require("@config/global");
const errorMessage                       = require("@middlewares/errorMessage");
const common                             = require("@utils/common");
const dbQuery                            = require("@db/query");
const address                            = require("@core/shop/models/Address");
const cart                               = require("@core/shop/models/Cart");
const validate                           = require("@core/shop/validation/order");

/*
 * Stock is reserved when the order is created and given back when it is cancelled or expires.
 * Every change is a single atomic update with its condition in the query, so it is safe
 * without transactions (a standalone MongoDB does not support them).
 */
module.exports = class Order {
    #collection = false;
    #dbObj      = false;
    #cartObj    = false;
    #addressObj = false;
    #isValid    = false;
    #models     = false;
    #errorMsg   = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        try {
            this.#collection = collection;
            this.#dbObj      = new dbQuery(this.#collection);
            this.#cartObj    = new cart("cart");
            this.#addressObj = new address("address");
            this.#models     = mongoose.models[collection] ? mongoose.models[collection] : false;
            this.#isValid    = this.#models ? true : false;
            if (!this.#isValid) {
                this.#errorMsg = { ...this.#errorMsg, msg: "Given collection is invalid" };
            }

            if (typeof this.handleErrors === "function") {
                this.handleErrors();
            }
        } catch (err) {
            this.#isValid  = false;
            this.#errorMsg = { ...this.#errorMsg, msg: `Constructor failed - ${this.#errorMsg.msg}` };
        }
    }

    //Wraps every method, so an unexpected error becomes a normal response.
    handleErrors() {
        const methodNames = Object.getOwnPropertyNames(this.constructor.prototype).filter(method => (!["constructor", "handleErrors"].includes(method)) && (typeof this[method] === "function"));
        for (const methodName of methodNames) {
            const originalMethod = this[methodName];
            this[methodName]     = async(...args) => {
                try {
                    return await originalMethod.apply(this, args);
                } catch (error) {
                    return await errorMessage(error);
                }
            };
        }
    }

    async releaseStock(items) {
        const results = await Promise.all(items.map(item => this.#dbObj.findOneAndUpdate({ collection: "product", query: { _id: item.productId }, updInfo: { $inc: { stockQty: item.qty } } })));
        results.forEach((updInfo, index) => {
            if (!updInfo.sts) {
                console.error(`Stock was not returned: ${items[index].qty} of product ${items[index].productId}`);
            }
        });
    }

    //Takes stock for all items or for none of them.
    async reserveStock(items) {
        const reserved = [];
        for (const item of items) {
            const updInfo = await this.#dbObj.findOneAndUpdate({
                collection: "product",
                query: { _id: item.productId, transSts: 1, status: "Active", stockQty: { $gte: item.qty } },
                updInfo: { $inc: { stockQty: -item.qty } }
            });
            if (!updInfo.sts || (updInfo.rslt.count === 0)) {
                await this.releaseStock(reserved);
                return updInfo.sts ? { sts: false, code: 409, msg: `${item.name} does not have enough stock. Please update your cart.`, rslt: [], error: [] } : updInfo;
            }
            reserved.push(item);
        }
        return { sts: true, msg: "Stock reserved", rslt: [], error: [] };
    }

    //Tries again only when the random order reference was already taken.
    async insertOrder(data) {
        let insInfo;
        for (let attempt = 1; attempt <= 5; attempt++) {
            insInfo = await this.#dbObj.insert({ query: { ...data, orderRef: common.createOrderRef() } });
            if (insInfo.sts || !insInfo.error.orderRef) {
                return insInfo;
            }
        }
        return insInfo;
    }

    //"Confirmed" is set by a verified payment only, so an unpaid order can only be cancelled.
    async getNextStatus(order) {
        return orderFlow[order.status].filter(status => status !== "Confirmed");
    }

    //The status in the query lets only one request win, so stock is returned exactly once.
    async cancelOrder(order, note, by = null) {
        const updInfo = await this.#dbObj.findOneAndUpdate({
            query: { _id: order._id, status: order.status },
            updInfo: {
                $set: { status: "Cancelled", refundRequired: (order.paymentStatus === "Paid"), updatedBy: by },
                $push: { history: { status: "Cancelled", note, by } }
            }
        });
        if (!updInfo.sts || (updInfo.rslt.count === 0)) {
            return updInfo;
        }

        const updated = updInfo.rslt.record;
        await this.releaseStock(updated.items);
        await this.closePendingPayment(updated);
        if (updated.refundRequired) {
            const refundInfo = await this.#dbObj.findOneAndUpdate({ collection: "payment", query: { orderId: updated._id }, updInfo: { $set: { refundRequired: true } } });
            if (!refundInfo.sts) {
                console.error(`Refund flag was not saved on the payment of ${updated.orderRef}`);
            }
        }
        return updInfo;
    }

    //An unpaid payment of a cancelled order can no longer be completed, so it must not stay "Pending". A paid one is never touched.
    async closePendingPayment(order) {
        const updInfo    = { $set: { paymentStatus: "Cancelled" } };
        const orderInfo  = await this.#dbObj.findOneAndUpdate({ query: { _id: order._id, paymentStatus: "Pending" }, updInfo });
        const closedInfo = await this.#dbObj.findOneAndUpdate({ collection: "payment", query: { orderId: order._id, status: "Pending" }, updInfo: { $set: { status: "Cancelled" } } });
        if (!orderInfo.sts || !closedInfo.sts) {
            console.error(`Pending payment was not closed for ${order.orderRef}`);
        }
        if (orderInfo.sts && (orderInfo.rslt.count > 0)) {
            order.paymentStatus = "Cancelled";
        }
    }

    //The order keeps its own copy, so later changes in the address book do not change it.
    async getDeliveryAddress(userId, { addressId, address: newAddress }) {
        if (!addressId) {
            return { sts: true, msg: "New address", rslt: newAddress, error: [] };
        }
        const ownInfo = await this.#addressObj.getOwn(userId, addressId);
        if (!ownInfo.sts) {
            return ownInfo;
        }
        const { fullName, mobileNo, line1, line2, city, state, pincode } = ownInfo.rslt;
        return { sts: true, msg: "Saved address", rslt: { fullName, mobileNo, line1, line2, city, state, pincode }, error: [] };
    }

    //The order is already placed here, so a problem with the address book does not stop it. Returns the text for the customer.
    async rememberAddress(userId, { addressId, address: newAddress, saveAs }) {
        if (!addressId && !saveAs) {
            return "";
        }
        const saveInfo = addressId ? await this.#addressObj.markUsed(userId, addressId) : await this.#addressObj.saveFromOrder(userId, newAddress, saveAs);
        if (!saveInfo.sts) {
            console.warn(`Address was not saved: ${saveInfo.msg}`);
        }
        return (saveInfo.sts || addressId) ? "" : saveInfo.msg;
    }

    /**
    * @async
    * @function create
    * @description Creates an order from the cart. Items, prices and totals are read on the server.
    * @param {JSON} req
    * @example { body: { requestKey: "uuid", expectedTotal: 648.97, addressId: "6b2a2e2be3eb154a8bedf45a" } }
    * @example { body: { requestKey: "uuid", expectedTotal: 648.97, saveAs: "Home", address: { fullName: "Asha", mobileNo: "9876543210", line1: "12 Beach Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001" } } }
    */
    async create(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order create failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.create(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { userId } = req.session;
        const { requestKey, expectedTotal } = req.body;
        const existInfo = await this.#dbObj.findOne({ query: { userId, requestKey } });
        if (!existInfo.sts) {
            return existInfo;
        }
        if (existInfo.rslt.count > 0) {
            return { sts: true, msg: "Order already created", rslt: existInfo.rslt.record, error: [] };
        }

        const cartInfo = await this.#cartObj.getDetails(userId);
        if (!cartInfo.sts) {
            return cartInfo;
        }
        if (cartInfo.rslt.items.length === 0) {
            return { sts: false, code: 409, msg: "Your cart is empty", rslt: [], error: [] };
        }
        const blocked = cartInfo.rslt.items.find(item => item.issue);
        if (blocked) {
            return { sts: false, code: 409, msg: `${blocked.name}: ${blocked.issue}`, rslt: [], error: [] };
        }

        const items  = cartInfo.rslt.items.map(({ productId, name, image, unit, unitPrice, qty, lineTotal }) => ({ productId, name, image, unit, unitPrice, qty, lineTotal }));
        const totals = common.calculateTotals(items);
        if ((expectedTotal !== undefined) && (common.toPaise(expectedTotal) !== common.toPaise(totals.grandTotal))) {
            return { sts: false, code: 409, msg: "Prices have changed. Please review your cart and try again.", rslt: [], error: [] };
        }

        if (totals.grandTotal > maxOrderAmount) {
            return { sts: false, code: 409, msg: `One order can be at most ₹${maxOrderAmount.toLocaleString("en-IN")}. Please order in two parts.`, rslt: [], error: [] };
        }

        const addressInfo = await this.getDeliveryAddress(userId, req.body);
        if (!addressInfo.sts) {
            return addressInfo;
        }

        const stockInfo = await this.reserveStock(items);
        if (!stockInfo.sts) {
            return stockInfo;
        }
        const insInfo = await this.insertOrder({
            requestKey,
            cartNo: cartInfo.rslt.cartNo,
            userId,
            items,
            address: addressInfo.rslt,
            ...totals,
            createdBy: userId,
            expiresAt: new Date(Date.now() + (env.orderExpireMinutes * 60 * 1000)),
            history: [{ status: "Pending", note: "Order placed", by: userId }]
        });
        if (!insInfo.sts) {
            await this.releaseStock(items);
            //The same request arrived twice: return the order the first one created.
            if (insInfo.error.requestKey) {
                const firstInfo = await this.#dbObj.findOne({ query: { userId, requestKey } });
                return firstInfo.sts ? { sts: true, msg: "Order already created", rslt: firstInfo.rslt.record, error: [] } : firstInfo;
            }
            //Another tab ordered the same cart a moment earlier.
            if (insInfo.error.cartNo !== undefined) {
                await this.#cartObj.closeCart(userId, cartInfo.rslt.cartNo);
                return { sts: false, code: 409, msg: "This cart was already ordered. You can find the order under My orders.", rslt: [], error: [] };
            }
            return insInfo;
        }

        const clearInfo = await this.#cartObj.closeCart(userId, cartInfo.rslt.cartNo);
        if (!clearInfo.sts) {
            console.error(`Cart was not cleared after order ${insInfo.rslt.orderRef}`);
        }
        const addressMsg = await this.rememberAddress(userId, req.body);
        return { sts: true, code: 201, msg: "Order created successfully", rslt: { ...insInfo.rslt, addressMsg }, error: [] };
    }

    /**
    * @async
    * @function history
    * @description Orders of the logged in customer.
    * @param {JSON} req
    * @example { body: { page: 1, perPage: 10 } }
    */
    async history(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order history failed - ${this.#errorMsg.msg}` };
        }

        const { page, perPage } = req.body;
        return await this.#dbObj.paginate({ query: { userId: req.session.userId }, page, perPage });
    }

    /**
    * @async
    * @function getByRef
    * @description Order details with its payment. Admin can open any order, a customer only their own.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX" } }
    */
    async getByRef(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order details failed - ${this.#errorMsg.msg}` };
        }

        const isAdmin   = (req.session.role === "Admin");
        const query     = { orderRef: req.body.orderRef, ...(isAdmin ? {} : { userId: req.session.userId }) };
        const orderInfo = await this.#dbObj.findOne({ query, populate: isAdmin ? [{ path: "userId", select: "name email mobileNo" }] : [] });
        if (!orderInfo.sts) {
            return orderInfo;
        }
        if (orderInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Order not found", rslt: [], error: [] };
        }

        const order       = orderInfo.rslt.record;
        const paymentInfo = await this.#dbObj.findOne({ collection: "payment", query: { orderId: order._id }, project: "gateway gatewayOrderId gatewayPaymentId amount currency status paidDate refundRequired attempts" });
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        const nextStatus = isAdmin ? await this.getNextStatus(order) : undefined;
        const details    = { ...order, payment: paymentInfo.rslt.record, nextStatus };
        if (!isAdmin) {
            //Internal fields, not for customers.
            ["requestKey", "cartNo", "createdBy", "updatedBy", "transSts"].forEach(key => delete details[key]);
            details.history = order.history.map(({ status, note, at }) => ({ status, note, at }));
        }
        return { sts: true, msg: "Order details", rslt: details, error: [] };
    }

    /**
    * @async
    * @function adminSearch
    * @description Search all orders by reference, name or mobile number.
    * @param {JSON} req
    * @example { body: { searchVal: "AQM", status: "Pending", paymentStatus: "Paid", page: 1, perPage: 10 } }
    */
    async adminSearch(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order search failed - ${this.#errorMsg.msg}` };
        }

        const { searchVal, status, paymentStatus, page, perPage } = req.body;
        const query = { ...(status ? { status } : {}), ...(paymentStatus ? { paymentStatus } : {}) };
        if (searchVal) {
            const pattern = common.toPattern(searchVal);
            //The receiver can be someone else than the account holder, so both are searched.
            const customerInfo = await this.#dbObj.find({ collection: "customer", query: { $or: [{ name: pattern }, { email: pattern }] }, project: "_id", limit: 200 });
            if (!customerInfo.sts) {
                return customerInfo;
            }
            query.$or = [{ orderRef: pattern }, { "address.fullName": pattern }, { "address.mobileNo": pattern }, { userId: { $in: customerInfo.rslt.record.map(item => item._id) } }];
        }
        return await this.#dbObj.paginate({ query, page, perPage, populate: [{ path: "userId", select: "name email" }] });
    }

    /**
    * @async
    * @function updateStatus
    * @description Moves an order to its next status. Only the steps in orderFlow are allowed.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX", status: "Shipped" } }
    */
    async updateStatus(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Status update failed - ${this.#errorMsg.msg}` };
        }

        const { orderRef, status } = req.body;
        const orderInfo = await this.#dbObj.findOne({ query: { orderRef } });
        if (!orderInfo.sts) {
            return orderInfo;
        }
        if (orderInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Order not found", rslt: [], error: [] };
        }

        const order = orderInfo.rslt.record;
        if (order.status === status) {
            return { sts: true, msg: `Order is already ${status}`, rslt: order, error: [] };
        }
        const nextStatus = await this.getNextStatus(order);
        if (!nextStatus.includes(status)) {
            const msg = (status === "Confirmed") ? "An order is confirmed automatically once its payment is verified" : `Order cannot move from ${order.status} to ${status}`;
            return { sts: false, code: 409, msg, rslt: [], error: [] };
        }

        const by      = req.session.userId;
        const updInfo = (status === "Cancelled")
            ? await this.cancelOrder(order, "Cancelled by store", by)
            : await this.#dbObj.findOneAndUpdate({
                query: { _id: order._id, status: order.status },
                updInfo: { $set: { status, updatedBy: by }, $push: { history: { status, by } } }
            });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return { sts: false, code: 409, msg: "This order was just updated by someone else. Please refresh.", rslt: [], error: [] };
        }
        return { sts: true, msg: `Order marked as ${status}`, rslt: updInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function cancel
    * @description Customer cancels an unpaid order.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX" } }
    */
    async cancel(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order cancel failed - ${this.#errorMsg.msg}` };
        }

        const { userId } = req.session;
        const orderInfo  = await this.#dbObj.findOne({ query: { orderRef: req.body.orderRef, userId } });
        if (!orderInfo.sts) {
            return orderInfo;
        }
        if (orderInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Order not found", rslt: [], error: [] };
        }

        const order = orderInfo.rslt.record;
        if (order.status === "Cancelled") {
            return { sts: true, msg: "Order is already cancelled", rslt: order, error: [] };
        }
        const notAllowed = { sts: false, code: 409, msg: "This order can no longer be cancelled online. Please contact support.", rslt: [], error: [] };
        if (order.status !== "Pending") {
            return notAllowed;
        }
        const updInfo = await this.cancelOrder(order, "Cancelled by customer", userId);
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return notAllowed;
        }
        return { sts: true, msg: "Order cancelled", rslt: updInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function releaseExpired
    * @description Cancels unpaid orders whose time is over. Called every minute from server.js.
    * @returns {JSON} rslt: number of cancelled orders
    */
    async releaseExpired(isPaid = async() => false) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order expiry failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.#dbObj.find({ query: { status: "Pending", expiresAt: { $lt: new Date() } }, limit: 100, sort: { expiresAt: 1 } });
        if (!findInfo.sts) {
            return findInfo;
        }
        const results = await Promise.all(findInfo.rslt.record.map(async(order) => {
            return (await isPaid(order)) ? { sts: true, rslt: { count: 0 } } : await this.cancelOrder(order, "Payment was not completed in time");
        }));
        return { sts: true, msg: "Expired orders released", rslt: results.filter(updInfo => updInfo.sts && (updInfo.rslt.count > 0)).length, error: [] };
    }

    /**
    * @async
    * @function markPaid
    * @description Called by Payment after the signature is verified. Safe to call many times.
    * @param {ObjectId} orderId
    * @returns {JSON} rslt: the order
    */
    async markPaid(orderId) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Order confirm failed - ${this.#errorMsg.msg}` };
        }

        const paid        = { paymentStatus: "Paid", paidDate: new Date() };
        const confirmInfo = await this.#dbObj.findOneAndUpdate({
            query: { _id: orderId, status: "Pending" },
            updInfo: { $set: { ...paid, status: "Confirmed" }, $push: { history: { status: "Confirmed", note: "Payment verified" } } }
        });
        if (!confirmInfo.sts) {
            return confirmInfo;
        }
        if (confirmInfo.rslt.count > 0) {
            return { sts: true, msg: "Order confirmed", rslt: confirmInfo.rslt.record, error: [] };
        }

        //Money arrived after the order was cancelled or expired: keep it cancelled and flag a refund.
        const lateInfo = await this.#dbObj.findOneAndUpdate({
            query: { _id: orderId, status: "Cancelled", paymentStatus: { $ne: "Paid" } },
            updInfo: { $set: { ...paid, refundRequired: true }, $push: { history: { status: "Cancelled", note: "Payment received after cancellation, refund required" } } }
        });
        if (!lateInfo.sts) {
            return lateInfo;
        }
        if (lateInfo.rslt.count > 0) {
            return { sts: true, msg: "Refund required", rslt: lateInfo.rslt.record, error: [] };
        }

        const orderInfo = await this.#dbObj.findOne({ query: { _id: orderId } });
        return orderInfo.sts ? { sts: true, msg: "Order is already paid", rslt: orderInfo.rslt.record, error: [] } : orderInfo;
    }

    /**
    * @async
    * @function setPaymentOutcome
    * @description Saves a Failed or Cancelled try. Never overwrites a paid order.
    * @param {ObjectId} orderId
    * @param {String} paymentStatus
    */
    async setPaymentOutcome(orderId, paymentStatus) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment status failed - ${this.#errorMsg.msg}` };
        }

        return await this.#dbObj.findOneAndUpdate({ query: { _id: orderId, paymentStatus: { $ne: "Paid" } }, updInfo: { $set: { paymentStatus } } });
    }
};
