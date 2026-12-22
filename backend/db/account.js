//package includes
const { bCryptJs } = require("@npm");

//Our includes
const { env } = require("@config/global");
const dbQuery = require("@db/query");

/**
 * @async
 * @function createAccount
 * @description Creates an admin ("user") or a customer ("customer") once. An existing account is kept as it is.
 * @returns {JSON} { sts, msg, rslt, error }
 * @example await createAccount("customer", { name: "Asha", mobileNo: "9876543210", email: "asha@example.com", password: "********" });
 */
exports.createAccount = async(collection, { name, mobileNo, email, password }) => {
    if (!email || !password) {
        return { sts: false, msg: `${name} skipped, email or password is missing in config/.env`, rslt: [], error: [] };
    }
    const accountDb = new dbQuery(collection);
    const findInfo  = await accountDb.findOne({ query: { email: email.toLowerCase() }, project: "_id" });
    if (!findInfo.sts) {
        return findInfo;
    }
    if (findInfo.rslt.count > 0) {
        return { sts: true, msg: `${name} already exists`, rslt: [], error: [] };
    }
    const insInfo = await accountDb.insert({ query: { name, mobileNo, email, password: await bCryptJs.hash(password, env.saltRounds) } });
    //Another start-up created it at the same moment.
    return (insInfo.sts || insInfo.error.email) ? { sts: true, msg: `${name} created`, rslt: [], error: [] } : insInfo;
};
