//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const address    = require("@core/shop/models/Address");
const addressObj = new address("address");

router.post("/list", (req, res, next) => {
    addressObj.list(req).then(res.json.bind(res)).catch(next);
});

router.post("/addUpd", (req, res, next) => {
    addressObj.addUpd(req).then(res.json.bind(res)).catch(next);
});

router.post("/setDefault", (req, res, next) => {
    addressObj.setDefault(req).then(res.json.bind(res)).catch(next);
});

router.post("/delete", (req, res, next) => {
    addressObj.delete(req).then(res.json.bind(res)).catch(next);
});

router.post("/getByPincode", (req, res, next) => {
    addressObj.getByPincode(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Customer"],
        allowRoute: ["web"]
    },
    router
};
