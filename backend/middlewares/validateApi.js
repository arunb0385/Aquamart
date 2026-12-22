/**
 * @file validateApi.js
 * @description Validates the request body with the zod rule of the API (db/nonSchema). Unknown fields are rejected.
 * @example const validateInfo = await validateApi.init(req, rule);
 */
//MongoDB and file names cannot hold a null character.
const hasNullChar = (data) => {
    if (typeof data === "string") {
        return data.includes("\0");
    }
    return (data !== null) && (typeof data === "object") && Object.values(data).some(hasNullChar);
};

exports.init = async(req, rule) => {
    if (hasNullChar(req.body)) {
        return { sts: false, code: 400, msg: "The request is not valid", rslt: [], error: [] };
    }

    const parsed = rule.safeParse(req.body ?? {});
    if (parsed.success) {
        req.body = parsed.data;
        return { sts: true, msg: "Validation success", rslt: [], error: [] };
    }

    const errors = {};
    parsed.error.issues.forEach(issue => {
        const isUnknown = (issue.code === "unrecognized_keys");
        const keys      = isUnknown ? issue.keys.map(key => [...issue.path, key].join(".")) : [issue.path.join(".") || "body"];
        keys.forEach(key => {
            errors[key] ??= isUnknown ? "This field is not allowed" : issue.message;
        });
    });
    return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: errors };
};
