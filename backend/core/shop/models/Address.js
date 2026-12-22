//package includes
const { mongoose } = require("@npm");

//our includes
const { maxAddresses } = require("@config/global");
const errorMessage     = require("@middlewares/errorMessage");
const dbQuery          = require("@db/query");
const indiaPost        = require("@xternal/indiaPost");
const validate         = require("@core/shop/validation/address");

//Saved delivery addresses. A customer only ever reaches their own records. Orders keep their own copy.
module.exports = class Address {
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
    * @function getOwn
    * @description One saved address of the customer. Used by Order.
    * @param {ObjectId} userId
    * @param {String} addressId
    */
    async getOwn(userId, addressId) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Address details failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.#dbObj.findOne({ query: { _id: addressId, userId, transSts: 1 } });
        if (!findInfo.sts) {
            return findInfo;
        }
        if (findInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Address not found. Please choose another one.", rslt: [], error: [] };
        }
        return { sts: true, msg: "Address", rslt: findInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function list
    * @description Saved addresses. The default comes first, then the last used one, so the first can be preselected at checkout.
    * @param {JSON} req
    */
    async list(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Address list failed - ${this.#errorMsg.msg}` };
        }

        const { userId } = req.session;
        const [findInfo, customerInfo] = await Promise.all([
            this.#dbObj.find({ query: { userId, transSts: 1 }, sort: { lastUsedDate: -1, _id: -1 } }),
            this.#dbObj.findOne({ collection: "customer", query: { _id: userId }, project: "defaultAddressId" })
        ]);
        if (!findInfo.sts) {
            return findInfo;
        }
        if (!customerInfo.sts) {
            return customerInfo;
        }
        const defaultId = String(customerInfo.rslt.record?.defaultAddressId || "");
        const addresses = findInfo.rslt.record.map(item => ({ ...item, isDefault: (String(item._id) === defaultId) }));
        return { sts: true, msg: "Addresses", rslt: [...addresses.filter(item => item.isDefault), ...addresses.filter(item => !item.isDefault)], error: [] };
    }

    /**
    * @async
    * @function addUpd
    * @description Adds an address, or updates it when proId is sent.
    * @param {JSON} req
    * @example { body: { label: "Home", fullName: "Asha", mobileNo: "9876543210", line1: "12 Beach Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001" } }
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

        const { userId } = req.session;
        const { proId, ...data } = req.body;
        if (proId) {
            const updInfo = await this.#dbObj.findOneAndUpdate({ query: { _id: proId, userId, transSts: 1 }, updInfo: { $set: { ...data, updatedBy: userId } } });
            if (!updInfo.sts) {
                return updInfo;
            }
            if (updInfo.rslt.count === 0) {
                return { sts: false, code: 404, msg: "Address not found", rslt: [], error: [] };
            }
            return { sts: true, msg: "Address updated", rslt: updInfo.rslt.record, error: [] };
        }

        const sameInfo = await this.#dbObj.countDocuments({ query: { ...data, userId, transSts: 1 } });
        if (!sameInfo.sts) {
            return sameInfo;
        }
        if (sameInfo.rslt > 0) {
            return { sts: false, code: 409, msg: "This address is already saved", rslt: [], error: [] };
        }
        const countInfo = await this.#dbObj.countDocuments({ query: { userId, transSts: 1 } });
        if (!countInfo.sts) {
            return countInfo;
        }
        if (countInfo.rslt >= maxAddresses) {
            return { sts: false, code: 409, msg: `You can save up to ${maxAddresses} addresses. Delete one first.`, rslt: [], error: [] };
        }
        const insInfo = await this.#dbObj.insert({ query: { ...data, userId, createdBy: userId } });
        if (!insInfo.sts) {
            return insInfo;
        }
        //Several requests at the same moment can all pass the count above. Those that came too late are taken back.
        const earlierInfo = await this.#dbObj.countDocuments({ query: { userId, transSts: 1, _id: { $lt: insInfo.rslt._id } } });
        if (earlierInfo.sts && (earlierInfo.rslt >= maxAddresses)) {
            await this.#dbObj.findOneAndUpdate({ query: { _id: insInfo.rslt._id }, updInfo: { $set: { transSts: 0 } } });
            return { sts: false, code: 409, msg: `You can save up to ${maxAddresses} addresses. Delete one first.`, rslt: [], error: [] };
        }
        return { sts: true, code: 201, msg: "Address saved", rslt: insInfo.rslt, error: [] };
    }

    /**
    * @async
    * @function setDefault
    * @description Makes one address the default. It is stored on the customer, so there can never be two.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async setDefault(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Default address failed - ${this.#errorMsg.msg}` };
        }

        const { userId } = req.session;
        const ownInfo = await this.getOwn(userId, req.body.proId);
        if (!ownInfo.sts) {
            return ownInfo;
        }
        const updInfo = await this.#dbObj.findOneAndUpdate({ collection: "customer", query: { _id: userId }, updInfo: { $set: { defaultAddressId: ownInfo.rslt._id } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        return { sts: true, msg: "Default address changed", rslt: [], error: [] };
    }

    /**
    * @async
    * @function delete
    * @description Soft delete. Old orders are not changed.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async delete(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Delete failed - ${this.#errorMsg.msg}` };
        }

        const { userId } = req.session;
        const { proId }  = req.body;
        const updInfo = await this.#dbObj.findOneAndUpdate({ query: { _id: proId, userId, transSts: 1 }, updInfo: { $set: { transSts: 0, updatedBy: userId } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Address not found", rslt: [], error: [] };
        }
        await this.#dbObj.findOneAndUpdate({ collection: "customer", query: { _id: userId, defaultAddressId: proId }, updInfo: { $set: { defaultAddressId: null } } });
        return { sts: true, msg: "Address deleted", rslt: [], error: [] };
    }

    /**
    * @async
    * @function getByPincode
    * @description City and state of a pincode. When the service is not available the customer types them.
    * @param {JSON} req
    * @example { body: { pincode: "600001" } }
    */
    async getByPincode(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Pincode lookup failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.getByPincode(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        return await indiaPost.getByPincode(req.body.pincode);
    }

    /**
    * @async
    * @function markUsed
    * @description Remembers the address of the last order, so it is offered first next time.
    * @param {ObjectId} userId
    * @param {ObjectId} addressId
    */
    async markUsed(userId, addressId) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Address update failed - ${this.#errorMsg.msg}` };
        }

        return await this.#dbObj.findOneAndUpdate({ query: { _id: addressId, userId, transSts: 1 }, updInfo: { $set: { lastUsedDate: new Date() } } });
    }

    /**
    * @async
    * @function saveFromOrder
    * @description Saves the address typed at checkout. The same address is not saved twice.
    * @param {ObjectId} userId
    * @param {JSON} address
    * @param {String} label
    */
    async saveFromOrder(userId, address, label) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Address save failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.#dbObj.findOne({ query: { userId, transSts: 1, ...address }, project: "_id" });
        if (!findInfo.sts) {
            return findInfo;
        }
        if (findInfo.rslt.count > 0) {
            return await this.markUsed(userId, findInfo.rslt.record._id);
        }
        const insInfo = await this.addUpd({ session: { userId }, body: { ...address, label } });
        return insInfo.sts ? await this.markUsed(userId, insInfo.rslt._id) : insInfo;
    }
};
