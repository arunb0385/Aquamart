/**
 * @file authHandler.js
 * @description Checks the platform, the token and the role. The account is read from the database on every request,
 *              so disabling or deleting it takes effect immediately.
 * @example const authInfo = await authHandler.init(req, meta);
 */

//npm includes
const { jwt } = require("@npm");

// our includes
const { env } = require("@config/global");
const dbQuery = require("@db/query");

//Admins and customers are saved in different collections. The role comes from our own signed token.
const roleCollection = { Admin: "user", Customer: "customer" };

const checkAccount = async(tokenInfo) => {
    const dbObj = new dbQuery(roleCollection[tokenInfo.role]);
    const [accountInfo, revokedInfo] = await Promise.all([
        dbObj.findOne({ query: { _id: tokenInfo.userId, transSts: 1, status: "Active" }, project: "_id" }),
        dbObj.findOne({ collection: "revokedToken", query: { tokenId: tokenInfo.jti } })
    ]);
    if (!accountInfo.sts) {
        return accountInfo;
    }
    if (!revokedInfo.sts) {
        return revokedInfo;
    }
    if ((accountInfo.rslt.count === 0) || (revokedInfo.rslt.count > 0)) {
        return { sts: false, code: 401, msg: "Session is no longer valid. Please login again.", rslt: [], error: [] };
    }
    return { sts: true, msg: "Account active", rslt: accountInfo.rslt.record, error: [] };
};

exports.init = async(req, meta = {}) => {
    const { authRequired = false, logMode = [], allowRoute = [] } = meta;

    // PLATFORM CHECK
    if (!allowRoute.includes(req.apiInfo.accessFrm)) {
        return { sts: false, code: 403, msg: "Platform not allowed", rslt: [], error: [] };
    }
    if (!authRequired) {
        return { sts: true, msg: "No Authorization needed", rslt: [], error: [] };
    }

    const [type, token] = (req.headers.authorization || "").split(" ");
    if ((type !== "Bearer") || !token) {
        return { sts: false, code: 401, msg: "Please login to continue", rslt: [], error: [] };
    }

    let tokenInfo;
    try {
        tokenInfo = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    } catch (error) {
        const msg = (error.name === "TokenExpiredError") ? "Session expired. Please login again." : "Invalid token. Please login again.";
        return { sts: false, code: 401, msg, rslt: [], error: [] };
    }

    if (!Object.hasOwn(roleCollection, tokenInfo.role)) {
        return { sts: false, code: 401, msg: "Invalid token. Please login again.", rslt: [], error: [] };
    }

    const accountInfo = await checkAccount(tokenInfo);
    if (!accountInfo.sts) {
        return accountInfo;
    }
    if (!logMode.includes(tokenInfo.role)) {
        return { sts: false, code: 403, msg: "You do not have access to this action", rslt: [], error: [] };
    }
    req.session = { userId: accountInfo.rslt._id, role: tokenInfo.role, tokenId: tokenInfo.jti, tokenExpiry: tokenInfo.exp };
    return { sts: true, msg: "Authorized", rslt: [], error: [] };
};
