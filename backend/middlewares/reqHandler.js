/**
 * @file reqHandler.js
 * @description Lets every API answer with res.json({ sts, code, msg, rslt, error }). "code" becomes the HTTP status and is not sent in the body.
 * @example app.use(middlewares.reqHandler);
 */
module.exports = (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (jsonResponse) => {
        if (typeof jsonResponse?.sts !== "boolean") {
            return originalJson(jsonResponse);
        }
        const { code = (jsonResponse.sts ? 200 : 400), ...body } = jsonResponse;
        res.status(code);
        return originalJson(body);
    };
    return next();
};
