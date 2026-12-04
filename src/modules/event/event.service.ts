import { pool } from "../../config/db.js";
import type {
    CreateEventInput,
    Event,
    EventWithOrganizer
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
    }
};