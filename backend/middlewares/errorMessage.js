/**
 * @file errorMessage.js
 * @description Converts any error into { sts, code, msg, rslt, error }. Unknown errors are logged here and never shown to the client.
 * @example const errorInfo = await errorMessage(error);
 */
const checkFields = "Please check the highlighted fields";

module.exports = async(error) => {
    const errorInfo = { sts: false, code: 500, msg: "Something went wrong. Please try again.", rslt: [], error: [] };

    //Db error.
    if (error.name === "ValidationError") {
        const details = Object.fromEntries(Object.entries(error.errors).map(([key, item]) => [key, item.message]));
        return { ...errorInfo, code: 400, msg: checkFields, error: details };
    }
    if (error.name === "CastError") {
        return { ...errorInfo, code: 400, msg: checkFields, error: { [error.path]: "Invalid value" } };
    }
    if (error.code === 11000) {
        return { ...errorInfo, code: 409, msg: "Record already exists", error: Object.fromEntries(Object.keys(error.keyPattern || {}).map(key => [key, "Already exists"])) };
    }

    //Request body error.
    if (error.type === "entity.parse.failed") {
        return { ...errorInfo, code: 400, msg: "Request body is not valid JSON" };
    }
    if (error.type === "entity.too.large") {
        return { ...errorInfo, code: 413, msg: "Request body is too large" };
    }

    //Any other mistake of the client, for example a broken address or an unknown charset.
    if ((error.status >= 400) && (error.status < 500)) {
        return { ...errorInfo, code: error.status, msg: "The request is not valid" };
    }

    console.error(error);
    return errorInfo;
};
