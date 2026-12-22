//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const order    = require("@core/shop/models/Order");
const orderObj = new order("order");

router.post("/create", (req, res, next) => {
    orderObj.create(req).then(res.json.bind(res)).catch(next);
});

router.post("/history", (req, res, next) => {
    orderObj.history(req).then(res.json.bind(res)).catch(next);
});

router.post("/getByRef", (req, res, next) => {
    orderObj.getByRef(req).then(res.json.bind(res)).catch(next);
});

router.post("/cancel", (req, res, next) => {
    orderObj.cancel(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Customer"],
        allowRoute: ["web"]
    },
    router
};
