//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const payment    = require("@core/shop/models/Payment");
const paymentObj = new payment("payment");

router.post("/razorpay", (req, res, next) => {
    paymentObj.webhook(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
