# AquaMart: fish and seafood e-commerce

MERN stack store with a customer website, an admin panel and Razorpay test-mode payments.

| Part | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, Mongoose, Zod, JWT, bcrypt |
| Database | MongoDB |
| Payment | Razorpay (test mode), plus a local mock mode |
| Tests and docs | Node test runner, Supertest, Swagger (OpenAPI 3.1) |

## Setup

You need Node.js 22.13 or newer and MongoDB running on `127.0.0.1:27017`.

**1. Backend**

```bash
cd backend
npm install
cp config/.env.example config/.env
```

Open `config/.env` and set `jwtSecret`. This command prints a random value:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then add the sample data and start the API:

```bash
npm run seed
npm run dev
```

**2. Frontend** (second terminal)

```bash
cd frontend
npm install
npm run dev
```

| Page | Address |
| --- | --- |
| Store | http://localhost:5173 |
| Admin panel | http://localhost:5173/admin (login at `/admin/login`) |
| API docs | http://localhost:5001/docs |

The demo admin and customer logins are the `seed...` values in `backend/config/.env`. Change them before you use the project anywhere but your own computer.

**For testers:** the login page has two links, **Tester customer** and **Tester admin**. They log in with one click, without a password or sign-up. The accounts come from the `tester...` values in `config/.env` and are created when the server starts: the admin in the `user` collection, the customer in the `customer` collection. They are on because `.env.example` contains `demoLogin=true`. Set it to `false` for a real store, because anyone could open the admin panel.

**Customer and admin side by side:** `npm run dev` opens the store on port 5173. `npm run dev:admin`, in a second terminal in `frontend`, opens the admin panel on port 5174. Each address keeps its own login, so you can be both at the same time.

## Payments

### Mock mode (default)

`paymentMode=mock` needs no account. Checkout opens a window where you choose success, failure or cancel. The backend creates and verifies an HMAC signature in the same format as Razorpay, so the same verification code runs in both modes. The server refuses to start in mock mode when `nodeEnv=production`.

### Razorpay test mode

1. Sign up at https://dashboard.razorpay.com and switch the dashboard to **Test** mode. No real money moves in this mode.
2. Open **Account & Settings > Websites & API keys** (older menus say **API Keys**) and select **Generate Key**. Download both values, because the dashboard shows only the Key Id afterwards.
3. Edit `backend/config/.env`:
   ```
   paymentMode=razorpay
   razorpayKeyId=rzp_test_xxxxxxxx
   razorpayKeySecret=xxxxxxxx
   ```
4. Restart the backend and place a **new** order. The Razorpay window opens at checkout.

**Easiest way to test:** in the Razorpay window choose **Netbanking**, then any bank. A demo bank page opens in the same tab with two buttons, **Success** and **Failure**. After that you come back to the order page with the result.

| Other tests | Value |
| --- | --- |
| Card, success | `4100 2800 0000 1007`, any future expiry, any CVV, then an OTP of 4 to 10 digits |
| Card, failure | The same card with an OTP of fewer than 4 digits |

The card values come from the Razorpay docs for [test cards](https://razorpay.com/docs/payments/payments/test-card-details/). The UPI QR code is shown, but it cannot be paid in test mode, because real UPI apps do not accept test codes. Keep **Automatic Capture** on under **Account & Settings > Payments Capture**.

**Webhook (optional).** It confirms an order even if the customer closes the browser right after paying. Razorpay needs a public address, so use a tunnel such as ngrok for local testing. Add `https://<your-address>/web/shop/webhook/razorpay` with the events `payment.captured`, `order.paid` and `payment.failed`, and put the same secret in `razorpayWebhookSecret`.

### How a payment is kept safe

1. `order/create` reads products and prices from the database, calculates the total and reserves the stock.
2. `payment/create` creates one gateway order for that total. A retry reuses it.
3. The bank page opens in the same tab, because many browsers block pop-ups. Razorpay then returns to `callback/razorpay`, which checks the signature against the gateway order id saved on the server, then marks the payment Paid and the order Confirmed.
4. If the customer pays but never comes back (closed browser, reload), the server asks Razorpay itself: when the order is opened again, before a second payment, and before an unpaid order is cancelled.
5. Every update has its condition in the query (for example "only if not Paid"), and unique indexes back it up. Repeated callbacks change nothing.
6. If money arrives after an order was cancelled or expired, the order stays cancelled and is marked **Refund due**.

## Environment variables

Every variable is explained in [backend/config/.env.example](backend/config/.env.example).

| Variable | Required | Use |
| --- | --- | --- |
| `mongoURI` | Yes | Database address |
| `jwtSecret` | Yes | Signs login tokens, at least 32 characters |
| `paymentMode` | Yes | `mock` or `razorpay` |
| `razorpayKeyId`, `razorpayKeySecret` | In razorpay mode | Test API keys |
| `demoLogin`, `tester...` | No | One-click tester logins on the login page |
| `razorpayWebhookSecret` | For the webhook | Verifies webhook calls |
| `port`, `origin` | No | API port and allowed frontend address |
| `gstRate` | No | GST in percent, included in the product prices |
| `deliveryFee`, `freeDeliveryAbove`, `maxQtyPerItem`, `orderExpireMinutes` | No | Store rules |

The frontend works without any. See [frontend/.env.example](frontend/.env.example) for a separate API domain.

## Backend structure

```
backend/
    server.js                  express setup and start-up
    config/                    .env, settings and static lists, start-up checks
    core/<module>/
        api/                   routes, one file per API group (admin files start with "admin")
        models/                business logic, one class per collection
        validation/            checks called by the models, one function per method
    db/
        schema/                mongoose schemas and indexes
        nonSchema/<module>/    zod rule for every API: field types and sizes
        common.js, query.js    shared fields and database operations
        seed.js                sample data
        account.js             creates the demo and tester accounts
    middlewares/               request, routes, auth, validation and error handlers
    npm/                       third-party packages in one place
    utils/                     common and file helpers
    xternal/                   outside services: razorpay (payments), indiaPost (pincodes)
    docs/, tests/, uploads/    API docs, tests, product images
```

A request to `/web/shop/adminProduct/addUpd` goes through these steps:

1. `routesHandler` finds `core/shop/api/adminProduct.js`.
2. `authHandler` checks the token and the role.
3. `validateApi` checks the body with the zod rule in `db/nonSchema/shop/adminProduct.js`.
4. The `Product` model runs `core/shop/validation/product.js`, then does the work.

Models and database helpers return `{ sts, code, msg, rslt, error }` instead of throwing. `reqHandler` turns `code` into the HTTP status. All files use 4 spaces for indentation (see `.editorconfig`).

Every API uses POST and returns the same shape, with a matching HTTP status code. The only exception is `callback/razorpay`, which sends the customer on to the order page:

```json
{ "sts": false, "msg": "Please check the highlighted fields", "rslt": [], "error": { "email": "Enter a valid email address" } }
```

### Collections

| Collection | Purpose |
| --- | --- |
| `user` | Admin accounts |
| `customer` | Customer accounts. Kept apart from admins, so a customer record can never become an admin |
| `category`, `product` | Catalogue. A product refers to its category |
| `cart` | One per customer. Stores product and quantity only, never prices |
| `address` | Saved delivery addresses of customers |
| `order` | Item snapshot, address, totals, status and history |
| `payment` | One per order, with gateway references, amount in paise and every try |
| `webhookEvent` | Webhook events already handled |
| `revokedToken` | Logged-out tokens, removed automatically when they expire |

## Tests

```bash
cd backend
npm test
```

The 54 tests cover both logins and roles, saved addresses, product rules and filters, order totals, stock under parallel orders, order status flow, payment signatures, repeated callbacks, webhooks and late payments. Each test file uses its own temporary database, which is deleted afterwards.

## Completed features

- Responsive shopping home page: short hero, aisle navigation, today's deals, fresh catch, every category, featured products and footer
- Live cart beside the products with quantity controls and progress to free delivery
- Customer register and login, separate admin login, logout, Admin and Customer roles, limit on login attempts
- Product and category management with image upload or image URL
- Search with suggestions, filters for category, price, discount and stock, sorting and pagination
- Product page with quantity, "Add to cart", "Buy now" and related products
- Saved addresses with a default, city and state filled in from the pincode
- GST shown in the cart, at checkout and on every order. The server calculates it and saves it with the order
- Cart, checkout, order history, order details, cancel and pay again
- Razorpay checkout, signature verification, webhook and mock mode
- Admin dashboard, orders, payments, low stock list with quick restocking
- Loading, empty and error states
- API docs, tests and seed data

## Known limitations

- Checked with a real Razorpay test account and Netbanking: a successful, failed and cancelled payment, and a payment where the browser never came back. Test cards and the webhook have not been run against Razorpay itself. The webhook is covered by automated tests.
- Refunds are marked in the admin panel but must be sent from the Razorpay dashboard.
- The cart needs a login. There is no guest cart.
- The login token is kept in `localStorage`. A production store should prefer an httpOnly cookie.
- Uploaded images are saved on the server disk. Use cloud storage when running more than one server.
- The pincode lookup uses the free public service `api.postalpincode.in`. Only the pincode is sent. If it is not available, the customer types the city and state.
- One GST rate is used for all products and is already included in the prices. A real store needs the correct rate for each product and tax invoices.
- There is no email, SMS or password reset.
- MongoDB transactions are not used, because they need a replica set. Stock is protected by atomic updates and rollback. If the server stops in the middle of creating an order, reserved stock may need a manual correction.
- Product photos are free-licence pictures from Wikimedia Commons, credited on the `/credits` page. Seer fish shows whole fish instead of steaks, and the tuna photo is not confirmed as yellowfin.

## Screenshots

| | |
| --- | --- |
| ![Home](docs/screenshots/home.jpg) | ![Shop](docs/screenshots/shop.jpg) |
| ![Product](docs/screenshots/product.jpg) | ![Checkout](docs/screenshots/checkout.jpg) |
| ![Razorpay test payment](docs/screenshots/test-payment.jpg) | ![Paid order](docs/screenshots/order-paid.jpg) |
| ![Admin dashboard](docs/screenshots/admin-dashboard.jpg) | ![Admin order](docs/screenshots/admin-order.jpg) |
| ![Login with tester links](docs/screenshots/login.jpg) | |
