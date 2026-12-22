//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const cart    = require("@core/shop/models/Cart");
const cartObj = new cart("cart");

router.post("/get", (req, res, next) => {
    cartObj.get(req).then(res.json.bind(res)).catch(next);
});

router.post("/add", (req, res, next) => {
    cartObj.add(req).then(res.json.bind(res)).catch(next);
});

router.post("/update", (req, res, next) => {
    cartObj.update(req).then(res.json.bind(res)).catch(next);
});

router.post("/remove", (req, res, next) => {
    cartObj.remove(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Customer"],
        allowRoute: ["web"]
    },
    router
};
