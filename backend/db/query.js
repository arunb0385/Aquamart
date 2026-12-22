/**
 * @file query.js
 * @description Class to handle common database operations. Every method returns { sts, msg, rslt, error } and never throws.
 * "collection" is optional in every method: send it to use another collection than the one given to the constructor.
 */

//package includes
const { mongoose } = require("@npm");

//Our includes
const errorMessage = require("@middlewares/errorMessage");

module.exports = class DBCommon {
    #models   = false;
    #isValid  = false;
    #errorMsg = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        this.#models  = mongoose.models[collection] ? mongoose.models[collection] : false;
        this.#isValid = this.#models ? true : false;
    }

    //Runs one database call and wraps its result.
    async process(collection, msg, dbCall) {
        if (!this.#isValid) {
            return this.#errorMsg;
        }
        try {
            const model = collection ? mongoose.model(collection) : this.#models;
            return { sts: true, msg, rslt: await dbCall(model), error: [] };
        } catch (error) {
            return await errorMessage(error);
        }
    }

    /**
     * @async
     * @function find
     * @returns {JSON} rslt: { count, record: [] }
     * @example await find({ collection: "product", query: { transSts: 1 }, project: "name", sort: { name: 1 }, limit: 5 });
     */
    async find(proInfo) {
        const { collection = "", query = {}, project = {}, sort = { createdDate: -1 }, limit = 0, populate = [] } = proInfo;
        return this.process(collection, "Records fetched", async(model) => {
            const record = await model.find(query, project).sort(sort).limit(limit).populate(populate).lean();
            return { count: record.length, record };
        });
    }

    /**
     * @async
     * @function findOne
     * @returns {JSON} rslt: { count: 0|1, record: null|{} }
     * @example await findOne({ collection: "customer", query: { email: "asha@example.com" }, project: "name" });
     */
    async findOne(proInfo) {
        const { collection = "", query = {}, project = {}, populate = [] } = proInfo;
        return this.process(collection, "Record fetched", async(model) => {
            const record = await model.findOne(query, project).populate(populate).lean();
            return { count: record ? 1 : 0, record };
        });
    }

    /**
     * @async
     * @function insert
     * @returns {JSON} rslt: the inserted record
     * @example await insert({ collection: "cart", query: { userId, items: [] } });
     */
    async insert(proInfo) {
        const { collection = "", query = {} } = proInfo;
        return this.process(collection, "Record inserted", async(model) => {
            const record = await model.create(query);
            return record.toObject();
        });
    }

    /**
     * @async
     * @function findOneAndUpdate
     * @description Atomic update. count is 0 when the query matched nothing.
     * @returns {JSON} rslt: { count: 0|1, record: null|{} } with the updated record
     * @example await findOneAndUpdate({ query: { _id }, updInfo: { $set: { status: "Active" } }, options: { upsert: true } });
     */
    async findOneAndUpdate(proInfo) {
        const { collection = "", query = {}, updInfo = {}, options = {} } = proInfo;
        return this.process(collection, "Record updated", async(model) => {
            const record = await model.findOneAndUpdate(query, updInfo, { returnDocument: "after", runValidators: true, ...options }).lean();
            return { count: record ? 1 : 0, record };
        });
    }

    /**
     * @async
     * @function countDocuments
     * @returns {JSON} rslt: number
     * @example await countDocuments({ collection: "product", query: { transSts: 1 } });
     */
    async countDocuments(proInfo) {
        const { collection = "", query = {} } = proInfo;
        return this.process(collection, "Records counted", (model) => model.countDocuments(query));
    }

    /**
     * @async
     * @function aggregate
     * @returns {JSON} rslt: []
     * @example await aggregate({ pipeline: [{ $group: { _id: "$status", total: { $sum: 1 } } }] });
     */
    async aggregate(proInfo) {
        const { collection = "", pipeline = [] } = proInfo;
        return this.process(collection, "Data processed", (model) => model.aggregate(pipeline));
    }

    /**
     * @async
     * @function paginate
     * @returns {JSON} rslt: { totRows, totPages, page, perPage, data: [] }
     * @example await paginate({ query: { transSts: 1 }, page: 1, perPage: 10 });
     */
    async paginate(proInfo) {
        const { collection = "", query = {}, page = 1, perPage = 10, sort = { createdDate: -1, _id: -1 }, populate = [], project = {}, collation = null } = proInfo;
        return this.process(collection, "Search completed", async(model) => {
            const result = await model.paginate(query, { page, limit: perPage, sort, populate, projection: project, lean: true, ...(collation ? { collation } : {}) });
            return { totRows: result.totalDocs, totPages: result.totalPages, page: result.page, perPage: result.limit, data: result.docs };
        });
    }
};
