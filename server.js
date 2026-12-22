require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { validateEnv } = require("./config/validateEnv");

const { errors: envErrors, warnings: envWarnings } = validateEnv();
envWarnings.forEach((warning) => console.warn(`Warning: ${warning}`));
if (envErrors.length) {
  envErrors.forEach((error) => console.error(`Configuration error: ${error}`));
  process.exit(1);
}

const servicesRoutes = require("./routes/services");
const categoriesRoutes = require("./routes/categories");
const applicationsRoutes = require("./routes/applications");
const authRoutes = require("./routes/auth");
const assistantRoutes = require("./routes/assistant");
const ttsRoutes = require("./routes/tts");
const paymentsRoutes = require("./routes/payments");
const citizensRoutes = require("./routes/citizens");
const contactRoutes = require("./routes/contact");
const { warmUpMailer } = require("./utils/mailer");

const app = express();
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

// Behind a reverse proxy or load balancer, set TRUST_PROXY to the number of
// proxies in front of this server (usually 1). Rate limits then use each
// visitor's real address instead of the proxy's.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(hops) ? hops : process.env.TRUST_PROXY);
}

app.use(
  cors({
    credentials: true,
    origin: (origin, callback) => {
      const isLocalDevelopmentOrigin =
        process.env.NODE_ENV !== "production" &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");

      callback(null, !origin || origin === clientOrigin || isLocalDevelopmentOrigin);
    },
  })
);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "gramaswara-server", time: new Date().toISOString() });
});

app.use("/api/services", servicesRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/applications", applicationsRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/citizens", citizensRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/tts", ttsRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Gramaswara API running on http://localhost:${PORT}`);
    warmUpMailer();
  });
});
