//Package includes.
const { isEmpty } = require("@npm");

//Our's includes.
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");

exports.addUpd = async(proInfo) => {
    try {
        const errors = {};
        const { name = "", image = "" } = proInfo;

        if (name.length < 2) {
            errors.name = "Name must be at least 2 characters";
        } else if (!common.toSlug(name)) {
            errors.name = "Name must contain English letters or numbers";
        }

        if (image && !common.isValidImage(image)) {
            errors.image = "Upload an image or enter a valid http(s) image URL";
        }

        if (!isEmpty(errors)) {
            return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
        }
        return { sts: true, msg: "Validation Success - category add upd", rslt: [], error: {} };
    } catch (error) {
        return await errorMessage(error);
    }
};
