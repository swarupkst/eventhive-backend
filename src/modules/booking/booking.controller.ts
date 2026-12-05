
import type { Request, Response, NextFunction } from "express";
import { bookingService } from "./booking.service.js";

const sendValidationError = (
    res: Response,
    field: string,
    message: string
) => {
    return res.status(400).json({
        success: false,
        message: "Validation Error",
        errors: [{ field, message }]
    });
};

const isValidId = (value: unknown): value is string => {
    return (
        typeof value === "string" &&
        /^[1-9]\d*$/.test(value) &&
        Number.isSafeInteger(Number(value))
    );
};

export const bookingController = {

    // 1. Book event tickets
    async createBooking(
        req: Request,
        res: Response,
        next: NextFunction
    ) {
        try {
            const body = req.body as Record<string, unknown>;

            if (!body || typeof body !== "object" || Array.isArray(body)) {
                return sendValidationError(
                    res,
                    "body",
                    "Request body must be a valid object"
                );
            }

            const eventId = body.event_id;
            const ticketsBooked = body.tickets_booked;

            if (
                typeof eventId !== "number" ||
                !Number.isSafeInteger(eventId) ||
                eventId <= 0
            ) {
                return sendValidationError(
                    res,
                    "event_id",
                    "Must be a positive integer"
                );
            }

            if (
                typeof ticketsBooked !== "number" ||
                !Number.isSafeInteger(ticketsBooked) ||
                ticketsBooked <= 0
            ) {
                return sendValidationError(
                    res,
                    "tickets_booked",
                    "Must be a positive integer"
                );
            }

            const booking = await bookingService.createBooking(
                {
                    event_id: eventId,
                    tickets_booked: ticketsBooked
                },
                req.user!.id
            );

            return res.status(201).json({
                success: true,
                message: "Tickets booked successfully",
                data: booking
            });

        } catch (error) {
            next(error);
        }
    },

    // 2. Get user's booking history
    async getUserBookings(
        req: Request,
        res: Response,
        next: NextFunction
    ) {
        try {
            const bookings = await bookingService.getUserBookings(
                req.user!.id
            );

            return res.status(200).json({
                success: true,
                message: "Bookings retrieved successfully",
                data: bookings
            });

        } catch (error) {
            next(error);
        }
    },

    // 3. Cancel a booking
    async cancelBooking(
        req: Request,
        res: Response,
        next: NextFunction
    ) {
        try {
            const { id } = req.params;

            if (!isValidId(id)) {
                return sendValidationError(
                    res,
                    "id",
                    "Must be a valid positive integer"
                );
            }

            const booking = await bookingService.cancelBooking(
                Number(id),
                req.user!.id
            );

            return res.status(200).json({
                success: true,
                message: "Booking cancelled successfully",
                data: booking
            });

        } catch (error) {
            next(error);
        }
    }
};
