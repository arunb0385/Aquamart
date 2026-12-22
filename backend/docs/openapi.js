//Builds the OpenAPI document from the registered APIs and their zod rules, so it is always up to date.
const { zod }     = require("@npm");
const { apiList } = require("@middlewares/routesHandler");

const errorText = { 400: "Validation failed", 401: "Login required", 403: "No access for this role", 404: "Not found", 409: "Conflict with the current state", 429: "Too many attempts" };
const response  = (description) => ({ description, content: { "application/json": { schema: { $ref: "#/components/schemas/ApiResponse" } } } });

const paths = {};
apiList.forEach(({ meta, nonSchema }, basePath) => {
    const apifile = basePath.split("/").pop();
    const isAdmin = apifile.startsWith("admin") || (meta.logMode.join() === "Admin");
    Object.entries(nonSchema.apiRuleInfo).forEach(([apiName, { title, rule }]) => {
        const { $schema, ...schema } = zod.toJSONSchema(rule, { io: "input", unrepresentable: "any" });
        const codes = [400, 404, 409, ...(meta.authRequired ? [401, 403] : []), ...(basePath.startsWith("auth/") ? [401, 429] : [])];
        paths[`/web/${basePath}/${apiName}`] = {
            post: {
                tags: [isAdmin ? `Admin - ${apifile.replace(/^admin/, "").toLowerCase() || "login"}` : `Store - ${apifile}`],
                summary: title,
                security: meta.authRequired ? [{ bearerAuth: [] }] : [],
                requestBody: { required: true, content: { "application/json": { schema } } },
                responses: { 200: response("Success"), ...Object.fromEntries([...new Set(codes)].sort().map(code => [code, response(errorText[code])])) }
            }
        };
    });
});

module.exports = {
    openapi: "3.1.0",
    info: {
        title: "AquaMart API",
        version: "1.0.0",
        description: "Every API uses POST with a JSON body and returns `{ sts, msg, rslt, error }`. The HTTP status code shows the result type.\n\nTo try protected APIs, call `/web/auth/cust/signIn` or `/web/auth/admin/signIn`, copy `rslt.token` and paste it under **Authorize**."
    },
    servers: [{ url: "/" }],
    components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
        schemas: {
            ApiResponse: {
                type: "object",
                properties: {
                    sts: { type: "boolean", description: "true on success" },
                    msg: { type: "string" },
                    rslt: { description: "Result data" },
                    error: { description: "Field errors, for example { \"email\": \"Enter a valid email address\" }" }
                }
            }
        }
    },
    paths
};
