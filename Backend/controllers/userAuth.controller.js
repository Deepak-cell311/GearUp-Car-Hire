const User = require("../models/userAuth.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

function emailValue(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return normalized.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}
function passwordValid(value, min = 1) {
  return typeof value === "string" && value.length >= min && Buffer.byteLength(value) <= 72;
}
function tokenFor(id) {
  return jwt.sign({}, process.env.JWT_SECRET_KEY, {
    subject: id.toString(), algorithm: "HS256", expiresIn: "1h", issuer: "gearup-api", audience: "gearup-web"
  });
}
function respondError(res) {
  return res.status(500).json({ message: "An error occurred while processing your request" });
}

async function signin(req, res) {
  const email = emailValue(req.body?.email);
  const password = req.body?.password;
  if (!email || !passwordValid(password)) return res.status(400).json({ message: "Invalid email or password format" });
  try {
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Invalid credentials" });
    return res.status(200).json({ msg: "Login successful", token: tokenFor(user._id), userId: user._id.toString() });
  } catch (_) { return respondError(res); }
}

async function register(req, res) {
  const email = emailValue(req.body?.email);
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = req.body?.password;
  if (!email || !username || username.length > 100 || !passwordValid(password, 8))
    return res.status(400).json({ message: "Enter a valid username, email and password (8 characters minimum; 72 bytes maximum)" });
  try {
    if (await User.findOne({ email })) return res.status(409).json({ message: "User already exists" });
    const user = await User.create({ username, email, password: await bcrypt.hash(password, 10) });
    return res.status(201).json({ msg: "Registration successful", userId: user._id.toString() });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "User already exists" });
    return respondError(res);
  }
}
module.exports = { register, signin };
