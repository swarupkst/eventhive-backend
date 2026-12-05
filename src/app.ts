import express from "express";
import cors from "cors";

import authRoutes from "./modules/auth/auth.route.js";
import eventRoutes from "./modules/event/event.route.js";
import bookingRoutes from "./modules/booking/booking.route.js";


import { errorMiddleware } from "./middleware/error.middleware.js";
const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "EventHive backend is running",
    data: null
  });
});

// Authentication routes
app.use("/api/v1/auth", authRoutes);

// Event routes
app.use("/api/v1/events", eventRoutes);

app.use("/api/v1/bookings", bookingRoutes);

// Centralized error handling
app.use(errorMiddleware);

export default app;