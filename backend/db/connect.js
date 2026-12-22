/**
 * @file connect.js
 * @description Class to handle the database connection.
 * @returns {JSON} { sts: true|false, msg, rslt, error }
 */

//package includes
const { mongoose } = require("@npm");

//Our includes
const { env } = require("@config/global");

module.exports = new class Database {
    constructor() {
        this.sts     = { sts: false, msg: "mongodb - not yet connected", rslt: [], error: [] };
        this.connect = null;
    }

    async createConnection() {
        try {
            mongoose.set("strictQuery", true);
            this.connect = await mongoose.connect(env.mongoURI, { serverSelectionTimeoutMS: 5000 });
            this.sts     = { sts: true, msg: "mongodb - connected successfully", rslt: [], error: [] };
        } catch (error) {
            this.connect = null;
            this.sts     = { sts: false, msg: `mongodb - ${error.message}`, rslt: [], error: [] };
        }
        return this.sts;
    }

    async closeConnection() {
        await mongoose.disconnect();
    }
}();
