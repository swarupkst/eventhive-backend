
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";

import { pool } from "../../config/db.js";

import type {
    SignupInput,
    LoginInput,
    User,
    JwtPayload
} from "./auth.interface.js";

// JWT Configuration
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
}

const JWT_EXPIRES_IN =
    (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"];

// User Registration
const signup = async (payload: SignupInput) => {

    const {
        name,
        email,
        password,
        role = "attendee"
    } = payload;

    // Check existing user
    const existingUser = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
    );

    if (existingUser.rows.length > 0) {
        const error = new Error("Email already registered") as
            Error & { statusCode: number };

        error.statusCode = 409;
        throw error;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    try {
        const result = await pool.query<User>(
            `INSERT INTO users
            (name, email, password, role)
            VALUES ($1, $2, $3, $4)
            RETURNING
                id, name, email, role, created_at, updated_at`,
            [name, email, hashedPassword, role]
        );

        return result.rows[0];

    } catch (error: unknown) {

        // Handle duplicate email race condition
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            const duplicateError = new Error(
                "Email already registered"
            ) as Error & { statusCode: number };

            duplicateError.statusCode = 409;
            throw duplicateError;
        }

        throw error;
    }
};

// User Login
const login = async (payload: LoginInput) => {

    const { email, password } = payload;

    // Find user
    const result = await pool.query(
        `SELECT id, name, email, password, role
         FROM users
         WHERE email = $1`,
        [email]
    );

    const user = result.rows[0];

    // Same error message for invalid email/password
    if (!user) {
        const error = new Error("Invalid email or password") as
            Error & { statusCode: number };

        error.statusCode = 401;
        throw error;
    }

    // Compare password
    const isPasswordMatched = await bcrypt.compare(
        password,
        user.password
    );

    if (!isPasswordMatched) {
        const error = new Error("Invalid email or password") as
            Error & { statusCode: number };

        error.statusCode = 401;
        throw error;
    }

    // Generate JWT
    const jwtPayload: JwtPayload = {
        id: user.id,
        role: user.role
    };

    const token = jwt.sign(
        jwtPayload,
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );

    // Remove password from response
    const userInfo = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };

    return {
        token,
        user: userInfo
    };
};

export const authService = {
    signup,
    login
};
