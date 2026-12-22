//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage         = require("@middlewares/errorMessage");
const { getAddressErrors } = require("@core/shop/validation/address");

exports.create = async(proInfo) => {
    try {
        let errors = {};
        const { addressId = "", address } = proInfo;

        if (!addressId && !address) {
            errors.address = "Delivery address is required";
        } else if (!addressId) {
            errors = await getAddressErrors(address, "address.");
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - order create", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
