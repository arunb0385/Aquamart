//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const master    = require("@core/common/models/Master");
const masterObj = new master("product");

const product    = require("@core/shop/models/Product");
const productObj = new product("product");

router.post("/search", (req, res, next) => {
    productObj.adminSearch(req).then(res.json.bind(res)).catch(next);
});

router.post("/getById", (req, res, next) => {
    productObj.adminGetById(req).then(res.json.bind(res)).catch(next);
});

router.post("/addUpd", (req, res, next) => {
    productObj.addUpd(req).then(res.json.bind(res)).catch(next);
});

router.post("/addStock", (req, res, next) => {
    productObj.addStock(req).then(res.json.bind(res)).catch(next);
});

router.post("/uploadImage", (req, res, next) => {
    productObj.uploadImage(req).then(res.json.bind(res)).catch(next);
});

router.post("/delete", (req, res, next) => {
    masterObj.delete(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
