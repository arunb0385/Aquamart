//Single place for third party packages, so the rest of the code imports from "@npm".
const path             = require("path");
const fs               = require("fs");
const crypto           = require("crypto");
const mongoose         = require("mongoose");
const mongoosePaginate = require("mongoose-paginate-v2");
const { z: zod }       = require("zod");
const bCryptJs         = require("bcryptjs");
const jwt              = require("jsonwebtoken");
const Razorpay         = require("razorpay");

const isEmpty = (data) => (Object.keys(data || {}).length === 0);

module.exports = {
    path,
    fs,
    crypto,
    mongoose,
    mongoosePaginate,
    zod,
    bCryptJs,
    jwt,
    Razorpay,
    isEmpty
};
