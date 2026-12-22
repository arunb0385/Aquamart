//package includes
const { mongoose } = require("@npm");

//our includes
const { env }      = require("@config/global");
const errorMessage = require("@middlewares/errorMessage");
const common       = require("@utils/common");
const dbQuery      = require("@db/query");
const validate     = require("@core/common/validation/admin");

//Admin accounts, saved in the "user" collection.
module.exports = class Admin {
    #collection = false;
    #dbObj      = false;
    #isValid    = false;
    #models     = false;
    #errorMsg   = { sts: false, code: 500, msg: "Invalid module request", rslt: [], error: [] };

    constructor(collection) {
        try {
            this.#collection = collection;
            this.#dbObj      = new dbQuery(this.#collection);
            this.#models     = mongoose.models[collection] ? mongoose.models[collection] : false;
            this.#isValid    = this.#models ? true : false;
            if (!this.#isValid) {
                this.#errorMsg = { ...this.#errorMsg, msg: "Given collection is invalid" };
            }

            if (typeof this.handleErrors === "function") {
                this.handleErrors();
            }
        } catch (err) {
            this.#isValid  = false;
            this.#errorMsg = { ...this.#errorMsg, msg: `Constructor failed - ${this.#errorMsg.msg}` };
        }
    }

    //Wraps every method, so an unexpected error becomes a normal response.
    handleErrors() {
        const methodNames = Object.getOwnPropertyNames(this.constructor.prototype).filter(method => (!["constructor", "handleErrors"].includes(method)) && (typeof this[method] === "function"));
        for (const methodName of methodNames) {
            const originalMethod = this[methodName];
            this[methodName]     = async(...args) => {
                try {
                    return await originalMethod.apply(this, args);
                } catch (error) {
                    return await errorMessage(error);
                }
            };
        }
    }

    async getPublicInfo({ _id, name, email, mobileNo }) {
        return { _id, name, email, mobileNo, role: "Admin" };
    }

    async createSession(admin) {
        return { token: common.createToken(admin._id, "Admin"), user: await this.getPublicInfo(admin) };
    }

    /**
    * @async
    * @function signIn
    * @description Login for admins.
    * @param {JSON} req
    * @example { body: { email: "asha@example.com", password: "********" } }
    */
    async signIn(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Sign in failed - ${this.#errorMsg.msg}` };
        }

        // validate
        const validateInfo = await validate.signIn(req.body);
        if (!validateInfo.sts) {
            return validateInfo;
        }

        const { email, password } = req.body;
        const adminInfo = await this.#dbObj.findOne({ query: { email, transSts: 1 }, project: "+password" });
        if (!adminInfo.sts) {
            return adminInfo;
        }

        const admin      = adminInfo.rslt.record;
        const comparePwd = await common.comparePassword(password, admin?.password);
        if ((adminInfo.rslt.count === 0) || !comparePwd) {
            return { sts: false, code: 401, msg: "Incorrect email or password", rslt: [], error: [] };
        }
        if (admin.status !== "Active") {
            return { sts: false, code: 403, msg: "Your account is inactive. Please contact support.", rslt: [], error: [] };
        }
        return { sts: true, msg: "Login successful", rslt: await this.createSession(admin), error: [] };
    }

    /**
    * @async
    * @function demoSignIn
    * @description One-click login of the tester admin. Works only when demoLogin=true in config/.env.
    * @param {JSON} req
    */
    async demoSignIn(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Tester login failed - ${this.#errorMsg.msg}` };
        }

        if (!env.demoLogin) {
            return { sts: false, code: 404, msg: "API not found", rslt: [], error: [] };
        }
        const adminInfo = await this.#dbObj.findOne({ query: { email: env.testerAdminEmail, transSts: 1, status: "Active" } });
        if (!adminInfo.sts) {
            return adminInfo;
        }
        if (adminInfo.rslt.count === 0) {
            return { sts: false, code: 404, msg: "The tester account does not exist. Check the tester logins in config/.env and restart the server.", rslt: [], error: [] };
        }
        return { sts: true, msg: "Login successful", rslt: await this.createSession(adminInfo.rslt.record), error: [] };
    }

    /**
    * @async
    * @function demoInfo
    * @description Tells the login page whether the tester buttons can be shown.
    * @param {JSON} req
    */
    async demoInfo(req) {
        return { sts: true, msg: "Tester login", rslt: { enabled: env.demoLogin }, error: [] };
    }

    /**
    * @async
    * @function profile
    * @description Details of the logged in admin.
    * @param {JSON} req
    */
    async profile(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Profile failed - ${this.#errorMsg.msg}` };
        }

        const adminInfo = await this.#dbObj.findOne({ query: { _id: req.session.userId } });
        if (!adminInfo.sts) {
            return adminInfo;
        }
        return { sts: true, msg: "Profile", rslt: await this.getPublicInfo(adminInfo.rslt.record), error: [] };
    }

    /**
    * @async
    * @function signOut
    * @description Saves the token id as revoked, so the token stops working.
    * @param {JSON} req
    */
    async signOut(req) {
        // check if the model is valid & can process
        if (!this.#isValid) {
            return { ...this.#errorMsg, msg: `Sign out failed - ${this.#errorMsg.msg}` };
        }

        const { tokenId, tokenExpiry } = req.session;
        const updInfo = await this.#dbObj.findOneAndUpdate({
            collection: "revokedToken",
            query: { tokenId },
            updInfo: { $set: { tokenId, expiresAt: new Date(tokenExpiry * 1000) } },
            options: { upsert: true }
        });
        if (!updInfo.sts) {
            return updInfo;
        }
        return { sts: true, msg: "Logged out successfully", rslt: [], error: [] };
    }
};
