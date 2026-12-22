//Each test file runs in its own process with its own database, so files can run in parallel.
//The database is dropped before and after each file.
process.env.nodeEnv       = "test";
process.env.mongoURI      = `${process.env.mongoTestServer || "mongodb://127.0.0.1:27017"}/aquamart_${process.pid}_test`;
process.env.jwtSecret     = "test-secret-test-secret-test-secret-1234";
process.env.saltRounds    = "4";
process.env.authRateLimit = "1000";
process.env.paymentMode ||= "mock"; // razorpay.test.js sets its own mode
process.env.demoLogin     = "false";
process.env.deliveryFee   = "49";
process.env.freeDeliveryAbove     = "999";
process.env.gstRate       = "5";
process.env.maxQtyPerItem         = "20";
process.env.razorpayWebhookSecret = "test-webhook-secret";

const app                            = require("../server");
const request                        = require("supertest");
const { mongoose, crypto, bCryptJs } = require("@npm");
const basicSetUp                     = require("@config");
const db                             = require("@db/connect");
const dbQuery                        = require("@db/query");

const password = "Test@1234";
const table    = (name) => new dbQuery(name);

const dropTestDb = async () => {
    if (!mongoose.connection.name.endsWith("_test")) {
        throw new Error("Refusing to drop a database whose name does not end with _test");
    }
    await mongoose.connection.dropDatabase();
};

const post = (url, body = {}, token = "") => {
    const call = request(app).post(url);
    if (token) {
        call.set("Authorization", `Bearer ${token}`);
    }
    return call.send(body);
};

const address = { fullName: "Test Buyer", mobileNo: "9876543210", line1: "12 Beach Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001" };

module.exports = {
    app, request, post, table, address, password,

    async start() {
        await db.createConnection();
        await dropTestDb();
        const setUpInfo = await basicSetUp.init();
        if (!setUpInfo.sts) {
            throw new Error(setUpInfo.msg);
        }
        await Promise.all(Object.values(mongoose.models).map(model => model.syncIndexes()));
    },

    async stop() {
        await dropTestDb();
        await db.closeConnection();
    },

    async createUser(role = "Customer") {
        const email = `${crypto.randomUUID()}@aquamart.test`;
        const isAdmin = (role === "Admin");
        await table(isAdmin ? "user" : "customer").insert({ query: { name: `${role} User`, email, mobileNo: "9876543210", password: await bCryptJs.hash(password, 4) } });
        const { body } = await post(`/web/auth/${isAdmin ? "admin" : "cust"}/signIn`, { email, password });
        return { email, token: body.rslt.token, userId: body.rslt.user._id };
    },

    async createProduct(data = {}) {
        const code     = crypto.randomUUID();
        const category = data.category || (await table("category").insert({ query: { name: `Category ${code}`, slug: code } })).rslt._id;
        return (await table("product").insert({ query: { name: `Fish ${code}`, slug: code, description: "Fresh fish for tests", image: "/images/products/rohu.jpg", price: 250, stockQty: 10, ...data, category } })).rslt;
    },

    //Adds the product to the cart and creates an order.
    async createOrder(token, product, qty = 2) {
        await post("/web/shop/cart/add", { productId: String(product._id), qty }, token);
        const { body } = await post("/web/shop/order/create", { requestKey: crypto.randomUUID(), address }, token);
        return body.rslt;
    },

    async stockOf(product) {
        return (await table("product").findOne({ query: { _id: product._id } })).rslt.record.stockQty;
    }
};
