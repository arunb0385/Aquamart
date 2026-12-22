//package includes
const { path } = require("@npm");

//ENVIRONMENT VARIABLE
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const envInfo  = process.env;
const toNumber = (value, fallback) => ((value === undefined) || (value === "") || Number.isNaN(Number(value))) ? fallback : Number(value);

//Settings from config/.env with their default values.
const env = {
    nodeEnv: envInfo.nodeEnv || "development",
    port: toNumber(envInfo.port, 5001),
    origin: (envInfo.origin || "http://localhost:5173").split(",").map(item => item.trim()).filter(Boolean),
    mongoURI: envInfo.mongoURI || "",
    jwtSecret: envInfo.jwtSecret || "",
    jwtExpiry: toNumber(envInfo.jwtExpiry, 86400),
    saltRounds: toNumber(envInfo.saltRounds, 10),
    authRateLimit: toNumber(envInfo.authRateLimit, 30),
    deliveryFee: toNumber(envInfo.deliveryFee, 49),
    freeDeliveryAbove: toNumber(envInfo.freeDeliveryAbove, 999),
    //GST in percent, already included in the product prices.
    gstRate: toNumber(envInfo.gstRate, 5),
    maxQtyPerItem: toNumber(envInfo.maxQtyPerItem, 20),
    orderExpireMinutes: toNumber(envInfo.orderExpireMinutes, 30),
    maxFileSize: toNumber(envInfo.maxFileSize, 2),
    paymentMode: (envInfo.paymentMode || "mock").toLowerCase(),
    razorpayKeyId: envInfo.razorpayKeyId || "",
    razorpayKeySecret: envInfo.razorpayKeySecret || "",
    razorpayWebhookSecret: envInfo.razorpayWebhookSecret || "",
    //One-click login for people who test the app. Both accounts are created when the server starts.
    demoLogin: (envInfo.demoLogin || "").toLowerCase() === "true",
    testerAdminEmail: (envInfo.testerAdminEmail || "").trim().toLowerCase(),
    testerAdminPassword: envInfo.testerAdminPassword || "",
    testerCustomerEmail: (envInfo.testerCustomerEmail || "").trim().toLowerCase(),
    testerCustomerPassword: envInfo.testerCustomerPassword || ""
};

//Static lists shared by schemas, validation rules and models.
const orderStatus = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];

module.exports = Object.freeze({
    env,
    status: ["Active", "Inactive"],
    units: ["kg", "500 g", "250 g", "piece", "pack"],
    orderStatus,
    //An order can only move forward along these steps.
    orderFlow: {
        Pending: ["Confirmed", "Cancelled"],
        Confirmed: ["Processing", "Cancelled"],
        Processing: ["Shipped", "Cancelled"],
        Shipped: ["Delivered"],
        Delivered: [],
        Cancelled: []
    },
    paymentStatus: ["Pending", "Paid", "Failed", "Cancelled"],
    currency: "INR",
    //Razorpay refuses a single payment above this amount (in rupees).
    maxOrderAmount: 500000,
    addressLabels: ["Home", "Work", "Other"],
    maxAddresses: 10,
    maxStock: 100000,
    lowStockLimit: 5,
    states: [
        "Andaman and Nicobar Islands",
        "Andhra Pradesh",
        "Arunachal Pradesh",
        "Assam",
        "Bihar",
        "Chandigarh",
        "Chhattisgarh",
        "Dadra and Nagar Haveli and Daman and Diu",
        "Delhi",
        "Goa",
        "Gujarat",
        "Haryana",
        "Himachal Pradesh",
        "Jammu and Kashmir",
        "Jharkhand",
        "Karnataka",
        "Kerala",
        "Ladakh",
        "Lakshadweep",
        "Madhya Pradesh",
        "Maharashtra",
        "Manipur",
        "Meghalaya",
        "Mizoram",
        "Nagaland",
        "Odisha",
        "Puducherry",
        "Punjab",
        "Rajasthan",
        "Sikkim",
        "Tamil Nadu",
        "Telangana",
        "Tripura",
        "Uttar Pradesh",
        "Uttarakhand",
        "West Bengal"
    ],
    regex: {
        objectId: /^[a-f\d]{24}$/i,
        mobile: /^[6-9]\d{9}$/,
        pincode: /^[1-9]\d{5}$/,
        orderRef: /^AQM-\d{8}-[A-Z0-9]{6}$/,
        password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,72}$/,
        localImage: /^\/(uploads\/product|images\/products)\/[A-Za-z0-9_-]+\.(png|jpe?g|webp|svg)$/
    }
});
