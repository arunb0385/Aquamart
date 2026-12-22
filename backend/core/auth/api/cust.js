//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const customer    = require("@core/common/models/Customer");
const customerObj = new customer("customer");

router.post("/signUp", (req, res, next) => {
    customerObj.signUp(req).then(res.json.bind(res)).catch(next);
});

router.post("/signIn", (req, res, next) => {
    customerObj.signIn(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
