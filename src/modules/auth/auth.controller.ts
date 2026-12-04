
import type { Request, Response, NextFunction } from "express";
import { authService } from "./auth.service.js";
import type { SignupInput, LoginInput } from "./auth.interface.js";

const signup = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { name, email, password, role } = req.body ?? {};

        const errors = [];

        if (typeof name !== "string" || !name.trim()) {
            errors.push({
                field: "name",
                message: "Name is required"
            });
        }

        if (
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            errors.push({
                field: "email",
                message: "Valid email is required"
            });
        }

        if (typeof password !== "string" || !password) {
            errors.push({
                field: "password",
                message: "Password is required"
            });
        }

        if (
            role !== undefined &&
            role !== "attendee" &&
            role !== "organizer"
        ) {
            errors.push({
                field: "role",
                message: "Role must be attendee or organizer"
            });
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Validation Error",
                errors
            });
        }

        const user = await authService.signup({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            role
        } as SignupInput);

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: user
        });

    } catch (error) {
        next(error);
    }
};

const login = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email, password } = req.body ?? {};

        const errors = [];

        if (
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            errors.push({
                field: "email",
                message: "Valid email is required"
            });
        }

        if (typeof password !== "string" || !password) {
            errors.push({
                field: "password",
                message: "Password is required"
            });
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Validation Error",
                errors
            });
        }

        const result = await authService.login({
            email: email.trim().toLowerCase(),
            password
        } as LoginInput);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

export const authController = {
    signup,
    login
};
