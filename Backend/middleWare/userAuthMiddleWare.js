const jwt = require("jsonwebtoken");
const User = require("../models/userAuth.model");

async function authMiddleware(req, res, next) {
  const auth = req.get("Authorization") || "";
  const match = /^Bearer ([^\s]+)$/.exec(auth);
  const deny = () => res.status(401).json({ message: "Sign in required" });
  if (!match) return deny();
  let claims;
  try {
    claims = jwt.verify(match[1], process.env.JWT_SECRET_KEY, {
      algorithms: ["HS256"], issuer: "gearup-api", audience: "gearup-web"
    });
    if (typeof claims.sub !== "string" || !/^[a-f\d]{24}$/i.test(claims.sub) || typeof claims.exp !== "number") return deny();
  } catch (_) { return deny(); }
  try {
    const user = await User.findById(claims.sub);
    if (!user) return deny();
    req.userID = user._id;
    next();
  } catch (_) {
    return res.status(503).json({ message: "Authentication unavailable" });
  }
}
module.exports = authMiddleware;
