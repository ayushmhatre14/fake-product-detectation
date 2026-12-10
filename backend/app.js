const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const verifyRoutes = require("./routes/verify");
const adminRoutes = require("./routes/admin");
const reportRoutes = require("./routes/reports");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification requests, please try again in a minute." },
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "fake-product-detection-backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/verify", publicLimiter, verifyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reports", publicLimiter, reportRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use(errorHandler);

module.exports = app;
