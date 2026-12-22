//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const payment    = require("@core/shop/models/Payment");
const paymentObj = new payment("payment");

//Razorpay sends the customer's browser here after the bank page, so the answer is a redirect and not JSON.
router.post("/razorpay", (req, res, next) => {
    paymentObj.callback(req).then(info => res.redirect(303, info.rslt.url)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
