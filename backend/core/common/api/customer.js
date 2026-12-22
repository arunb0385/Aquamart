//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const customer    = require("@core/common/models/Customer");
const customerObj = new customer("customer");

router.post("/profile", (req, res, next) => {
    customerObj.profile(req).then(res.json.bind(res)).catch(next);
});

router.post("/signOut", (req, res, next) => {
    customerObj.signOut(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Customer"],
        allowRoute: ["web"]
    },
    router
};
