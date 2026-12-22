//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const payment    = require("@core/shop/models/Payment");
const paymentObj = new payment("payment");

router.post("/create", (req, res, next) => {
    paymentObj.create(req).then(res.json.bind(res)).catch(next);
});

router.post("/check", (req, res, next) => {
    paymentObj.check(req).then(res.json.bind(res)).catch(next);
});

router.post("/verify", (req, res, next) => {
    paymentObj.verify(req).then(res.json.bind(res)).catch(next);
});

router.post("/reportOutcome", (req, res, next) => {
    paymentObj.reportOutcome(req).then(res.json.bind(res)).catch(next);
});

router.post("/mockPay", (req, res, next) => {
    paymentObj.mockPay(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Customer"],
        allowRoute: ["web"]
    },
    router
};
