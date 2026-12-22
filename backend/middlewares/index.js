const errorMessage  = require("@middlewares/errorMessage");
const errorHandler  = require("@middlewares/errorHandler");
const reqHandler    = require("@middlewares/reqHandler");
const routesHandler = require("@middlewares/routesHandler");
const authHandler   = require("@middlewares/authHandler");

module.exports = {
    errorMessage,
    errorHandler,
    reqHandler,
    routesHandler,
    authHandler
};
