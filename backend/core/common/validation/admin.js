//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");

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
