const http = require("http");
const express = require("express");
const compression = require("compression");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const os = require("os");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const connectDB = require("./config/db");
const { createCorsOriginChecker } = require("./config/cors");
const { limiter: rateLimiter } = require("./middleware/rateLimiter");
const { initializeSocket } = require("./config/socket");
const { UPLOAD_ROOT } = require("./services/fileUploadService");

const app = express();
app.set("trust proxy", 1); // Trust first proxy (required for rate limiter behind proxy)

const corsOptions = {
  origin: createCorsOriginChecker({ label: "HTTP CORS" }),
  credentials: true,
};

// Middleware
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(compression()); // Compress all responses
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
); // Security headers (includes XSS protection)
app.use(
  morgan("dev", {
    skip: (req, res) => {
      // Define noisy paths to skip logging for successful requests
      const noisyPaths = [
        "/api/patients/notifications",
        "/api/patients/auth/me",
        "/api/patients/announcements",
        "/api/patients/doctors/featured",
        "/api/patients/doctors/specialties",
        "/api/patients/doctors",
        "/api/doctors/notifications",
        "/api/doctors/auth/me",
        "/api/doctors/announcements",
        "/api/admin/notifications",
        "/api/admin/auth/me",
        "/api/admin/dashboard/stats",
        "/api/admin/dashboard/activities",
        "/api/admin/dashboard/charts",
        "/api/admin/doctors",
        "/api/admin/users",
        "/api/admin/specialties",
        "/api/admin/services",
        "/api/admin/announcements",
        "/api/admin/support",
        "/api/admin/settings",
        "/api/doctors/auth/logout",
        "/api/patients/auth/logout",
        "/api/admin/auth/logout",
        "/api/specialties",
        "/api/services",
        "/health",
      ];
      return (
        res.statusCode < 400 &&
        noisyPaths.some((path) => req.originalUrl.startsWith(path))
      );
    },
  })
); // Logging
app.use(express.json({ limit: "10mb" })); // Parse JSON bodies with size limit
app.use(express.urlencoded({ extended: true, limit: "10mb" })); // Parse URL-encoded bodies with size limit
app.use(cookieParser()); // Parse cookies

// Serve uploaded files from backend/uploads (before the API rate limiter)
app.use("/uploads", express.static(UPLOAD_ROOT, { maxAge: "7d", index: false }));

app.use(rateLimiter); // General rate limiting

// Connect to database
connectDB();




// Auth Routes
app.use("/api/patients/auth", require("./routes/patient-routes/auth.routes"));
app.use("/api/doctors/auth", require("./routes/doctor-routes/auth.routes"));

app.use("/api/admin/auth", require("./routes/admin-routes/auth.routes"));

// Patient Routes (Profile is handled in auth.routes.js)
app.use(
  "/api/patients/upload",
  require("./routes/patient-routes/upload.routes")
);
app.use("/api/patients/referrals", require("./routes/patient-routes/referral.routes"));
app.use("/api/doctors/referrals", require("./routes/doctor-routes/referral.routes"));
app.use("/api/doctors/subscription", require("./routes/doctor-routes/subscription.routes"));
app.use("/api/admin/subscriptions", require("./routes/admin-routes/subscription.routes"));
app.use(
  "/api/patients/doctors",
  require("./routes/patient-routes/doctor.routes")
);
app.use(
  "/api/patients/support",
  require("./routes/patient-routes/support.routes")
);
app.use(
  "/api/patients/notifications",
  require("./routes/patient-routes/notification.routes")
);
app.use(
  "/api/patients/fcm-tokens",
  require("./routes/patient-routes/fcmToken.routes")
);
app.use(
  "/api/patients/announcements",
  require("./routes/patient-routes/announcement.routes")
);

// Doctor Routes (Profile is handled in auth.routes.js)
app.use("/api/doctors/upload", require("./routes/doctor-routes/upload.routes"));
app.use(
  "/api/doctors/support",
  require("./routes/doctor-routes/support.routes")
);
app.use(
  "/api/doctors/notifications",
  require("./routes/doctor-routes/notification.routes")
);
app.use(
  "/api/doctors/fcm-tokens",
  require("./routes/doctor-routes/fcmToken.routes")
);
app.use(
  "/api/doctors/announcements",
  require("./routes/doctor-routes/announcement.routes")
);



// Admin Routes
app.use("/api/location", require("./routes/admin-routes/location.routes"));
app.use("/api/admin", require("./routes/admin-routes/providers.routes"));
app.use("/api/admin", require("./routes/admin-routes/users.routes"));
app.use(
  "/api/admin/dashboard",
  require("./routes/admin-routes/dashboard.routes")
);


app.use(
  "/api/admin/settings",
  require("./routes/admin-routes/settings.routes")
);
app.use("/api/admin/support", require("./routes/admin-routes/support.routes"));
app.use(
  "/api/admin/verifications",
  require("./routes/admin-routes/verification.routes")
);
app.use(
  "/api/admin/notifications",
  require("./routes/admin-routes/notification.routes")
);
app.use(
  "/api/admin/announcements",
  require("./routes/admin-routes/announcement.routes")
);
app.use(
  "/api/admin/banners",
  require("./routes/admin-routes/banner.routes")
);
app.use(
  "/api/patients/banners",
  require("./routes/patient-routes/banner.routes")
);

app.use("/api/admin/specialties", require("./routes/admin-routes/specialty.routes"));
app.use("/api/admin/directory-specializations", require("./routes/admin-routes/directorySpecialization.routes"));
app.use("/api/admin/services", require("./routes/admin-routes/service.routes"));
app.use("/api/admin/upload", require("./routes/admin-routes/upload.routes"));


app.use(
  "/api/specialties",
  require("./routes/patient-routes/specialty.routes")
);

app.use(
  "/api/services",
  require("./routes/patient-routes/service.routes")
);
app.use("/api/public/legal", require("./routes/public-routes/legal.routes"));
app.use("/api/public/settings", require("./routes/public-routes/settings.routes"));
app.use("/api/public/referral", require("./routes/public-routes/referral.routes"));
app.use("/api/public/doctors-directory", require("./routes/public-routes/doctorDirectory.routes"));

app.get("/", (req, res) => {
  res.json({
    message: "RefNex Backend API",
    status: "running",
    version: "1.0.0",
  });
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});

// All API routes are configured above

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message || "Something went wrong. Please try again later.";

  if (err.code === 11000) {
    status = 400;
    const dupField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    const fieldMessages = {
      email: "This email is already registered.",
      phone: "This phone number is already registered.",
      licenseNumber: "This license number is already registered.",
      referralCode: "This referral code is already in use.",
    };
    message = fieldMessages[dupField] || "A record with these details already exists.";
  } else if (err.name === "ValidationError") {
    status = 400;
    const firstErr = Object.values(err.errors || {})[0];
    message = firstErr?.message || "Please check your input and try again.";
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid request data.";
  } else if (status >= 500) {
    message = "Something went wrong. Please try again later.";
  }

  // Silently handle 401 errors (authentication failures are expected after logout)
  // Only log non-401 errors or if in development mode
  if (status !== 401 || process.env.NODE_ENV === "development") {
    if (status === 401) {
      // Log 401 errors only in development with less verbosity
      console.log(`[401] ${req.method} ${req.path} - Authentication required`);
    } else {
      // Log other errors normally
      console.error("Error:", err);
    }
  }

  res.status(status).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
});

const INITIAL_PORT = parseInt(process.env.PORT, 10) || 5000;
let currentPort = INITIAL_PORT;

const server = http.createServer(app);

// Initialize Socket.IO for real-time updates
initializeSocket(server);

server.on("listening", () => {
  const networkInterfaces = os.networkInterfaces();
  const addresses = [];

  // Get localhost address
  addresses.push(`http://localhost:${currentPort}`);
  addresses.push(`http://127.0.0.1:${currentPort}`);

  // Get network IP addresses
  Object.keys(networkInterfaces).forEach((interfaceName) => {
    networkInterfaces[interfaceName].forEach((iface) => {
      // Skip internal (loopback) and non-IPv4 addresses
      // Handle both string 'IPv4' and number 4 (Windows compatibility)
      const isIPv4 = iface.family === "IPv4" || iface.family === 4;
      if (isIPv4 && !iface.internal) {
        const address = `http://${iface.address}:${currentPort}`;
        // Avoid duplicates
        if (!addresses.includes(address)) {
          addresses.push(address);
        }
      }
    });
  });

  console.log(`\n🚀 Server is running on port ${currentPort}`);
  console.log(`\n📍 Available at:`);
  addresses.forEach((address) => {
    console.log(`   ${address}`);
  });
  console.log("");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    const nextPort = currentPort + 1;
    if (nextPort > 65535) {
      console.error(`\n❌ Error: No available ports found starting from ${INITIAL_PORT}.\n`);
      process.exit(1);
    }
    console.warn(`⚠️ Port ${currentPort} is already in use, trying port ${nextPort}...`);
    currentPort = nextPort;
    server.listen(currentPort);
  } else {
    console.error("\n❌ Server error:", error);
    process.exit(1);
  }
});

// Listen on all network interfaces (0.0.0.0) to allow network access
server.listen(currentPort);

module.exports = app;
