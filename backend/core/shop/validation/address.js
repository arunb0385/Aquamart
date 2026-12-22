//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage      = require("@middlewares/errorMessage");
const { regex, states } = require("@config/global");

//Address checks shared with order. The prefix is added to the field names, for example "address.".
exports.getAddressErrors = async(proInfo, prefix = "") => {
    const errors = {};
    const { fullName = "", mobileNo = "", line1 = "", city = "", state = "", pincode = "" } = proInfo;

    if (fullName.length < 2) {
        errors[`${prefix}fullName`] = "Full name must be at least 2 characters";
    }

    if (!regex.mobile.test(mobileNo)) {
        errors[`${prefix}mobileNo`] = "Enter a valid 10-digit mobile number";
    }

    if (line1.length < 5) {
        errors[`${prefix}line1`] = "Address must be at least 5 characters";
    }

    if (city.length < 2) {
        errors[`${prefix}city`] = "City must be at least 2 characters";
    }

    if (!states.includes(state)) {
        errors[`${prefix}state`] = "Select a state";
    }

    if (!regex.pincode.test(pincode)) {
        errors[`${prefix}pincode`] = "Enter a valid 6-digit pincode";
    }
    return errors;
};

exports.addUpd = async(proInfo) => {
    try {
        const errors = await exports.getAddressErrors(proInfo);

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - address add upd", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};

exports.getByPincode = async(proInfo) => {
    try {
        const errors = {};
        const { pincode = "" } = proInfo;

        if (!regex.pincode.test(pincode)) {
            errors.pincode = "Enter a valid 6-digit pincode";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - pincode", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
