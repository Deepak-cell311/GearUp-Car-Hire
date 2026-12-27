const assert = require("node:assert/strict");
const { before, after, test } = require("node:test");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createApp } = require("../server");

process.env.JWT_SECRET_KEY = "fictional-test-key-not-for-deployment-123456789";
process.env.FRONTEND_ORIGIN = "http://localhost:3000";
const { userRows, bookingRows } = require("./persistence-double");
const otherOwner = new mongoose.Types.ObjectId();
let server, origin, token, otherToken;
const account = { username: "Demo User", email: "first@example.invalid", password: "fictional-Password123" };
const another = { username: "Other Demo", email: "other@example.invalid", password: "fictional-Password456" };
function booking(overrides = {}) {
  return {
    carType: "VW Golf 6", pickUp: "Mumbai", dropOff: "Noida",
    pickTime: new Date(Date.now() + 86400000).toISOString(),
    dropTime: new Date(Date.now() + 2 * 86400000).toISOString(),
    name: "Demo", lastName: "Driver", phone: "0000000000", age: "25",
    email: "driver@example.invalid", address: "Synthetic street", city: "Demo City", zipcode: "000000", ...overrides
  };
}
async function req(path, { method = "POST", body, auth, headers = {} } = {}) {
  const res = await fetch(origin + path, {
    method, headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(auth ? { Authorization: auth } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, data: await res.json(), headers: res.headers };
}
const userPath = "/api/user";
before(async () => {
  server = createApp().listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
});
after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });

test("01 registration normalizes email, hashes password, never exposes credentials", async () => {
  const result = await req(userPath + "/register", { body: { ...account, email: " FIRST@EXAMPLE.INVALID " } });
  assert.equal(result.status, 201);
  assert.deepEqual(Object.keys(result.data).sort(), ["msg", "userId"]);
  assert.equal(userRows[0].email, account.email);
  assert.notEqual(userRows[0].password, account.password);
  assert.equal(await bcrypt.compare(account.password, userRows[0].password), true);
});
test("02 rejects non-string query injection, short and oversized password", async () => {
  for (const body of [{ ...account, email: { $ne: null } }, { ...account, password: "abc" }, { ...account, password: "😃".repeat(30) }]) {
    assert.equal((await req(userPath + "/register", { body })).status, 400);
  }
});
test("03 duplicate registration is 409", async () => {
  assert.equal((await req(userPath + "/register", { body: account })).status, 409);
});
test("04 invalid email, password, missing account return promptly", async () => {
  assert.equal((await req(userPath + "/signin", { body: { ...account, email: { $ne: null } } })).status, 400);
  for (const body of [{ ...account, email: "missing@example.invalid" }, { ...account, password: "wrong" }]) {
    assert.equal((await req(userPath + "/signin", { body })).status, 401);
  }
});
test("05 valid signin issues real expiring HS256 subject-bound JWT", async () => {
  const response = await req(userPath + "/signin", { body: account });
  assert.equal(response.status, 200);
  token = response.data.token;
  const claims = jwt.verify(token, process.env.JWT_SECRET_KEY, { algorithms: ["HS256"], issuer: "gearup-api", audience: "gearup-web" });
  assert.equal(claims.sub, String(userRows[0]._id));
  assert.equal(claims.exp - claims.iat, 3600);
  assert.equal(response.data.password, undefined);
});
test("06 denies anonymous, placeholder, forged, expired and subjectless token", async () => {
  const expired = jwt.sign({}, process.env.JWT_SECRET_KEY, { subject: String(userRows[0]._id), issuer: "gearup-api", audience: "gearup-web", expiresIn: -1 });
  const noExpiry = jwt.sign({}, process.env.JWT_SECRET_KEY, { subject: String(userRows[0]._id), issuer: "gearup-api", audience: "gearup-web" });
  const wrongIssuer = jwt.sign({}, process.env.JWT_SECRET_KEY, { subject: String(userRows[0]._id), issuer: "other", audience: "gearup-web", expiresIn: 100 });
  const forged = jwt.sign({}, "fake-signing-secret", { subject: String(userRows[0]._id), issuer: "gearup-api", audience: "gearup-web", expiresIn: 100 });
  for (const auth of [undefined, "Bearer your-auth-token", "Bearer " + forged, "Bearer " + expired, "Bearer " + noExpiry, "Bearer " + wrongIssuer]) {
    assert.equal((await req(userPath + "/booking", { body: booking(), auth })).status, 401);
    assert.equal((await req(userPath + "/booking", { method: "GET", auth })).status, 401);
  }
});
test("07 rejects unknown account even with valid signed token", async () => {
  const absent = jwt.sign({}, process.env.JWT_SECRET_KEY, { subject: String(otherOwner), issuer: "gearup-api", audience: "gearup-web", expiresIn: 100 });
  assert.equal((await req(userPath + "/booking", { method: "GET", auth: "Bearer " + absent })).status, 401);
});
test("08 valid booking is owner-bound and returns no personal data", async () => {
  const result = await req(userPath + "/booking", { body: booking({ userId: String(otherOwner), _id: String(otherOwner), price: 0, createdAt: "2000-01-01" }), auth: "Bearer " + token });
  assert.equal(result.status, 201);
  assert.deepEqual(Object.keys(result.data).sort(), ["bookingId", "message"]);
  assert.equal(String(bookingRows[0].userId), String(userRows[0]._id));
  assert.notEqual(String(bookingRows[0]._id), String(otherOwner));
  assert.equal(bookingRows[0].price, undefined);
  assert.notEqual(bookingRows[0].createdAt.toISOString(), "2000-01-01T00:00:00.000Z");
});
test("09 rejects unsupported car/location, invalid date, past pickup, reversed or >30-day rental", async () => {
  const now = Date.now();
  for (const body of [
    booking({ carType: "Other" }), booking({ pickUp: "Other" }), booking({ dropTime: "not-date" }),
    booking({ pickTime: new Date(now - 100000).toISOString() }),
    booking({ dropTime: new Date(now + 100000).toISOString() }),
    booking({ dropTime: new Date(now + 32 * 86400000).toISOString() })
  ]) assert.equal((await req(userPath + "/booking", { body, auth: "Bearer " + token })).status, 400);
});
test("10 rejects underage, invalid contact values and oversized body", async () => {
  for (const body of [booking({ age: 17 }), booking({ age: "2.5" }), booking({ email: { $ne: null } }), booking({ phone: "not-a-phone" }), booking({ name: "   " })])
    assert.equal((await req(userPath + "/booking", { body, auth: "Bearer " + token })).status, 400);
  assert.equal((await req(userPath + "/booking", { body: { padding: "x".repeat(17000) }, auth: "Bearer " + token })).status, 413);
});
test("11 history is owner-scoped and omits private contact fields", async () => {
  assert.equal((await req(userPath + "/register", { body: another })).status, 201);
  otherToken = (await req(userPath + "/signin", { body: another })).data.token;
  const empty = await req(userPath + "/booking", { method: "GET", auth: "Bearer " + otherToken });
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.data.bookings, []);
  assert.equal((await req(userPath + "/booking", { body: booking({ carType: "Toyota Camry" }), auth: "Bearer " + otherToken })).status, 201);
  const history = await req(userPath + "/booking?userId=" + userRows[1]._id, { method: "GET", auth: "Bearer " + token });
  assert.equal(history.status, 200);
  assert.equal(history.data.bookings.length, 1);
  const record = history.data.bookings[0];
  assert.equal(record.carType, "VW Golf 6");
  assert.deepEqual(Object.keys(record).sort(), ["_id", "carType", "createdAt", "dropOff", "dropTime", "pickTime", "pickUp"]);
});
test("12 actual health entrypoint and CORS behavior", async () => {
  const response = await req("/", { method: "GET", headers: { origin: "http://localhost:3000" } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
  const disallowed = await req("/", { method: "GET", headers: { origin: "https://other.example.invalid" } });
  assert.notEqual(disallowed.headers.get("access-control-allow-origin"), "https://other.example.invalid");
});
