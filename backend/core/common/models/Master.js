//package includes
const { mongoose } = require("@npm");

//our includes
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");
const dbQuery      = require("@db/query");

//Shared CRUD for simple collections. Category and Product use it.
module.exports = class Master {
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
    * @function getById
    * @description Returns one live record.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async getById(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Get details failed - ${this.#errorMsg.msg}` };
        }

        const label    = common.strFirstCap(this.#collection);
        const findInfo = await this.#dbObj.findOne({ query: { _id: req.body.proId, transSts: 1 } });
        if (!findInfo.sts) {
            return findInfo;
        }
        if (findInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: `${label} not found`, rslt: [], error: [] };
        }
        return { sts: true, msg: `${label} details`, rslt: findInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function addUpd
    * @description Adds a record, or updates it when proId is sent. The name must be unique among live records.
    * @param {JSON} req
    * @example { body: { proId: "optional", name: "Sea Fish", status: "Active" } }
    */
    async addUpd(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Add/update failed - ${this.#errorMsg.msg}` };
        }

        const label = common.strFirstCap(this.#collection);
        const { proId, editNo, ...data } = req.body;
        data.slug = common.toSlug(data.name);
        const existInfo = await this.#dbObj.findOne({ query: { slug: data.slug, transSts: 1, ...(proId ? { _id: { $ne: proId } } : {}) }, project: "_id" });
        if (!existInfo.sts) {
            return existInfo;
        }
        if (existInfo.rslt.count > 0) {
            return { sts: false, code: 409, msg: `${label} already exists`, rslt: [], error: { name: "This name is already used" } };
        }

        if (!proId) {
            const insInfo = await this.#dbObj.insert({ query: { ...data, createdBy: req.session.userId } });
            if (!insInfo.sts) {
                return insInfo;
            }
            return { sts: true, code: 201, msg: `${label} added successfully`, rslt: insInfo.rslt, error: [] };
        }

        //editNo counts the edits. When it is sent, the record must not have been edited by someone else in the meantime.
        const version = (editNo === undefined) ? {} : { editNo: (editNo === 0) ? { $in: [0, null] } : editNo };
        const updInfo = await this.#dbObj.findOneAndUpdate({ query: { _id: proId, transSts: 1, ...version }, updInfo: { $set: { ...data, updatedBy: req.session.userId }, $inc: { editNo: 1 } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            const findInfo = await this.#dbObj.countDocuments({ query: { _id: proId, transSts: 1 } });
            if (findInfo.rslt > 0) {
                return { sts: false, code: 409, msg: "Someone else changed this at the same time. Close this window and open it again to see the latest version.", rslt: [], error: [] };
            }
            return { sts: false, code: 404, msg: `${label} not found`, rslt: [], error: [] };
        }
        return { sts: true, msg: `${label} updated successfully`, rslt: updInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function delete
    * @description Soft delete (transSts 0), so old orders keep their product reference.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async delete(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Delete failed - ${this.#errorMsg.msg}` };
        }

        const label   = common.strFirstCap(this.#collection);
        const updInfo = await this.#dbObj.findOneAndUpdate({ query: { _id: req.body.proId, transSts: 1 }, updInfo: { $set: { transSts: 0, updatedBy: req.session.userId } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: `${label} not found`, rslt: [], error: [] };
        }
        return { sts: true, msg: `${label} deleted successfully`, rslt: [], error: [] };
    }
};
