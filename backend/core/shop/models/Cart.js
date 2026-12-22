//package includes
const { mongoose } = require("@npm");

//our includes
const { env }      = require("@config/global");
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");
const dbQuery      = require("@db/query");
const validate     = require("@core/shop/validation/cart");

module.exports = class Cart {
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

    async isActive(product) {
        return (product?.transSts === 1) && (product.status === "Active") && (product.category?.transSts === 1) && (product.category?.status === "Active");
    }

    //Explains why an item cannot be ordered. Empty when it is fine.
    async getIssue(product, qty) {
        const isActive = await this.isActive(product);
        if (!isActive) {
            return "This product is no longer available";
        }
        if (product.stockQty === 0) {
            return "Out of stock";
        }
        if (qty > env.maxQtyPerItem) {
            return `You can order up to ${env.maxQtyPerItem} per item`;
        }
        return (product.stockQty < qty) ? `Only ${product.stockQty} left in stock` : "";
    }

    async checkStock(productId, qty) {
        const findInfo = await this.#dbObj.findOne({ collection: "product", query: { _id: productId }, populate: { path: "category", select: "status transSts" } });
        if (!findInfo.sts) {
            return findInfo;
        }

        const product  = findInfo.rslt.record;
        const isActive = await this.isActive(product);
        if (!isActive) {
            return { sts: false, code: 404, msg: "Product not found", rslt: [], error: [] };
        }
        if (qty > env.maxQtyPerItem) {
            return { sts: false, code: 409, msg: `You can order up to ${env.maxQtyPerItem} per item`, rslt: [], error: [] };
        }
        if (qty > product.stockQty) {
            const msg = (product.stockQty === 0) ? `${product.name} is out of stock` : `Only ${product.stockQty} of ${product.name} left in stock`;
            return { sts: false, code: 409, msg, rslt: [], error: [] };
        }
        return { sts: true, msg: "Stock available", rslt: product, error: [] };
    }

    /**
    * @async
    * @function getDetails
    * @description Cart joined with live product data. Prices and totals are always calculated here.
    * @param {ObjectId} userId
    */
    async getDetails(userId) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Cart details failed - ${this.#errorMsg.msg}` };
        }

        const cartInfo = await this.#dbObj.findOne({ query: { userId } });
        if (!cartInfo.sts) {
            return cartInfo;
        }
        const saved       = cartInfo.rslt.record?.items || [];
        const productInfo = await this.#dbObj.find({ collection: "product", query: { _id: { $in: saved.map(item => item.productId) } }, populate: { path: "category", select: "status transSts" } });
        if (!productInfo.sts) {
            return productInfo;
        }

        const products = new Map(productInfo.rslt.record.map(item => [String(item._id), item]));
        const items    = [];
        for (const { productId, qty } of saved) {
            const product = products.get(String(productId));
            if (!product) {
                continue;
            }
            items.push({
                productId,
                name: product.name,
                image: product.image,
                unit: product.unit,
                unitPrice: product.price,
                qty,
                stockQty: product.stockQty,
                lineTotal: common.lineTotal(product.price, qty),
                issue: await this.getIssue(product, qty)
            });
        }
        const rslt = {
            //Goes up with every order, so one cart can be ordered only once.
            cartNo: cartInfo.rslt.record?.cartNo || 0,
            items,
            ...common.calculateTotals(items),
            itemCount: items.reduce((total, item) => total + item.qty, 0),
            freeDeliveryAbove: env.freeDeliveryAbove,
            canCheckout: (items.length > 0) && items.every(item => !item.issue)
        };
        return { sts: true, msg: "Cart", rslt, error: [] };
    }

    /**
    * @async
    * @function get
    * @description Cart of the logged in customer.
    * @param {JSON} req
    */
    async get(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Cart details failed - ${this.#errorMsg.msg}` };
        }

        return await this.getDetails(req.session.userId);
    }

    /**
    * @async
    * @function add
    * @description Adds a product, or increases its quantity when it is already in the cart.
    * @param {JSON} req
    * @example { body: { productId: "6b2a2e2be3eb154a8bedf45a", qty: 1 } }
    */
    async add(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Add to cart failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.qty(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { userId }         = req.session;
        const { productId, qty } = req.body;
        const cartInfo = await this.#dbObj.findOne({ query: { userId } });
        if (!cartInfo.sts) {
            return cartInfo;
        }
        const current   = cartInfo.rslt.record?.items.find(item => String(item.productId) === productId)?.qty || 0;
        const stockInfo = await this.checkStock(productId, current + qty);
        if (!stockInfo.sts) {
            return stockInfo;
        }

        //The limit is part of the query, so many requests at the same moment cannot pass it.
        const increase = () => this.#dbObj.findOneAndUpdate({ query: { userId, items: { $elemMatch: { productId, qty: { $lte: env.maxQtyPerItem - qty } } } }, updInfo: { $inc: { "items.$.qty": qty } } });
        const push     = (options) => this.#dbObj.findOneAndUpdate({ query: { userId, "items.productId": { $ne: productId } }, updInfo: { $push: { items: { productId, qty } } }, options });
        let updInfo = await increase();
        if (updInfo.sts && (updInfo.rslt.count === 0)) {
            updInfo = await push({ upsert: true });
            //409: another request created the cart or added this product at the same moment.
            if (updInfo.code === 409) {
                updInfo = await increase();
                if (updInfo.sts && (updInfo.rslt.count === 0)) {
                    updInfo = await push();
                }
            }
        }
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return { sts: false, code: 409, msg: `You can order up to ${env.maxQtyPerItem} per item`, rslt: [], error: [] };
        }
        const detailInfo = await this.getDetails(userId);
        return detailInfo.sts ? { ...detailInfo, msg: "Added to cart" } : detailInfo;
    }

    /**
    * @async
    * @function update
    * @description Sets the quantity of a cart item.
    * @param {JSON} req
    * @example { body: { productId: "6b2a2e2be3eb154a8bedf45a", qty: 3 } }
    */
    async update(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Cart update failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.qty(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { userId }         = req.session;
        const { productId, qty } = req.body;
        const cartInfo = await this.#dbObj.findOne({ query: { userId } });
        if (!cartInfo.sts) {
            return cartInfo;
        }
        //Taking less is always allowed, also when the stock is now lower than the cart.
        const current = cartInfo.rslt.record?.items.find(item => String(item.productId) === productId)?.qty || 0;
        if (qty > current) {
            const stockInfo = await this.checkStock(productId, qty);
            if (!stockInfo.sts) {
                return stockInfo;
            }
        }

        const updInfo = await this.#dbObj.findOneAndUpdate({ query: { userId, "items.productId": productId }, updInfo: { $set: { "items.$.qty": qty } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        if (updInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "Product is not in your cart", rslt: [], error: [] };
        }
        const detailInfo = await this.getDetails(userId);
        return detailInfo.sts ? { ...detailInfo, msg: "Cart updated" } : detailInfo;
    }

    /**
    * @async
    * @function remove
    * @description Removes a product from the cart.
    * @param {JSON} req
    * @example { body: { productId: "6b2a2e2be3eb154a8bedf45a" } }
    */
    async remove(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Remove from cart failed - ${this.#errorMsg.msg}` };
        }

        const { userId } = req.session;
        const updInfo = await this.#dbObj.findOneAndUpdate({ query: { userId }, updInfo: { $pull: { items: { productId: req.body.productId } } } });
        if (!updInfo.sts) {
            return updInfo;
        }
        const detailInfo = await this.getDetails(userId);
        return detailInfo.sts ? { ...detailInfo, msg: "Removed from cart" } : detailInfo;
    }

    /**
    * @async
    * @function closeCart
    * @description Empties the cart after an order was created.
    * @param {ObjectId} userId
    * @param {Number} cartNo - only this cart is emptied, not one that was started later
    */
    async closeCart(userId, cartNo) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Cart clear failed - ${this.#errorMsg.msg}` };
        }

        return await this.#dbObj.findOneAndUpdate({ query: { userId, cartNo: (cartNo === 0) ? { $in: [0, null] } : cartNo }, updInfo: { $set: { items: [] }, $inc: { cartNo: 1 } } });
    }
};
