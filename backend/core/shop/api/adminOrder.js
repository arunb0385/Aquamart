//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const order    = require("@core/shop/models/Order");
const orderObj = new order("order");

router.post("/search", (req, res, next) => {
    orderObj.adminSearch(req).then(res.json.bind(res)).catch(next);
});

router.post("/getByRef", (req, res, next) => {
    orderObj.getByRef(req).then(res.json.bind(res)).catch(next);
});

router.post("/updateStatus", (req, res, next) => {
    orderObj.updateStatus(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
