import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload, UserRole } from "../modules/auth/auth.interface.js";

interface AuthenticatedJwtPayload extends jwt.JwtPayload {
    id: number | string;
    role: UserRole;
}

interface AppError extends Error {
    statusCode: number;
}

const createAuthError = (message: string, statusCode: number): AppError => {
    const error = new Error(message) as AppError;
    error.statusCode = statusCode;
    return error;
};

// JWT Authentication
export const authenticate = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            throw createAuthError("Authentication token is required", 401);
        }

        let token = authHeader.trim();

        // Supports both: Bearer <token> and raw token
        if (/^Bearer\s/i.test(token)) {
            token = token.replace(/^Bearer\s+/i, "").trim();
        }

        if (!token) {
            throw createAuthError("Invalid authentication token", 401);
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const decoded = jwt.verify(token, secret);

        if (typeof decoded === "string" || !decoded) {
            throw createAuthError("Invalid authentication token", 401);
        }

        const payload = decoded as AuthenticatedJwtPayload;

        const userId = Number(payload.id);

        if (
            !Number.isSafeInteger(userId) ||
            userId <= 0 ||
            !["attendee", "organizer"].includes(payload.role)
        ) {
            throw createAuthError("Invalid authentication token", 401);
        }

        req.user = {
            id: userId,
            role: payload.role
        };

        next();
    } catch (error) {
        if (
            error instanceof Error &&
            "statusCode" in error &&
            error.statusCode === 401
        ) {
            next(error);
            return;
        }

        // Do not expose JWT library's internal error details
        if (error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError) {
            next(createAuthError("Invalid or expired authentication token", 401));
            return;
        }

        next(error);
    }
};

// Role-Based Authorization
export const authorizeRoles = (...allowedRoles: UserRole[]) => {
    return (
        req: Request,
        res: Response,
        next: NextFunction
    ): void => {
        if (!req.user) {
            next(createAuthError("Authentication required", 401));
            return;
        }

        if (!allowedRoles.includes(req.user.role)) {
            next(createAuthError("You do not have permission to perform this action", 403));
            return;
        }

        next();
    };
};