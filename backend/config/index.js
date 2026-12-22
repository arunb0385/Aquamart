//Our's includes
const { env }           = require("@config/global");
const db                = require("@db/connect");
const schemas           = require("@db/schema");
const { createAccount } = require("@db/account");

//Returns every configuration problem at once, so setup can be fixed in one go.
const validateEnv = () => {
    const errors = [];
    if (!env.mongoURI) {
        errors.push("mongoURI is required");
    }
    if (env.jwtSecret.length < 32) {
        errors.push("jwtSecret is required and must be at least 32 characters");
    }
    if (!["mock", "razorpay"].includes(env.paymentMode)) {
        errors.push("paymentMode must be mock or razorpay");
    }
    if ((env.paymentMode === "razorpay") && (!env.razorpayKeyId || !env.razorpayKeySecret)) {
        errors.push("razorpayKeyId and razorpayKeySecret are required when paymentMode=razorpay");
    }
    if ((env.paymentMode === "mock") && (env.nodeEnv === "production")) {
        errors.push("paymentMode=mock is not allowed in production");
    }
    return errors;
};

//Start-up checks: environment, database connection, schemas and indexes.
exports.init = async() => {
    try {
        const envErrors = validateEnv();
        if (envErrors.length > 0) {
            return { sts: false, msg: `Invalid config/.env\n - ${envErrors.join("\n - ")}`, rslt: [], error: envErrors };
        }

        const dbCheckInfo = await db.createConnection();
        if (!dbCheckInfo.sts) {
            return dbCheckInfo;
        }

        //Unique indexes protect orders and payments, so wait until they are ready.
        await Promise.all(Object.values(schemas).map(model => model.init()));
        if (env.demoLogin) {
            if (env.nodeEnv === "production") {
                console.warn("demoLogin=true: anyone can open the admin panel with one click. Set it to false for a real store.");
            }
            const testerInfo = await Promise.all([
                createAccount("user", { name: "Tester Admin", mobileNo: "9000000011", email: env.testerAdminEmail, password: env.testerAdminPassword }),
                createAccount("customer", { name: "Tester Customer", mobileNo: "9000000012", email: env.testerCustomerEmail, password: env.testerCustomerPassword })
            ]);
            testerInfo.filter(info => !info.sts).forEach(info => console.warn(`Tester login: ${info.msg}`));
        }
        return { sts: true, msg: "Server is ready", rslt: [], error: [] };
    } catch (error) {
        return { sts: false, msg: error.message, rslt: [], error: [] };
    }
};
