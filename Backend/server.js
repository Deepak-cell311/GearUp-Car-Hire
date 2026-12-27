const express = require("express");
const cors = require("cors");
const path = require("path");
const userRoutes = require("./routes/userRoutes");
const connectDB = require("./database/db");
const User = require("./models/userAuth.model");

require("dotenv").config({ path: path.join(__dirname, ".env") });

function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  }));
  app.use(express.json({ limit: "16kb" }));
  app.get("/", (_req, res) => res.status(200).json({ message: "API is running" }));
  app.use("/api/user", userRoutes);
  app.use((err, _req, res, _next) => {
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Request too large" });
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON" });
    res.status(500).json({ message: "An error occurred while processing your request" });
  });
  return app;
}

async function start() {
  if (typeof process.env.JWT_SECRET_KEY !== "string" || Buffer.byteLength(process.env.JWT_SECRET_KEY) < 32)
    throw new Error("JWT_SECRET_KEY must contain at least 32 bytes");
  await connectDB();
  await User.init();
  createApp().listen(process.env.PORT || 5000, () => console.log("API ready"));
}

if (require.main === module) {
  start().catch(() => {
    console.error("Startup failed; verify configuration, database and unique email index.");
    process.exit(1);
  });
}
module.exports = { createApp };
