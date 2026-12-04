import type { Request, Response, NextFunction } from "express";
import { eventService } from "./event.service.js";
import type { CreateEventInput, UpdateEventInput } from "./event.interface.js";

interface ValidationError {
    field: string;
    message: string;
}

const validateCreateEvent = (body: Record<string, unknown>): ValidationError[] => {
    const errors: ValidationError[] = [];

    const requiredStrings = [
        "title",
        "description",
        "category",
        "date",
        "location"
    ] as const;

    for (const field of requiredStrings) {
        const value = body[field];

        if (typeof value !== "string" || !value.trim()) {
            errors.push({
                field,
                message: "This field is required and must be a non-empty string"
            });
        }
    }

    if (
        typeof body.date === "string" &&
        body.date.trim() &&
        Number.isNaN(Date.parse(body.date))
    ) {
        errors.push({
            field: "date",
            message: "Must be a valid date"
        });
    }

    if (
        typeof body.total_seats !== "number" ||
        !Number.isInteger(body.total_seats) ||
        body.total_seats <= 0
    ) {
        errors.push({
            field: "total_seats",
            message: "Must be a positive integer"
        });
    }

    if (
        typeof body.price !== "number" ||
        !Number.isFinite(body.price) ||
        body.price < 0
    ) {
        errors.push({
            field: "price",
            message: "Must be a number greater than or equal to 0"
        });
    }

    return errors;
};

const sendValidationError = (
    res: Response,
    errors: ValidationError[]
): void => {
    res.status(400).json({
        success: false,
        message: "Validation Error",
        errors
    });
};

export const eventController = {

    // POST /api/v1/events
    createEvent: async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const body = req.body as Record<string, unknown>;

            const errors = validateCreateEvent(body);

            if (errors.length > 0) {
                sendValidationError(res, errors);
                return;
            }

            const eventData: CreateEventInput = {
                title: (body.title as string).trim(),
                description: (body.description as string).trim(),
                category: (body.category as string).trim(),
                date: body.date as string,
                location: (body.location as string).trim(),
                total_seats: body.total_seats as number,
                price: body.price as number
            };

            const organizerId = req.user!.id;

            const result = await eventService.createEvent(
                eventData,
                organizerId
            );

            res.status(201).json({
                success: true,
                message: "Event created successfully",
                data: result
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /api/v1/events
    getAllEvents: async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const searchQuery = req.query.search;

            if (
                searchQuery !== undefined &&
                typeof searchQuery !== "string"
            ) {
                sendValidationError(res, [{
                    field: "search",
                    message: "Search must be a string"
                }]);
                return;
            }

            const search = searchQuery?.trim();

            const result = await eventService.getAllEvents(search);

            res.status(200).json({
                success: true,
                message: "Events retrieved successfully",
                data: result
            });
        } catch (error) {
            next(error);
        }
    },

    // GET /api/v1/events/:id
    getSingleEvent: async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id = Number(req.params.id);

            if (
                !/^[1-9]\d*$/.test(req.params.id as string) ||
                !Number.isSafeInteger(id)
            ) {
                sendValidationError(res, [{
                    field: "id",
                    message: "Must be a valid positive integer"
                }]);
                return;
            }

            const result = await eventService.getSingleEvent(id);

            res.status(200).json({
                success: true,
                message: "Event retrieved successfully",
                data: result
            });
        } catch (error) {
            next(error);
        }
    },

    // PATCH /api/v1/events/:id
updateEvent: async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const id = Number(req.params.id);

        if (
            !/^[1-9]\d*$/.test(req.params.id as string) ||
            !Number.isSafeInteger(id)
        ) {
            sendValidationError(res, [{
                field: "id",
                message: "Must be a valid positive integer"
            }]);
            return;
        }

        const body = req.body as Record<string, unknown>;

        const allowedFields = [
            "title",
            "description",
            "category",
            "date",
            "location",
            "total_seats",
            "price"
        ];

        const errors: ValidationError[] = [];

        // Reject empty body
        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body) ||
            Object.keys(body).length === 0
        ) {
            sendValidationError(res, [{
                field: "body",
                message: "At least one field is required"
            }]);
            return;
        }

        // Reject unknown fields
        for (const field of Object.keys(body)) {
            if (!allowedFields.includes(field)) {
                errors.push({
                    field,
                    message: "This field cannot be updated"
                });
            }
        }

        // Validate text fields
        const stringFields = [
            "title",
            "description",
            "category",
            "location"
        ];

        for (const field of stringFields) {
            if (field in body) {
                const value = body[field];

                if (typeof value !== "string" || !value.trim()) {
                    errors.push({
                        field,
                        message: "Must be a non-empty string"
                    });
                }
            }
        }

        // Validate date
        if ("date" in body) {
            if (
                typeof body.date !== "string" ||
                !body.date.trim() ||
                Number.isNaN(Date.parse(body.date))
            ) {
                errors.push({
                    field: "date",
                    message: "Must be a valid date"
                });
            }
        }

        // Validate total seats
        if ("total_seats" in body) {
            if (
                typeof body.total_seats !== "number" ||
                !Number.isInteger(body.total_seats) ||
                body.total_seats <= 0
            ) {
                errors.push({
                    field: "total_seats",
                    message: "Must be a positive integer"
                });
            }
        }

        // Validate price
        if ("price" in body) {
            if (
                typeof body.price !== "number" ||
                !Number.isFinite(body.price) ||
                body.price < 0
            ) {
                errors.push({
                    field: "price",
                    message: "Must be a number greater than or equal to 0"
                });
            }
        }

        if (errors.length > 0) {
            sendValidationError(res, errors);
            return;
        }

        const payload: UpdateEventInput = {};

if ("title" in body) {
    payload.title = (body.title as string).trim();
}

if ("description" in body) {
    payload.description = (body.description as string).trim();
}

if ("category" in body) {
    payload.category = (body.category as string).trim();
}

if ("location" in body) {
    payload.location = (body.location as string).trim();
}

if ("date" in body) {
    payload.date = body.date as string;
}

if ("total_seats" in body) {
    payload.total_seats = body.total_seats as number;
}

if ("price" in body) {
    payload.price = body.price as number;
}

        const organizerId = req.user!.id;

        const result = await eventService.updateEvent(
            id,
            organizerId,
            payload
        );

        res.status(200).json({
            success: true,
            message: "Event updated successfully",
            data: result
        });

    } catch (error) {
        next(error);
    }
},

// DELETE /api/v1/events/:id
deleteEvent: async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const id = Number(req.params.id);

        if (
            !/^[1-9]\d*$/.test(req.params.id as string) ||
            !Number.isSafeInteger(id)
        ) {
            sendValidationError(res, [{
                field: "id",
                message: "Must be a valid positive integer"
            }]);
            return;
        }

        const organizerId = req.user!.id;

        await eventService.deleteEvent(id, organizerId);

        res.status(200).json({
            success: true,
            message: "Event deleted successfully",
            data: null
        });

    } catch (error) {
        next(error);
    }
}
};