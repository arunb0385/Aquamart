//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");
const { regex }    = require("@config/global");

exports.signUp = async(proInfo) => {
    try {
        const errors = {};
        const { name = "", email = "", mobileNo = "", password = "" } = proInfo;

        if (name.length < 2) {
            errors.name = "Name must be at least 2 characters";
        }

        if (!email) {
            errors.email = "Email is required";
        } else if (!common.isValidEmail(email)) {
            errors.email = "Enter a valid email address";
        }

        if (!regex.mobile.test(mobileNo)) {
            errors.mobileNo = "Enter a valid 10-digit mobile number";
        }

        if (!regex.password.test(password)) {
            errors.password = "Use 8 to 72 characters with uppercase, lowercase, number and special character";
        } else if (Buffer.byteLength(password) > 72) {
            //bcrypt reads 72 bytes only. Letters of many languages need 3 bytes each.
            errors.password = "This password is too long. Use fewer characters.";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - sign up", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};

exports.signIn = async(proInfo) => {
    try {
        const errors = {};
        const { email = "", password = "" } = proInfo;

        if (!email) {
            errors.email = "Email is required";
        } else if (!common.isValidEmail(email)) {
            errors.email = "Enter a valid email address";
        }

        if (!password) {
            errors.password = "Password is required";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - sign in", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
