require("module-alias/register");

//PACKAGE INCLUDES
const express       = require("express");
const cors          = require("cors");
const helmet        = require("helmet");
const swaggerUi     = require("swagger-ui-express");
const { rateLimit } = require("express-rate-limit");
const { path }      = require("@npm");

//Our's Includes
const { env }         = require("@config/global");
const basicSetUpCheck = require("@config");
const db              = require("@db/connect");
const middlewares     = require("@middlewares");
const openApi         = require("@docs/openapi");
const payment         = require("@core/shop/models/Payment");

//SERVER INIT
const app = express();
app.disable("x-powered-by");

//API DOCS (before helmet, swagger needs inline scripts)
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApi));
app.get("/docs.json", (req, res) => res.json(openApi));

//SECURITY HEADERS
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

//CORS
app.use(
    cors({
        origin: env.origin,
        methods: ["GET", "POST"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

//REQUEST HANDLER
app.use(middlewares.reqHandler);

//BODY. rawBody is needed to verify the webhook signature.
app.use(express.json({
    limit: `${Math.ceil(env.maxFileSize * 1.5) + 1}mb`,
    verify: (req, res, buffer) => {
        req.rawBody = buffer;
    }
}));

//Razorpay returns from the bank page with a normal HTML form.
app.use("/web/shop/callback", express.urlencoded({ extended: true, limit: "50kb" }));

app.get("/health", (req, res) => res.json({ sts: true, msg: "Server is running", rslt: [], error: [] }));

//FILE UPLOADS
app.use("/uploads", express.static(path.join(__dirname, "uploads"), { index: false, dotfiles: "ignore" }));

//LOGIN LIMIT, slows down password guessing
app.use("/web/auth", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.authRateLimit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) => res.json({ sts: false, code: 429, msg: "Too many attempts. Please try again after 15 minutes.", rslt: [], error: [] })
}));

app.use("/:accessFrm/*", middlewares.routesHandler); //ROUTE HANDLER
app.use((req, res) => res.json({ sts: false, code: 404, msg: "Page not found", rslt: [], error: [] }));
app.use(middlewares.errorHandler); //ERROR HANDLER

const start = async() => {
    const setUpInfo = await basicSetUpCheck.init();
    if (!setUpInfo.sts) {
        console.error(`Server could not start: ${setUpInfo.msg}`);
        process.exit(1);
    }

    const server = app.listen(env.port, () => {
        console.log(`AquaMart API  : http://localhost:${env.port}`);
        console.log(`API docs      : http://localhost:${env.port}/docs`);
        console.log(`Payment mode  : ${env.paymentMode}`);
    });
    server.on("error", (error) => {
        const reason = (error.code === "EADDRINUSE")
            ? `port ${env.port} is already in use. Stop the other server, or change "port" in config/.env.`
            : error.message;
        console.error(`Server could not start: ${reason}`);
        process.exit(1);
    });

    //Release stock held by unpaid orders.
    const paymentObj = new payment("payment");
    const timer      = setInterval(async() => {
        const releaseInfo = await paymentObj.releaseExpired();
        if (!releaseInfo.sts) {
            console.error("Order expiry check failed:", releaseInfo.msg);
        }
    }, 60 * 1000);

    const stop = () => {
        clearInterval(timer);
        server.close(() => db.closeConnection().then(() => process.exit(0)));
    };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
};

//Tests import the app without starting the server.
if (require.main === module) {
    start();
}

module.exports = app;
