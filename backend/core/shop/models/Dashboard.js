//package includes
const { mongoose } = require("@npm");

//our includes
const { orderStatus, lowStockLimit } = require("@config/global");
const errorMessage                   = require("@middlewares/errorMessage");
const common                         = require("@utils/common");
const dbQuery                        = require("@db/query");

module.exports = class Dashboard {
    #collection = false;
    #dbObj      = false;
    #isValid    = false;
    #models     = false;
    #errorMsg   = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        try {
            this.#collection = collection;
            this.#dbObj      = new dbQuery(this.#collection);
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

    /**
    * @async
    * @function summary
    * @description Cards, low stock and recent orders for the admin dashboard.
    * @param {JSON} req
    */
    async summary(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Dashboard failed - ${this.#errorMsg.msg}` };
        }

        const lowStockQuery = { transSts: 1, status: "Active", stockQty: { $lte: lowStockLimit } };
        const results = await Promise.all([
            this.#dbObj.aggregate({ pipeline: [{ $group: { _id: "$status", total: { $sum: 1 } } }] }),
            //Money received, without payments that have to be refunded.
            this.#dbObj.aggregate({ collection: "payment", pipeline: [{ $match: { status: "Paid", refundRequired: false } }, { $group: { _id: null, amount: { $sum: "$amount" }, total: { $sum: 1 } } }] }),
            this.#dbObj.countDocuments({ collection: "product", query: { transSts: 1 } }),
            this.#dbObj.countDocuments({ collection: "product", query: { transSts: 1, status: "Active" } }),
            this.#dbObj.countDocuments({ collection: "customer", query: { transSts: 1 } }),
            this.#dbObj.countDocuments({ collection: "payment", query: { refundRequired: true } }),
            this.#dbObj.find({ collection: "product", query: lowStockQuery, project: "name image unit stockQty", sort: { stockQty: 1 }, limit: 6 }),
            this.#dbObj.find({ project: "orderRef address.fullName grandTotal status paymentStatus createdDate", limit: 6 }),
            this.#dbObj.countDocuments({ collection: "product", query: lowStockQuery })
        ]);
        const failed = results.find(info => !info.sts);
        if (failed) {
            return failed;
        }

        const [statusCount, revenue, products, activeProducts, customers, refunds, lowStock, recentOrders, lowStockTotal] = results.map(info => info.rslt);
        const countInfo      = Object.fromEntries(statusCount.map(item => [item._id, item.total]));
        const ordersByStatus = orderStatus.map(status => ({ status, total: countInfo[status] || 0 }));
        const rslt = {
            totalOrders: ordersByStatus.reduce((total, item) => total + item.total, 0),
            paidOrders: revenue[0]?.total || 0,
            revenue: common.toRupees(revenue[0]?.amount || 0),
            products,
            activeProducts,
            customers,
            refunds,
            ordersByStatus,
            lowStock: lowStock.record,
            lowStockTotal,
            recentOrders: recentOrders.record
        };
        return { sts: true, msg: "Dashboard", rslt, error: [] };
    }
};
