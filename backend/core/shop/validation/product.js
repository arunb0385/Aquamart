//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage        = require("@middlewares/errorMessage");
const common              = require("@utils/common");
const { maxStock, regex } = require("@config/global");

const maxPrice = 1000000;

//Returns the error text for a price, or an empty string.
const checkPrice = (label, value) => {
    if (value < 0) {
        return `${label} cannot be negative`;
    }
    if (value === 0) {
        return `${label} must be more than 0`;
    }
    if (value > maxPrice) {
        return `${label} is too large`;
    }
    return (Math.abs((value * 100) - Math.round(value * 100)) < 1e-6) ? "" : `${label} can have at most 2 decimals`;
};

exports.addUpd = async(proInfo) => {
    try {
        const errors = {};
        const { proId, name = "", description = "", category = "", image = "", price = null, mrp = null, stockQty } = proInfo;

        if (name.length < 2) {
            errors.name = "Name must be at least 2 characters";
        } else if (!common.toSlug(name)) {
            errors.name = "Name must contain English letters or numbers";
        }

        if (description.length < 10) {
            errors.description = "Description must be at least 10 characters";
        }

        if (!regex.objectId.test(category)) {
            errors.category = "Select a category";
        }

        if (!common.isValidImage(image)) {
            errors.image = "Upload an image or enter a valid http(s) image URL";
        }

        const priceError = (price === null) ? "Price is required" : checkPrice("Price", price);
        if (priceError) {
            errors.price = priceError;
        }

        if (mrp !== null) {
            const mrpError = checkPrice("Original price", mrp) || ((mrp < price) ? "Original price cannot be lower than price" : "");
            if (mrpError) {
                errors.mrp = mrpError;
            }
        }

        if (stockQty === undefined) {
            //Leaving it out on update keeps the current stock.
            if (!proId) {
                errors.stockQty = "Stock is required";
            }
        } else if (stockQty === null) {
            errors.stockQty = "Stock is required";
        } else if (stockQty < 0) {
            errors.stockQty = "Stock cannot be negative";
        } else if (!Number.isInteger(stockQty)) {
            errors.stockQty = "Stock must be a whole number";
        } else if (stockQty > maxStock) {
            errors.stockQty = `Stock must be at most ${maxStock}`;
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - product add upd", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};

exports.addStock = async(proInfo) => {
    try {
        const errors = {};
        const { qty = null } = proInfo;

        if (qty === null) {
            errors.qty = "Enter how many to add";
        } else if (!Number.isInteger(qty)) {
            errors.qty = "Quantity must be a whole number";
        } else if (qty < 1) {
            errors.qty = "Quantity must be at least 1";
        } else if (qty > maxStock) {
            errors.qty = `Quantity must be at most ${maxStock}`;
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - add stock", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};

exports.uploadImage = async(proInfo) => {
    try {
        const errors = {};
        const { file = "" } = proInfo;

        if (!file) {
            errors.file = "Image is required";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - image upload", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
