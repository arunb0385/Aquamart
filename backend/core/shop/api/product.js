//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const product    = require("@core/shop/models/Product");
const productObj = new product("product");

router.post("/search", (req, res, next) => {
    productObj.search(req).then(res.json.bind(res)).catch(next);
});

router.post("/getById", (req, res, next) => {
    productObj.getById(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
