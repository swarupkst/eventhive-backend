
import { pool } from "../../config/db.js";
import type {
    CreateBookingInput,
    Booking,
    BookingWithEvent
} from "./booking.interface.js";

const createError = (message: string, statusCode: number) => {
    const error = new Error(message) as Error & { statusCode: number };
    error.statusCode = statusCode;
    return error;
};

export const bookingService = {

    // 1. Book event tickets
    async createBooking(
        payload: CreateBookingInput,
        attendeeId: number
    ): Promise<Booking> {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the event row to prevent simultaneous overbooking.
            const eventResult = await client.query(
                `SELECT id, organizer_id, date, price, available_seats
                 FROM events
                 WHERE id = $1
                 FOR UPDATE`,
                [payload.event_id]
            );

            if (eventResult.rows.length === 0) {
                throw createError("Event not found", 404);
            }

            const event = eventResult.rows[0];

            // An organizer cannot book their own event.
            if (Number(event.organizer_id) === attendeeId) {
                throw createError(
                    "Organizers cannot book their own events",
                    403
                );
            }

            // Check whether the event has already started.
            if (new Date(event.date).getTime() <= Date.now()) {
                throw createError(
                    "Cannot book tickets for an event that has already started",
                    400
                );
            }

            // Check available seats.
            if (Number(event.available_seats) < payload.tickets_booked) {
                throw createError(
                    "Insufficient available seats for this event",
                    400
                );
            }

            // Calculate the total booking price.
            const totalPrice =
                Number(event.price) * payload.tickets_booked;

            // Reduce available seats.
            await client.query(
                `UPDATE events
                 SET available_seats = available_seats - $1
                 WHERE id = $2`,
                [payload.tickets_booked, payload.event_id]
            );

            // Insert the booking.
            const bookingResult = await client.query(
                `INSERT INTO bookings
                    (event_id, attendee_id, tickets_booked, total_price, status)
                 VALUES ($1, $2, $3, $4, 'confirmed')
                 RETURNING *`,
                [
                    payload.event_id,
                    attendeeId,
                    payload.tickets_booked,
                    totalPrice
                ]
            );

            await client.query("COMMIT");

            const booking = bookingResult.rows[0];

            return {
                ...booking,
                id: Number(booking.id),
                event_id: Number(booking.event_id),
                attendee_id: Number(booking.attendee_id)
            };

        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    },

    // 2. Get the logged-in user's booking history
    async getUserBookings(
        attendeeId: number
    ): Promise<BookingWithEvent[]> {
        const result = await pool.query(
            `SELECT
                b.id,
                json_build_object(
                    'id', e.id,
                    'title', e.title,
                    'date', e.date,
                    'location', e.location
                ) AS event,
                b.tickets_booked,
                b.total_price,
                b.status,
                b.created_at
             FROM bookings b
             INNER JOIN events e ON e.id = b.event_id
             WHERE b.attendee_id = $1
             ORDER BY b.created_at DESC`,
            [attendeeId]
        );

        return result.rows.map((booking) => ({
            ...booking,
            id: Number(booking.id),
            event: {
                ...booking.event,
                id: Number(booking.event.id)
            },
            tickets_booked: Number(booking.tickets_booked)
        }));
    },

    // 3. Cancel a booking
    async cancelBooking(
        bookingId: number,
        attendeeId: number
    ): Promise<Booking> {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the booking row first.
            const bookingResult = await client.query(
                `SELECT *
                 FROM bookings
                 WHERE id = $1
                 FOR UPDATE`,
                [bookingId]
            );

            if (bookingResult.rows.length === 0) {
                throw createError("Booking not found", 404);
            }

            const booking = bookingResult.rows[0];

            // Check ownership.
            if (Number(booking.attendee_id) !== attendeeId) {
                throw createError(
                    "You are not allowed to cancel this booking",
                    403
                );
            }

            // Prevent cancelling an already cancelled booking.
            if (booking.status === "cancelled") {
                throw createError(
                    "This booking has already been cancelled",
                    409
                );
            }

            // Lock the related event row.
            const eventResult = await client.query(
                `SELECT id, date
                 FROM events
                 WHERE id = $1
                 FOR UPDATE`,
                [booking.event_id]
            );

            if (eventResult.rows.length === 0) {
                throw createError("Event not found", 404);
            }

            const event = eventResult.rows[0];

            // A booking cannot be cancelled after the event starts.
            if (new Date(event.date).getTime() <= Date.now()) {
                throw createError(
                    "Cannot cancel a booking after the event has started",
                    400
                );
            }

            // Change booking status.
            const updatedResult = await client.query(
                `UPDATE bookings
                 SET status = 'cancelled'
                 WHERE id = $1
                 RETURNING *`,
                [bookingId]
            );

            // Return the booked seats to the event.
            await client.query(
                `UPDATE events
                 SET available_seats = available_seats + $1
                 WHERE id = $2`,
                [booking.tickets_booked, booking.event_id]
            );

            await client.query("COMMIT");

            const updatedBooking = updatedResult.rows[0];

            return {
                ...updatedBooking,
                id: Number(updatedBooking.id),
                event_id: Number(updatedBooking.event_id),
                attendee_id: Number(updatedBooking.attendee_id)
            };

        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }
};
