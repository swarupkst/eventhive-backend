import { pool } from "../../config/db.js";
import type {
    CreateEventInput,
    Event,
    EventWithOrganizer,
    UpdateEventInput
} from "./event.interface.js";

interface AppError extends Error {
    statusCode: number;
}

const createError = (message: string, statusCode: number): AppError => {
    const error = new Error(message) as AppError;
    error.statusCode = statusCode;
    return error;
};

export const eventService = {

    // 1. Create Event
    async createEvent(
        payload: CreateEventInput,
        organizerId: number
    ): Promise<Event> {

        const {
            title,
            description,
            category,
            date,
            location,
            total_seats,
            price
        } = payload;

        const result = await pool.query<Event>(
            `INSERT INTO events
            (
                title,
                description,
                category,
                date,
                location,
                total_seats,
                available_seats,
                price,
                organizer_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
            RETURNING *`,
            [
                title,
                description,
                category,
                date,
                location,
                total_seats,
                price,
                organizerId
            ]
        );

        const event = result.rows[0];

        return {
            ...event,
            id: Number(event.id),
            organizer_id: Number(event.organizer_id)
        };
    },

    // 2. Get All Events
    async getAllEvents(search?: string): Promise<Event[]> {

        let query = `
            SELECT *
            FROM events
        `;

        const values: string[] = [];

        if (search) {
            query += `
                WHERE title ILIKE $1
                OR description ILIKE $1
            `;

            values.push(`%${search}%`);
        }

        query += ` ORDER BY created_at DESC`;

        const result = await pool.query<Event>(query, values);

        return result.rows.map((event) => ({
            ...event,
            id: Number(event.id),
            organizer_id: Number(event.organizer_id)
        }));
    },

    // 3. Get Single Event
    async getSingleEvent(id: number): Promise<EventWithOrganizer> {

        const result = await pool.query<EventWithOrganizer>(
            `SELECT
                e.*,
                json_build_object(
                    'id', u.id,
                    'name', u.name,
                    'email', u.email
                ) AS organizer
            FROM events e
            INNER JOIN users u
                ON e.organizer_id = u.id
            WHERE e.id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            throw createError("Event not found", 404);
        }

        const event = result.rows[0];

        return {
            ...event,
            id: Number(event.id),
            organizer_id: Number(event.organizer_id),
            organizer: {
                ...event.organizer,
                id: Number(event.organizer.id)
            }
        };
    },

// 4. Update Event
async updateEvent(
    id: number,
    organizerId: number,
    payload: UpdateEventInput
): Promise<Event> {

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Step 1: Find and lock the event
        const eventResult = await client.query<Event>(
            `SELECT * FROM events
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (eventResult.rows.length === 0) {
            throw createError("Event not found", 404);
        }

        const existingEvent = eventResult.rows[0];

        // Step 2: Check ownership
        if (Number(existingEvent.organizer_id) !== organizerId) {
            throw createError(
                "You do not have permission to update this event",
                403
            );
        }

        // Step 3: Build a safe dynamic UPDATE query
        const allowedColumns: Record<string, string> = {
            title: "title",
            description: "description",
            category: "category",
            date: "date",
            location: "location",
            total_seats: "total_seats",
            price: "price"
        };

        const values: unknown[] = [];
        const setClauses: string[] = [];

        for (const [key, value] of Object.entries(payload)) {
            const column = allowedColumns[key];

            if (column) {
                values.push(value);
                setClauses.push(`${column} = $${values.length}`);
            }
        }

        // Step 4: Adjust available seats when total_seats changes
        if (payload.total_seats !== undefined) {

            const soldResult = await client.query<{ sold: string }>(
                `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
                 FROM bookings
                 WHERE event_id = $1
                 AND status = 'confirmed'`,
                [id]
            );

            const soldTickets = Number(soldResult.rows[0].sold);

            const newAvailableSeats = payload.total_seats - soldTickets;

            if (newAvailableSeats < 0) {
                throw createError(
                    "Total seats cannot be less than tickets already sold",
                    400
                );
            }

            values.push(newAvailableSeats);

            setClauses.push(
                `available_seats = $${values.length}`
            );
        }

        // Step 5: Execute UPDATE
        values.push(id);

        const updateQuery = `
            UPDATE events
            SET ${setClauses.join(", ")}
            WHERE id = $${values.length}
            RETURNING *
        `;

        const updatedResult = await client.query<Event>(
            updateQuery,
            values
        );

        await client.query("COMMIT");

        const updatedEvent = updatedResult.rows[0];

        return {
            ...updatedEvent,
            id: Number(updatedEvent.id),
            organizer_id: Number(updatedEvent.organizer_id)
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
},

// 5. Delete Event
async deleteEvent(
    id: number,
    organizerId: number
): Promise<void> {

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Step 1: Find and lock the event
        const eventResult = await client.query<Event>(
            `SELECT * FROM events
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (eventResult.rows.length === 0) {
            throw createError("Event not found", 404);
        }

        const event = eventResult.rows[0];

        // Step 2: Check ownership
        if (Number(event.organizer_id) !== organizerId) {
            throw createError(
                "You do not have permission to delete this event",
                403
            );
        }

        // Step 3: Check confirmed bookings
        const bookingResult = await client.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1
                FROM bookings
                WHERE event_id = $1
                AND status = 'confirmed'
            ) AS exists`,
            [id]
        );

        if (bookingResult.rows[0].exists) {
            throw createError(
                "Cannot delete an event with confirmed bookings",
                400
            );
        }

        // Step 4: Delete event
        // Cancelled bookings are removed through ON DELETE CASCADE
        await client.query(
            `DELETE FROM events WHERE id = $1`,
            [id]
        );

        await client.query("COMMIT");

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}    

    
};