/**
 * @file routesHandler.js
 * @description Common router. API files are found by folder, no manual registration is needed.
 *   /web/shop/product/search -> core/shop/api/product.js -> router.post("/search")
 * The zod rule comes from db/nonSchema/shop/product.js.
 * The list is built once at start-up, so a URL can never load an arbitrary file.
 * @example app.use("/:accessFrm/*", middlewares.routesHandler);
 */

//package includes
const { fs, path } = require("@npm");

//Our includes
const authHandler = require("@middlewares/authHandler");
const validateApi = require("@middlewares/validateApi");

const corePath = path.join(__dirname, "..", "core");
const apiList  = new Map();

fs.readdirSync(corePath).forEach(folder => {
    const apiPath = path.join(corePath, folder, "api");
    if (!fs.existsSync(apiPath)) {
        return;
    }
    fs.readdirSync(apiPath).filter(file => file.endsWith(".js")).forEach(file => {
        const apifile          = path.basename(file, ".js");
        const { meta, router } = require(`@core/${folder}/api/${apifile}`);
        const nonSchema        = require(`@db/nonSchema/${folder}/${apifile}`);
        apiList.set(`${folder}/${apifile}`, { meta, router, nonSchema });
    });
});

module.exports = async(req, res, next) => {
    try {
        const { accessFrm } = req.params;
        const segments = req.params[0].split("/").filter(Boolean);
        const [folder, apifile, apiName] = segments;
        //The address must be written exactly. "/web//auth" or "/web/%61uth" would pass by the login limit of server.js.
        const isExact  = (req.originalUrl.split("?")[0] === `/${accessFrm}/${folder}/${apifile}/${apiName}`);
        const apiInfo  = (isExact && (segments.length === 3)) ? apiList.get(`${folder}/${apifile}`) : null;
        if (!apiInfo) {
            return res.json({ sts: false, code: 404, msg: "API not found", rslt: [], error: [] });
        }

        const ruleInfo = await apiInfo.nonSchema.getApiRule(apiName);
        if (!ruleInfo.sts) {
            return res.json(ruleInfo);
        }
        if (req.method !== "POST") {
            res.set("Allow", "POST");
            return res.json({ sts: false, code: 405, msg: "Only POST is allowed for this API", rslt: [], error: [] });
        }

        req.apiInfo = { accessFrm, folder, apifile, apiName };
        const authInfo = await authHandler.init(req, apiInfo.meta);
        if (!authInfo.sts) {
            return res.json(authInfo);
        }

        const validateInfo = await validateApi.init(req, ruleInfo.rslt.rule);
        if (!validateInfo.sts) {
            return res.json(validateInfo);
        }

        req.url = `/${apiName}`;
        return apiInfo.router(req, res, next);
    } catch (error) {
        return next(error);
    }
};

//Used by the API docs and tests.
module.exports.apiList = apiList;
