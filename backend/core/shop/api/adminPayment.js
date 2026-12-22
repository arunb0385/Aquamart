//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const payment    = require("@core/shop/models/Payment");
const paymentObj = new payment("payment");

router.post("/search", (req, res, next) => {
    paymentObj.adminSearch(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
