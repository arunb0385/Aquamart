//Package includes
const express = require("express");
const router  = express.Router();

//Our's includes
const master    = require("@core/common/models/Master");
const masterObj = new master("category");

const category    = require("@core/shop/models/Category");
const categoryObj = new category("category");

router.post("/list", (req, res, next) => {
    categoryObj.adminList(req).then(res.json.bind(res)).catch(next);
});

router.post("/getById", (req, res, next) => {
    masterObj.getById(req).then(res.json.bind(res)).catch(next);
});

router.post("/addUpd", (req, res, next) => {
    categoryObj.addUpd(req).then(res.json.bind(res)).catch(next);
});

router.post("/delete", (req, res, next) => {
    categoryObj.delete(req).then(res.json.bind(res)).catch(next);
});

module.exports = {
    meta: {
        authRequired: true,
        logMode: ["Admin"],
        allowRoute: ["web"]
    },
    router
};
