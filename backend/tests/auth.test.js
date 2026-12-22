const { test, before, after } = require("node:test");
const assert                  = require("node:assert/strict");
const helper                  = require("./helper");

const { post, password } = helper;
before(helper.start);
after(helper.stop);

const newUser = { name: "Asha", email: "asha@aquamart.test", mobileNo: "9876543210", password };

test("sign up hashes the password and never returns it", async () => {
    const res = await post("/web/auth/cust/signUp", newUser);
    assert.equal(res.status, 201);
    assert.equal(res.body.rslt.user.role, "Customer");
    assert.equal(JSON.stringify(res.body).includes("password"), false);
    const saved = (await helper.table("customer").findOne({ query: { email: newUser.email }, project: "+password" })).rslt.record;
    assert.match(saved.password, /^\$2/);
});

test("sign up rejects duplicates, weak input and a role sent by the client", async () => {
    assert.equal((await post("/web/auth/cust/signUp", newUser)).status, 409);
    const weak = await post("/web/auth/cust/signUp", { name: "A", email: "bad", mobileNo: "123", password: "short" });
    assert.equal(weak.status, 400);
    assert.deepEqual(Object.keys(weak.body.error).sort(), ["email", "mobileNo", "name", "password"]);
    const role = await post("/web/auth/cust/signUp", { ...newUser, email: "x@aquamart.test", role: "Admin" });
    assert.equal(role.status, 400);
    assert.ok(role.body.error.role);
});

test("sign in fails with 401 and blocks query injection", async () => {
    assert.equal((await post("/web/auth/cust/signIn", { email: newUser.email, password: "Wrong@123" })).status, 401);
    assert.equal((await post("/web/auth/cust/signIn", { email: { $ne: null }, password: { $ne: null } })).status, 400);
});

test("sign out makes the token unusable", async () => {
    const { token } = await helper.createUser();
    assert.equal((await post("/web/common/customer/profile", {}, token)).status, 200);
    assert.equal((await post("/web/common/customer/signOut", {}, token)).status, 200);
    assert.equal((await post("/web/common/customer/profile", {}, token)).status, 401);
});

test("every admin API needs an admin token", async () => {
    const { apiList } = require("@middlewares/routesHandler");
    const { token }   = await helper.createUser("Customer");
    const urls = [...apiList].filter(([, { meta }]) => meta.logMode.join() === "Admin").flatMap(([key, { nonSchema }]) => Object.keys(nonSchema.apiRuleInfo).map(name => `/web/${key}/${name}`));
    assert.ok(urls.length > 10);
    for (const url of urls) {
        assert.equal((await post(url)).status, 401, url);
        assert.equal((await post(url, {}, token)).status, 403, url);
    }
});

test("unknown APIs return 404 and other methods 405", async () => {
    assert.equal((await post("/web/shop/unknown/search")).status, 404);
    assert.equal((await post("/web/shop/product/constructor")).status, 404);
    assert.equal((await helper.request(helper.app).get("/web/shop/product/search")).status, 405);
    assert.equal((await post("/mob/shop/product/search")).status, 403);
    assert.equal((await post("/unknown")).status, 404);
});

test("admins and customers are separate accounts", async () => {
    const [admin, customer] = await Promise.all([helper.createUser("Admin"), helper.createUser("Customer")]);
    const signIn = (type, email, pwd = password) => post(`/web/auth/${type}/signIn`, { email, password: pwd });
    assert.equal((await signIn("cust", admin.email)).status, 401);
    assert.equal((await signIn("admin", customer.email)).status, 401);

    //The same email may be used in both. Each login opens its own account.
    const res = await post("/web/auth/cust/signUp", { ...newUser, email: admin.email, password: "Other@1234" });
    assert.equal(res.status, 201);
    assert.equal(res.body.rslt.user.role, "Customer");
    assert.equal((await signIn("admin", admin.email, "Other@1234")).status, 401);
    assert.equal((await signIn("admin", admin.email)).body.rslt.user.role, "Admin");
    assert.equal((await post("/web/shop/adminDashboard/summary", {}, res.body.rslt.token)).status, 403);

    assert.equal((await post("/web/common/user/profile", {}, admin.token)).body.rslt.email, admin.email);
    assert.equal((await post("/web/common/user/profile", {}, customer.token)).status, 403);
    assert.equal((await post("/web/common/customer/profile", {}, admin.token)).status, 403);
    assert.equal((await post("/web/auth/admin/signUp", newUser)).status, 404);
});

test("a disabled account stops working at once", async () => {
    const { token, email } = await helper.createUser();
    await helper.table("customer").findOneAndUpdate({ query: { email }, updInfo: { $set: { status: "Inactive" } } });
    assert.equal((await post("/web/common/customer/profile", {}, token)).status, 401);
    assert.equal((await post("/web/auth/cust/signIn", { email, password })).status, 403);
});

test("the login limit cannot be passed by with another spelling of the address", async () => {
    for (const url of ["/web//auth/cust/signIn", "/web/%61uth/cust/signIn", "/web/auth/cust//signIn"]) {
        assert.equal((await post(url, { email: newUser.email, password })).status, 404, url);
    }
    assert.ok((await post("/web/auth/cust/signIn", { email: newUser.email, password })).headers.ratelimit);
});

test("odd input gives a clear error and not a server error", async () => {
    assert.equal((await post("/web/shop/product/search", { searchVal: "a\0b" })).status, 400);
    assert.equal((await post("/web/shop/product/%E0%A4%A")).status, 400);
    const long = await post("/web/auth/cust/signUp", { ...newUser, email: "tamil@aquamart.test", password: `Aa1!${"அ".repeat(30)}` });
    assert.ok(long.body.error.password);
    assert.ok((await post("/web/auth/cust/signUp", { ...newUser, email: "name@example..com" })).body.error.email);
});

test("tester login works without a password and only when it is switched on", async () => {
    const { env } = require("@config/global");
    const [admin, customer] = await Promise.all([helper.createUser("Admin"), helper.createUser()]);
    Object.assign(env, { demoLogin: true, testerAdminEmail: admin.email, testerCustomerEmail: customer.email });
    assert.equal((await post("/web/common/demo/info")).body.rslt.enabled, true);
    const asAdmin = (await post("/web/auth/demo/admin")).body.rslt;
    assert.equal(asAdmin.user.email, admin.email);
    assert.equal((await post("/web/shop/adminDashboard/summary", {}, asAdmin.token)).status, 200);
    assert.equal((await post("/web/auth/demo/customer")).body.rslt.user.role, "Customer");
    //No other account can be chosen.
    assert.equal((await post("/web/auth/demo/admin", { email: customer.email })).status, 400);

    env.testerAdminEmail = "";
    assert.equal((await post("/web/auth/demo/admin")).status, 404);
    Object.assign(env, { demoLogin: false, testerAdminEmail: admin.email });
    assert.equal((await post("/web/common/demo/info")).body.rslt.enabled, false);
    assert.equal((await post("/web/auth/demo/admin")).status, 404);
    assert.equal((await post("/web/auth/demo/customer")).status, 404);
});

test("tester accounts are created once in their own collections", async () => {
    const { createAccount } = require("@db/account");
    const data = { name: "Tester", mobileNo: "9000000011", email: "tester@aquamart.test", password };
    await Promise.all([createAccount("user", data), createAccount("customer", data)]);
    await createAccount("user", { ...data, password: "Other@1234" });
    for (const type of ["admin", "cust"]) {
        assert.equal((await post(`/web/auth/${type}/signIn`, { email: data.email, password })).status, 200);
    }
    assert.equal((await createAccount("user", { ...data, email: "" })).sts, false);
});
