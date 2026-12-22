//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const admin    = require("@core/common/models/Admin");
const adminObj = new admin("user");

const customer    = require("@core/common/models/Customer");
const customerObj = new customer("customer");

router.post("/admin", (req, res, next) => {
    adminObj.demoSignIn(req).then(res.json.bind(res)).catch(next);
});

router.post("/customer", (req, res, next) => {
    customerObj.demoSignIn(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
