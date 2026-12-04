
import type {
    Request,
    Response,
    NextFunction
} from "express";

interface AppError extends Error {
    statusCode?: number;
}

export const errorMiddleware = (
    error: AppError,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const statusCode = error.statusCode || 500;

    const message =
        statusCode === 500
            ? "Internal Server Error"
            : error.message;

    if (statusCode === 500) {
        console.error(error);
    }

    return res.status(statusCode).json({
        success: false,
        message
    });
};
