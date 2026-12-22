//package includes
const { mongoose } = require("@npm");

//our includes
const { maxStock, lowStockLimit } = require("@config/global");
const errorMessage                = require("@middlewares/errorMessage");
const common                      = require("@utils/common");
const { saveImage }               = require("@utils/file");
const dbQuery                     = require("@db/query");
const master                      = require("@core/common/models/Master");
const validate                    = require("@core/shop/validation/product");

//_id is added last so that equal values keep a fixed order between pages.
const sortList = {
    newest: { createdDate: -1, _id: -1 },
    priceLow: { price: 1, _id: 1 },
    priceHigh: { price: -1, _id: 1 },
    name: { name: 1, _id: 1 }
};
const populate = { path: "category", select: "name slug status" };

module.exports = class Product {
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

    async getSearchQuery(searchVal) {
        if (!searchVal) {
            return {};
        }
        const pattern = common.toPattern(searchVal);
        return { $or: [{ name: pattern }, { description: pattern }] };
    }

    async getPriceQuery({ minPrice, maxPrice, minDiscount, onOffer }) {
        const query = {};
        if ((minPrice !== undefined) || (maxPrice !== undefined)) {
            query.price = { ...(minPrice !== undefined ? { $gte: minPrice } : {}), ...(maxPrice !== undefined ? { $lte: maxPrice } : {}) };
        }
        //A product without mrp is never on offer.
        if (minDiscount) {
            query.mrp   = { $gt: 0 };
            query.$expr = { $lte: [{ $multiply: ["$price", 100] }, { $multiply: ["$mrp", 100 - minDiscount] }] };
        } else if (onOffer) {
            query.$expr = { $gt: ["$mrp", "$price"] };
        }
        return query;
    }

    /**
    * @async
    * @function search
    * @description Store search. Only active products of active categories are returned.
    * @param {JSON} req
    * @example { body: { searchVal: "prawns", categories: [], minPrice: 100, maxPrice: 500, minDiscount: 10, inStock: true, sortBy: "priceLow", page: 1, perPage: 12 } }
    */
    async search(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Product search failed - ${this.#errorMsg.msg}` };
        }

        const { searchVal, category, categories, isFeatured, isFreshCatch, inStock, sortBy, page, perPage } = req.body;
        const selected     = [...(categories || []), ...(category ? [category] : [])];
        const categoryInfo = await this.#dbObj.find({ collection: "category", query: { transSts: 1, status: "Active", ...(selected.length ? { _id: { $in: selected } } : {}) }, project: "_id" });
        if (!categoryInfo.sts) {
            return categoryInfo;
        }

        const searchQuery = await this.getSearchQuery(searchVal);
        const priceQuery  = await this.getPriceQuery(req.body);
        const query       = { transSts: 1, status: "Active", category: { $in: categoryInfo.rslt.record.map(item => item._id) }, ...searchQuery, ...priceQuery };
        if (isFeatured !== undefined) {
            query.isFeatured = isFeatured;
        }
        if (isFreshCatch !== undefined) {
            query.isFreshCatch = isFreshCatch;
        }
        if (inStock) {
            query.stockQty = { $gt: 0 };
        }
        return await this.#dbObj.paginate({ query, page, perPage, sort: sortList[sortBy], populate, collation: (sortBy === "name") ? { locale: "en", strength: 2 } : null });
    }

    /**
    * @async
    * @function adminSearch
    * @description Admin search, including inactive products.
    * @param {JSON} req
    * @example { body: { searchVal: "", category: "6b2a2e2be3eb154a8bedf45a", status: "Active", page: 1, perPage: 10 } }
    */
    async adminSearch(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Product search failed - ${this.#errorMsg.msg}` };
        }

        const { searchVal, category, status, lowStock, page, perPage } = req.body;
        const searchQuery = await this.getSearchQuery(searchVal);
        const query       = { transSts: 1, ...(category ? { category } : {}), ...(status ? { status } : {}), ...(lowStock ? { stockQty: { $lte: lowStockLimit } } : {}), ...searchQuery };
        return await this.#dbObj.paginate({ query, page, perPage, sort: lowStock ? { stockQty: 1, _id: 1 } : sortList.newest, populate });
    }

    /**
    * @async
    * @function getById
    * @description Product details for the store. Inactive products are not found.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async getById(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Product details failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.adminGetById(req);
        if (!findInfo.sts) {
            return findInfo;
        }
        if ((findInfo.rslt.status !== "Active") || (findInfo.rslt.category?.status !== "Active")) {
            return { sts: false, code: 404, msg: "Product not found", rslt: [], error: [] };
        }
        return findInfo;
    }

    /**
    * @async
    * @function adminGetById
    * @description Product details with its category, including inactive products.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async adminGetById(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Product details failed - ${this.#errorMsg.msg}` };
        }

        const findInfo = await this.#dbObj.findOne({ query: { _id: req.body.proId, transSts: 1 }, populate });
        if (!findInfo.sts) {
            return findInfo;
        }
        if (findInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Product not found", rslt: [], error: [] };
        }
        return { sts: true, msg: "Product details", rslt: findInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function addUpd
    * @description Adds a product, or updates it when proId is sent. Leaving out stockQty on update keeps the current stock.
    * @param {JSON} req
    * @example { body: { name: "Seer Fish", description: "Thick cut steaks", category: "6b2a2e2be3eb154a8bedf45a", image: "/images/products/seer-fish.jpg", price: 899, mrp: 1050, unit: "kg", stockQty: 25 } }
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

        const categoryInfo = await this.#dbObj.findOne({ collection: "category", query: { _id: req.body.category, transSts: 1 }, project: "_id" });
        if (!categoryInfo.sts) {
            return categoryInfo;
        }
        if (categoryInfo.rslt.count === 0) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: { category: "Select a valid category" } };
        }

        if (req.body.stockQty === undefined) {
            delete req.body.stockQty;
        }
        return await this.#masterObj.addUpd(req);
    }

    /**
    * @async
    * @function addStock
    * @description Adds to the current stock in one atomic step, so orders placed at the same moment are not lost.
    * @param {JSON} req
    * @example { body: { proId: "6b2a2e2be3eb154a8bedf45a", qty: 20 } }
    */
    async addStock(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Add stock failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.addStock(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { proId, qty } = req.body;
        const updInfo = await this.#dbObj.findOneAndUpdate({
            query: { _id: proId, transSts: 1, stockQty: { $lte: maxStock - qty } },
            updInfo: { $inc: { stockQty: qty }, $set: { updatedBy: req.session.userId } }
        });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            const findInfo = await this.adminGetById(req);
            return findInfo.sts ? { sts: false, code: 409, msg: `Stock cannot be more than ${maxStock}`, rslt: [], error: [] } : findInfo;
        }
        const { name, stockQty } = updInfo.rslt.record;
        return { sts: true, msg: `${name} now has ${stockQty} in stock`, rslt: updInfo.rslt.record, error: [] };
    }

    /**
    * @async
    * @function uploadImage
    * @description Saves a base64 image and returns its path.
    * @param {JSON} req
    * @example { body: { file: "data:image/png;base64,..." } }
    */
    async uploadImage(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Image upload failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.uploadImage(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const fileInfo = await saveImage(req.body.file);
        if (!fileInfo.sts) {
            return fileInfo;
        }
        return { sts: true, code: 201, msg: "Image uploaded", rslt: fileInfo.rslt, error: [] };
    }
};
