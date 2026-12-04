import { Router } from "express";
import { eventController } from "./event.controller.js";
import {
    authenticate,
    authorizeRoles
} from "../../middleware/auth.middleware.js";

const router = Router();

// Create event: Organizer only
router.post(
    "/",
    authenticate,
    authorizeRoles("organizer"),
    eventController.createEvent
);

// Get all events: Public
router.get(
    "/",
    eventController.getAllEvents
);

// Get single event: Public
router.get(
    "/:id",
    eventController.getSingleEvent
);

export default router;