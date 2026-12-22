//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage = require("@middlewares/errorMessage");
const { env }      = require("@config/global");

exports.qty = async(proInfo) => {
    try {
        const errors = {};
        const { qty = 0 } = proInfo;

        if (!Number.isInteger(qty)) {
            errors.qty = "Quantity must be a whole number";
        } else if (qty < 1) {
            errors.qty = "Quantity must be at least 1";
        } else if (qty > env.maxQtyPerItem) {
            errors.qty = `You can order up to ${env.maxQtyPerItem} per item`;
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - cart quantity", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
