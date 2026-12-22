//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const admin    = require("@core/common/models/Admin");
const adminObj = new admin("user");

router.post("/profile", (req, res, next) => {
    adminObj.profile(req).then(res.json.bind(res)).catch(next);
});

router.post("/signOut", (req, res, next) => {
    adminObj.signOut(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
