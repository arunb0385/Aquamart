//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const admin    = require("@core/common/models/Admin");
const adminObj = new admin("user");

router.post("/info", (req, res, next) => {
    adminObj.demoInfo(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
