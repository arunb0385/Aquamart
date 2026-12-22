//package includes
const { mongoose } = require("@npm");

//our includes
const errorMessage = require("@middlewares/errorMessage");
const dbQuery      = require("@db/query");
const master       = require("@core/common/models/Master");
const validate     = require("@core/shop/validation/category");

module.exports = class Category {
    #collection = false;
    #dbObj      = false;
    #masterObj  = false;
    #isValid    = false;
    #models     = false;
    #errorMsg   = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        try {
            this.#collection = collection;
            this.#dbObj      = new dbQuery(this.#collection);
            this.#masterObj  = new master(this.#collection);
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
    * @function list
    * @description Active categories for the store.
    * @param {JSON} req
    */
    async list(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Category list failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.#dbObj.find({ query: { transSts: 1, status: "Active" }, project: "name slug description image", sort: { name: 1 } });
        if (!findInfo.sts) {
            return findInfo;
        }
        return { sts: true, msg: "Categories", rslt: findInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function adminList
    * @description All categories with the number of products in each.
    * @param {JSON} req
    */
    async adminList(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Category list failed - ${this.#errorMsg.msg}` };
        }

        const [findInfo, countInfo] = await Promise.all([
            this.#dbObj.find({ query: { transSts: 1 }, sort: { name: 1 } }),
            this.#dbObj.aggregate({ collection: "product", pipeline: [{ $match: { transSts: 1 } }, { $group: { _id: "$category", total: { $sum: 1 } } }] })
        ]);
        if (!findInfo.sts) {
            return findInfo;
        }
        if (!countInfo.sts) {
            return countInfo;
        }
        const totals = Object.fromEntries(countInfo.rslt.map(item => [String(item._id), item.total]));
        return { sts: true, msg: "Categories", rslt: findInfo.rslt.record.map(item => ({ ...item, productCount: totals[item._id] || 0 })), error: [] };
    }

    /**
    * @async
    * @function addUpd
    * @description Adds a category, or updates it when proId is sent.
    * @param {JSON} req
    * @example { body: { name: "Sea Fish", description: "", image: "", status: "Active" } }
    */
    async addUpd(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Add/update failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.addUpd(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        return await this.#masterObj.addUpd(req);
    }

    /**
    * @async
    * @function delete
    * @description Deletes a category that has no products.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async delete(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Delete failed - ${this.#errorMsg.msg}` };
        }

        const countInfo = await this.#dbObj.countDocuments({ collection: "product", query: { category: req.body.proId, transSts: 1 } });
        if (!countInfo.sts) {
            return countInfo;
        }
        if (countInfo.rslt > 0) {
            return { sts: false, code: 409, msg: `This category has ${countInfo.rslt} product(s). Move or delete them first.`, rslt: [], error: [] };
        }
        return await this.#masterObj.delete(req);
    }
};
