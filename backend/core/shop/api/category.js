//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const category    = require("@core/shop/models/Category");
const categoryObj = new category("category");

router.post("/list", (req, res, next) => {
    categoryObj.list(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: false,
        logMode: [],
        allowRoute: ["web"]
    },
    router
};
