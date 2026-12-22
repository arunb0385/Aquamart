/**
 * @file errorHandler.js
 * @description Last middleware. Sends every error that reached express in the common response format.
 */
const errorMessage = require("@middlewares/errorMessage");

module.exports = async(error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }
    return res.json(await errorMessage(error));
};
