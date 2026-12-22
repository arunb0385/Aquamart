//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const dashboard    = require("@core/shop/models/Dashboard");
const dashboardObj = new dashboard("order");

router.post("/summary", (req, res, next) => {
    dashboardObj.summary(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
