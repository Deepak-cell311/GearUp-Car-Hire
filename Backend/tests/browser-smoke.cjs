// Optional local smoke: run against compiled frontend and actual Express routes using
// fictional in-memory model doubles. No live Mongo, no remote network requests.
const assert = require("node:assert/strict");
const path = require("node:path");
const express = require("express");
const { chromium } = require("playwright");
const { createApp } = require("../server");
require("./persistence-double");
process.env.JWT_SECRET_KEY = "fictional-browser-smoke-key-not-for-deployment";
process.env.FRONTEND_ORIGIN = "http://localhost:3000";
const backend = createApp().listen(5000, "127.0.0.1");
const frontend = express();
const build = path.join(__dirname, "../../Frontend/build");
frontend.use(express.static(build));
frontend.get("*", (_req, res) => res.sendFile(path.join(build, "index.html")));
const web = frontend.listen(3000, "127.0.0.1");
const base = "http://localhost:3000";
async function signUpAndLogin(page, email) {
  await page.goto(base + "/register");
  await page.locator("input[name=username]").fill("Fictional Driver");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill("SyntheticPassword123");
  await page.locator("input[name=confirmPassword]").fill("SyntheticPassword123");
  await Promise.all([page.waitForURL("**/signin"), page.locator("form button[type=submit]").click()]);
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill("SyntheticPassword123");
  await Promise.all([page.waitForURL(base + "/"), page.locator("form button[type=submit]").click()]);
  await page.getByRole("heading", { name: "Your demo rental requests" }).waitFor();
  await page.getByText("No saved requests yet.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("token").split(".").length), 3);
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    // Avoid third-party resources: the demo serves its own frontend and API.
    await page.route("**/*", route => /^http:\/\/(?:localhost|127\.0\.0\.1):(?:3000|5000)(?:\/|$)/.test(route.request().url()) ? route.continue() : route.abort());
    await signUpAndLogin(page, "browser-first@example.invalid");
    console.log("PASS signup, signin, signed token, empty history");
    const selects = page.locator(".box-form select");
    await selects.nth(0).selectOption("VW Golf 6");
    await selects.nth(1).selectOption("Mumbai");
    await selects.nth(2).selectOption("Noida");
    await page.locator("#picktime").fill(new Date(Date.now() + 86400000).toISOString().slice(0,16));
    await page.locator("#droptime").fill(new Date(Date.now() + 2 * 86400000).toISOString().slice(0,16));
    await page.getByRole("button", { name: "Search", exact: true }).click();
    for (const [placeholder, value] of Object.entries({
      "Enter your first name": "Synthetic", "Enter your last name": "Driver", "Enter your phone number": "0000000000",
      "18": "25", "Enter your email address": "browser-first@example.invalid", "Enter your street address": "Fictional Street",
      "Enter your city": "Demo City", "Enter your zip code": "000000"
    })) await page.getByPlaceholder(placeholder, { exact: true }).fill(value);
    await page.getByRole("button", { name: "Save demo request" }).click();
    await page.getByText("Demo booking request saved. No vehicle was reserved.", { exact: true }).waitFor();
    await page.getByRole("region", { name: "Your demo rental requests" }).getByText("VW Golf 6", { exact: true }).waitFor();
    console.log("PASS authenticated booking form, persisted history using actual HTTP and model doubles");
    await page.reload();
    await page.getByRole("region", { name: "Your demo rental requests" }).getByText("VW Golf 6", { exact: true }).waitFor();
    console.log("PASS reload retains account session and history");
    const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await other.route("**/*", route => /^http:\/\/(?:localhost|127\.0\.0\.1):(?:3000|5000)(?:\/|$)/.test(route.request().url()) ? route.continue() : route.abort());
    await signUpAndLogin(other, "browser-other@example.invalid");
    assert.equal(await other.getByRole("region", { name: "Your demo rental requests" }).getByText("VW Golf 6", { exact: true }).count(), 0);
    console.log("PASS second account at mobile viewport sees no other user's request");
    await page.evaluate(() => localStorage.setItem("token", "your-auth-token"));
    await page.reload();
    assert.equal(await page.evaluate(() => localStorage.getItem("token")), null);
    assert.equal(await page.getByRole("heading", { name: "Your demo rental requests" }).count(), 0);
    console.log("PASS legacy placeholder removed; protected UI hidden");
  } finally { await browser.close(); backend.close(); web.close(); }
})().catch(error => { console.error(error); backend.close(); web.close(); process.exitCode = 1; });
