//package includes
const { mongoose } = require("@npm");

//our includes
const { env, currency, regex } = require("@config/global");
const errorMessage             = require("@middlewares/errorMessage");
const common                   = require("@utils/common");
const dbQuery                  = require("@db/query");
const gateway                  = require("@xternal/razorpay");
const order                    = require("@core/shop/models/Order");
const validate                 = require("@core/shop/validation/payment");

module.exports = class Payment {
    #collection = false;
    #dbObj      = false;
    #orderObj   = false;
    #isValid    = false;
    #models     = false;
    #errorMsg   = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        try {
            this.#collection = collection;
            this.#dbObj      = new dbQuery(this.#collection);
            this.#orderObj   = new order("order");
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

    async getOwnOrder(req) {
        const orderInfo = await this.#dbObj.findOne({ collection: "order", query: { orderRef: req.body.orderRef, userId: req.session.userId } });
        if (!orderInfo.sts) {
            return orderInfo;
        }
        if (orderInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Order not found", rslt: [], error: [] };
        }
        return { sts: true, msg: "Order", rslt: orderInfo.rslt.record, error: [] };
    }

    async getOwnPayment(req) {
        const orderInfo = await this.getOwnOrder(req);
        if (!orderInfo.sts) {
            return orderInfo;
        }
        const paymentInfo = await this.#dbObj.findOne({ query: { orderId: orderInfo.rslt._id } });
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        if (paymentInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Payment has not been started for this order", rslt: [], error: [] };
        }
        return { sts: true, msg: "Payment", rslt: paymentInfo.rslt.record, error: [] };
    }

    //Creates the gateway order and saves the payment. If another request was faster, its payment is used.
    async startPayment(orderData) {
        const amount      = common.toPaise(orderData.grandTotal);
        const gatewayInfo = await gateway.createOrder({ amount, currency, receipt: orderData.orderRef });
        if (!gatewayInfo.sts) {
            return gatewayInfo;
        }
        const insInfo = await this.#dbObj.insert({
            query: {
                orderId: orderData._id,
                orderRef: orderData.orderRef,
                userId: orderData.userId,
                gateway: gateway.gateway,
                gatewayOrderId: gatewayInfo.rslt.id,
                amount,
                currency,
                createdBy: orderData.userId
            }
        });
        if (insInfo.code !== 409) {
            return insInfo;
        }
        const findInfo = await this.#dbObj.findOne({ query: { orderId: orderData._id } });
        return findInfo.sts ? { ...findInfo, rslt: findInfo.rslt.record } : findInfo;
    }

    //Shared by checkout and webhook. Running it again gives the same result.
    async confirmPaid(payment, gatewayPaymentId, source) {
        const paidInfo = await this.#dbObj.findOneAndUpdate({
            query: { _id: payment._id, status: { $ne: "Paid" } },
            updInfo: {
                $set: { status: "Paid", gatewayPaymentId, paidDate: new Date() },
                $push: { attempts: { gatewayPaymentId, status: "Paid", source } }
            }
        });
        if (!paidInfo.sts) {
            return paidInfo;
        }

        //Runs even when the payment was already Paid, so an interrupted earlier update is completed.
        const orderInfo = await this.#orderObj.markPaid(payment.orderId);
        if (!orderInfo.sts) {
            return orderInfo;
        }
        if (orderInfo.rslt.refundRequired) {
            const refundInfo = await this.#dbObj.findOneAndUpdate({ query: { _id: payment._id }, updInfo: { $set: { refundRequired: true } } });
            if (!refundInfo.sts) {
                return refundInfo;
            }
        }
        return orderInfo;
    }

    //The customer may have paid without coming back to the store, for example after closing the browser on the bank page.
    //rslt is the order when the gateway has the money, otherwise null.
    async syncWithGateway(payment) {
        if (payment.gateway !== gateway.gateway) {
            return { sts: true, msg: "Not paid", rslt: null, error: [] };
        }
        const paidInfo = await gateway.findPaid(payment.gatewayOrderId);
        if (!paidInfo.sts || !paidInfo.rslt) {
            return paidInfo;
        }
        if ((paidInfo.rslt.amount !== payment.amount) || (paidInfo.rslt.currency !== payment.currency)) {
            console.error(`Gateway check: amount does not match for ${payment.orderRef}`);
            return { sts: true, msg: "Not paid", rslt: null, error: [] };
        }
        return await this.confirmPaid(payment, String(paidInfo.rslt.id), "gateway");
    }

    /**
    * @async
    * @function releaseExpired
    * @description Runs every minute. Cancels unpaid orders whose time is over, but asks the gateway first, so a paid order is never cancelled.
    */
    async releaseExpired() {
        return await this.#orderObj.releaseExpired(async(orderData) => {
            const paymentInfo = await this.#dbObj.findOne({ query: { orderId: orderData._id } });
            if (!paymentInfo.sts) {
                return true;
            }
            if (paymentInfo.rslt.count === 0) {
                return false;
            }
            const syncInfo = await this.syncWithGateway(paymentInfo.rslt.record);
            //The gateway did not answer: wait for the next minutes, but not longer than 15.
            return syncInfo.sts ? Boolean(syncInfo.rslt) : (Date.now() - orderData.expiresAt) < (15 * 60 * 1000);
        });
    }

    //rslt.count is 0 when the payment was already Paid.
    async recordOutcome(payment, { status, reason, gatewayPaymentId = null, source }) {
        //Razorpay can report the same failed try more than once. Its payment id is saved only the first time.
        const isNewTry = gatewayPaymentId ? { attempts: { $not: { $elemMatch: { gatewayPaymentId, status } } } } : {};
        const updInfo  = await this.#dbObj.findOneAndUpdate({
            query: { _id: payment._id, status: { $ne: "Paid" }, ...isNewTry },
            updInfo: { $set: { status }, $push: { attempts: { $each: [{ gatewayPaymentId, status, reason, source }], $slice: -20 } } }
        });
        if (updInfo.sts && (updInfo.rslt.count > 0)) {
            const orderInfo = await this.#orderObj.setPaymentOutcome(payment.orderId, status);
            if (!orderInfo.sts) {
                return orderInfo;
            }
        }
        if (updInfo.sts && (updInfo.rslt.count === 0) && gatewayPaymentId) {
            //Nothing changed: either a repeated report, or the payment is already Paid.
            return await this.#dbObj.findOne({ query: { _id: payment._id, status: { $ne: "Paid" } } });
        }
        return updInfo;
    }

    /**
    * @async
    * @function create
    * @description Starts the payment. Retrying reuses the same gateway order, and the gateway accepts only one successful payment for it.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX" } }
    */
    async create(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment start failed - ${this.#errorMsg.msg}` };
        }

        const orderInfo = await this.getOwnOrder(req);
        if (!orderInfo.sts) {
            return orderInfo;
        }
        const orderData = orderInfo.rslt;
        if (orderData.paymentStatus === "Paid") {
            return { sts: false, code: 409, msg: "This order is already paid", rslt: [], error: [] };
        }
        if ((orderData.status !== "Pending") || (orderData.expiresAt <= new Date())) {
            return { sts: false, code: 409, msg: "This order has expired or was cancelled. Please place a new order.", rslt: [], error: [] };
        }

        const findInfo = await this.#dbObj.findOne({ query: { orderId: orderData._id } });
        if (!findInfo.sts) {
            return findInfo;
        }
        let payment = findInfo.rslt.record;
        if (payment && (payment.gateway !== gateway.gateway)) {
            return { sts: false, code: 409, msg: "This order was started with another payment mode. Please place a new order.", rslt: [], error: [] };
        }
        if (!payment) {
            const startInfo = await this.startPayment(orderData);
            if (!startInfo.sts) {
                return startInfo;
            }
            payment = startInfo.rslt;
        } else {
            //Paid in an earlier try: do not ask for the money again.
            const syncInfo = await this.syncWithGateway(payment);
            if (syncInfo.sts && syncInfo.rslt) {
                return { sts: true, msg: "This order is already paid", rslt: { mode: "paid", orderRef: orderData.orderRef, refundRequired: syncInfo.rslt.refundRequired }, error: [] };
            }
        }

        const rslt = {
            mode: gateway.gateway,
            keyId: gateway.keyId,
            gatewayOrderId: payment.gatewayOrderId,
            amount: payment.amount,
            currency: payment.currency,
            orderRef: orderData.orderRef,
            secondsLeft: Math.floor((orderData.expiresAt - Date.now()) / 1000),
            prefill: { name: orderData.address.fullName, contact: orderData.address.mobileNo }
        };
        return { sts: true, msg: "Payment started", rslt, error: [] };
    }

    /**
    * @async
    * @function check
    * @description Asks the gateway whether my order was paid. Used when the customer opens an unpaid order again.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX" } }
    */
    async check(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment check failed - ${this.#errorMsg.msg}` };
        }

        const paymentInfo = await this.getOwnPayment(req);
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        const syncInfo = await this.syncWithGateway(paymentInfo.rslt);
        return syncInfo.sts ? { sts: true, msg: "Payment checked", rslt: { isPaid: Boolean(syncInfo.rslt) }, error: [] } : syncInfo;
    }

    /**
    * @async
    * @function verify
    * @description Verifies the payment signature, then marks the payment Paid and the order Confirmed.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX", razorpay_order_id: "order_x", razorpay_payment_id: "pay_x", razorpay_signature: "hex" } }
    */
    async verify(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment verification failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.verify(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { razorpay_order_id: gatewayOrderId, razorpay_payment_id: gatewayPaymentId, razorpay_signature: signature } = req.body;
        const paymentInfo = await this.getOwnPayment(req);
        if (!paymentInfo.sts) {
            return paymentInfo;
        }

        //The order id saved on the server is signed, not the one sent by the browser.
        const payment = paymentInfo.rslt;
        const isValid = (payment.gatewayOrderId === gatewayOrderId) && gateway.verifyPayment({ gatewayOrderId: payment.gatewayOrderId, gatewayPaymentId, signature });
        if (!isValid) {
            return { sts: false, code: 400, msg: "Payment verification failed", rslt: [], error: [] };
        }

        const orderInfo = await this.confirmPaid(payment, gatewayPaymentId, "checkout");
        if (!orderInfo.sts) {
            return orderInfo;
        }
        const { orderRef, status, paymentStatus, refundRequired } = orderInfo.rslt;
        const msg = refundRequired ? "Payment received, but the order was already cancelled. A refund is required." : "Payment verified successfully";
        return { sts: true, msg, rslt: { orderRef, status, paymentStatus, refundRequired }, error: [] };
    }

    /**
    * @async
    * @function callback
    * @description Customer returns from the bank page (no login needed, the signature is the proof). Verifies the payment and gives the page to open.
    * A failed try is only passed on: the order page saves it with the login of the customer.
    * @param {JSON} req - query: orderRef, body: razorpay_order_id, razorpay_payment_id, razorpay_signature or error
    * @returns {JSON} rslt: { url }
    */
    async callback(req) {
        const { orderRef = "", site = "" } = req.query;
        //Same site by default. "site=other" is sent when the API runs on its own domain.
        const page   = (site === "other") ? env.origin[0] : "";
        const goTo   = (result, extra = {}) => ({ sts: true, msg: "Redirect", rslt: { url: `${page}/orders/${orderRef}?${new URLSearchParams({ payment: result, ...extra })}` }, error: [] });
        if (!regex.orderRef.test(orderRef)) {
            return { sts: true, msg: "Redirect", rslt: { url: `${page}/orders` }, error: [] };
        }

        const { razorpay_order_id: gatewayOrderId = "", razorpay_payment_id: gatewayPaymentId = "", razorpay_signature: signature = "", error } = req.body;
        if (error || !gatewayPaymentId || !signature) {
            const failedId = String(error?.metadata || "").match(/pay_[A-Za-z0-9]{6,40}/)?.[0] || "";
            return goTo("Failed", { reason: String(error?.description || "").slice(0, 200), paymentId: failedId });
        }

        const paymentInfo = await this.#dbObj.findOne({ query: { orderRef, gatewayOrderId: String(gatewayOrderId) } });
        const payment     = paymentInfo.sts ? paymentInfo.rslt.record : null;
        const isValid     = payment && gateway.verifyPayment({ gatewayOrderId: payment.gatewayOrderId, gatewayPaymentId: String(gatewayPaymentId), signature });
        if (!isValid) {
            return goTo("Unverified");
        }
        const orderInfo = await this.confirmPaid(payment, String(gatewayPaymentId), "checkout");
        return goTo(orderInfo.sts ? "Paid" : "Unverified");
    }

    /**
    * @async
    * @function reportOutcome
    * @description Saves a failed or cancelled payment try.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX", status: "Failed", reason: "Card declined" } }
    */
    async reportOutcome(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment outcome failed - ${this.#errorMsg.msg}` };
        }

        const { status, reason, gatewayPaymentId } = req.body;
        const paymentInfo = await this.getOwnPayment(req);
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        const updInfo = await this.recordOutcome(paymentInfo.rslt, { status, reason, gatewayPaymentId, source: "checkout" });
        if (!updInfo.sts) {
            return updInfo;
        }
        const isSaved = (updInfo.rslt.count > 0);
        return { sts: true, msg: isSaved ? `Payment marked as ${status}` : "Payment is already completed", rslt: { status: isSaved ? status : "Paid" }, error: [] };
    }

    /**
    * @async
    * @function mockPay
    * @description Mock mode only: plays the role of the Razorpay popup after a successful payment.
    * @param {JSON} req
    * @example { body: { orderRef: "AQM-20261222-7KQ2MX" } }
    */
    async mockPay(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Mock payment failed - ${this.#errorMsg.msg}` };
        }

        if (!gateway.isMock) {
            return { sts: false, code: 404, msg: "API not found", rslt: [], error: [] };
        }
        const paymentInfo = await this.getOwnPayment(req);
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        return { sts: true, msg: "Mock payment completed", rslt: gateway.mockPayment(paymentInfo.rslt.gatewayOrderId), error: [] };
    }

    /**
    * @async
    * @function webhook
    * @description Razorpay webhook. The signature is verified and repeated events are ignored.
    * @param {JSON} req - headers: x-razorpay-signature, x-razorpay-event-id
    */
    async webhook(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Webhook failed - ${this.#errorMsg.msg}` };
        }

        if (!gateway.verifyWebhook(req.rawBody || "", req.headers["x-razorpay-signature"])) {
            return { sts: false, code: 400, msg: "Invalid webhook signature", rslt: [], error: [] };
        }
        const eventId   = String(req.headers["x-razorpay-event-id"] || "");
        const eventName = String(req.body.event || "");
        if (!eventId || !eventName) {
            return { sts: false, code: 400, msg: "Webhook event details are missing", rslt: [], error: [] };
        }

        const eventInfo = await this.#dbObj.findOneAndUpdate({ collection: "webhookEvent", query: { eventId }, updInfo: { $setOnInsert: { eventId, event: eventName } }, options: { upsert: true } });
        if (!eventInfo.sts) {
            return eventInfo;
        }
        if (eventInfo.rslt.record.isProcessed) {
            return { sts: true, msg: "Event already processed", rslt: [], error: [] };
        }

        const processInfo = await this.processEvent(eventName, req.body.payload?.payment?.entity);
        if (!processInfo.sts) {
            return processInfo;
        }
        //Set last: if processing fails, the gateway sends the event again and it is retried.
        const doneInfo = await this.#dbObj.findOneAndUpdate({ collection: "webhookEvent", query: { eventId }, updInfo: { $set: { isProcessed: true } } });
        return doneInfo.sts ? { sts: true, msg: "Event processed", rslt: [], error: [] } : doneInfo;
    }

    async processEvent(eventName, entity) {
        const ignored = { sts: true, msg: "Event ignored", rslt: [], error: [] };
        if (!["payment.captured", "order.paid", "payment.failed"].includes(eventName) || !entity?.order_id) {
            return ignored;
        }

        const paymentInfo = await this.#dbObj.findOne({ query: { gatewayOrderId: String(entity.order_id) } });
        if (!paymentInfo.sts) {
            return paymentInfo;
        }
        if (paymentInfo.rslt.count === 0) {
            console.warn(`Webhook ${eventName}: no payment found for ${entity.order_id}`);
            return ignored;
        }

        const payment = paymentInfo.rslt.record;
        if (eventName === "payment.failed") {
            return await this.recordOutcome(payment, { status: "Failed", reason: String(entity.error_description || "").slice(0, 300), gatewayPaymentId: String(entity.id), source: "webhook" });
        }
        if ((entity.amount !== payment.amount) || (entity.currency !== payment.currency)) {
            console.error(`Webhook ${eventName}: amount does not match for ${payment.orderRef}`);
            return ignored;
        }
        return await this.confirmPaid(payment, String(entity.id), "webhook");
    }

    /**
    * @async
    * @function adminSearch
    * @description Search all payments by order reference or gateway id.
    * @param {JSON} req
    * @example { body: { searchVal: "AQM", status: "Paid", refundRequired: false, page: 1, perPage: 10 } }
    */
    async adminSearch(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Payment search failed - ${this.#errorMsg.msg}` };
        }

        const { searchVal, status, refundRequired, page, perPage } = req.body;
        const query = { ...(status ? { status } : {}), ...((refundRequired !== undefined) ? { refundRequired } : {}) };
        if (searchVal) {
            const pattern = common.toPattern(searchVal);
            query.$or = [{ orderRef: pattern }, { gatewayPaymentId: pattern }, { gatewayOrderId: pattern }];
        }
        return await this.#dbObj.paginate({ query, page, perPage, sort: { updatedDate: -1, _id: -1 }, populate: [{ path: "userId", select: "name email" }] });
    }
};
