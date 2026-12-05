
import { Router } from "express";
import { bookingController } from "./booking.controller.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

router.post(
    "/",
    authenticate,
    bookingController.createBooking
);

export default router;
