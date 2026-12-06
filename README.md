# EventHive – Event & Ticket Booking Platform

A RESTful backend API for managing community events, ticket reservations, and booking operations with role-based access control.

EventHive allows users to register as attendees or organizers. Attendees can browse events, reserve tickets, view their booking history, and cancel bookings. Organizers can create, update, and manage their own events.

## Technology Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Backend Framework:** Express.js 5
- **Database:** PostgreSQL
- **Database Driver:** node-postgres (`pg`)
- **Authentication:** JSON Web Token (JWT)
- **Password Security:** bcrypt
- **Environment Configuration:** dotenv
- **Middleware:** CORS

## Features

### Authentication
- User registration and login
- Secure password hashing with bcrypt
- JWT-based authentication
- Role-based authorization
- Support for `attendee` and `organizer` roles

### Event Management
- Create events (organizer only)
- Retrieve all available events
- Search events by title or description
- Retrieve event details with organizer information
- Update event information
- Delete events subject to booking restrictions
- Automatic seat availability management

### Booking Management
- Book tickets for upcoming events
- Automatic ticket price calculation
- Seat availability validation
- Prevent organizers from booking their own events
- View personal booking history
- Cancel bookings and restore available seats

### Database and Security
- PostgreSQL relational database
- Parameterized SQL queries
- Database constraints and foreign keys
- Transaction-based booking operations
- Centralized error handling
- Protected API routes

## Project Structure

```text
eventhive-backend/
├── src/
│   ├── config/
│   │   └── db.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   └── error.middleware.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.interface.ts
│   │   │   ├── auth.route.ts
│   │   │   ├── auth.controller.ts
│   │   │   └── auth.service.ts
│   │   ├── event/
│   │   │   ├── event.interface.ts
│   │   │   ├── event.route.ts
│   │   │   ├── event.controller.ts
│   │   │   └── event.service.ts
│   │   └── booking/
│   │       ├── booking.interface.ts
│   │       ├── booking.route.ts
│   │       ├── booking.controller.ts
│   │       └── booking.service.ts
│   ├── app.ts
│   └── server.ts
├── .env
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## Installation and Setup

### Prerequisites

Make sure the following are installed:

- Node.js 22.x or 24.x
- npm
- PostgreSQL database (NeonDB is used for hosting)

### 1. Clone the Repository

```bash
git clone https://github.com/swarupkst/eventhive-backend
```

```bash
cd eventhive-backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory.

```env
PORT=5000
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=7d
```

Update the values with your own database credentials and JWT secret.

### 4. Run the Development Server

```bash
npm run dev
```

The development server will start at:

```text
http://localhost:5000
```

### 5. Build the Project

```bash
npm run build
```

### 6. Start the Production Server

```bash
npm start
```

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Port number for the Express server |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret key used for JWT signing and verification |
| `JWT_EXPIRES_IN` | JWT expiration duration (e.g. `7d`) |

**Important:** Never commit your `.env` file or expose database credentials and JWT secrets in a public repository.

## API Documentation

### Base URL

**Local:**
```text
http://localhost:5000/api/v1
```

**Production:**
```text
[https://eventhive-api-theta-three.vercel.app]
```

### Authentication

Protected endpoints require a JWT token in the `Authorization` header.

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

The API also supports sending the token without the `Bearer` prefix.

### 1. Authentication Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/signup` | Public | Register a new user |
| POST | `/auth/login` | Public | Authenticate a user and receive a JWT |

#### Register User

`POST /auth/signup`

Request body:

```json
{
  "name": "Sarah Connor",
  "email": "sarah@example.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

The `role` field is optional. If omitted, the account is registered as an `attendee`.

Success response: `201 Created`

#### Login User

`POST /auth/login`

Request body:

```json
{
  "email": "sarah@example.com",
  "password": "securePassword123"
}
```

Success response: `200 OK`

Returns a JWT token and the authenticated user's information.

### 2. Event Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/events` | Organizer | Create a new event |
| GET | `/events` | Public | Retrieve all events |
| GET | `/events/:id` | Public | Retrieve a single event |
| PATCH | `/events/:id` | Event Owner | Update an event |
| DELETE | `/events/:id` | Event Owner | Delete an event |

#### Create Event

`POST /events`

Request body:

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "A technical workshop on TypeScript.",
  "category": "tech",
  "date": "2026-12-20T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500
}
```

The organizer ID is obtained from the authenticated JWT token. Available seats are initialized automatically.

Success response: `201 Created`

#### Get All Events

`GET /events`

Optional search query:

```http
GET /events?search=TypeScript
```

Search supports case-insensitive partial matching against event titles and descriptions.

Success response: `200 OK`

#### Get Single Event

`GET /events/:id`

Example:

```http
GET /events/1
```

Returns event details, including organizer information.

Success response: `200 OK`

#### Update Event

`PATCH /events/:id`

Request body example:

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

Only the provided fields are updated. When total seats change, available seats are recalculated based on confirmed tickets already sold.

Success response: `200 OK`

#### Delete Event

`DELETE /events/:id`

Only the event owner can delete an event. Deletion is restricted if the event has confirmed bookings.

Success response: `200 OK`

### 3. Booking Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/bookings` | Authenticated | Book event tickets |
| GET | `/bookings` | Authenticated | View personal booking history |
| PATCH | `/bookings/:id/cancel` | Booking Owner | Cancel a booking |

#### Book Event Tickets

`POST /bookings`

Request body:

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

The system checks event availability, validates the booking request, calculates the total price, and updates available seats.

Organizers cannot book tickets for their own events.

Success response: `201 Created`

#### Get Booking History

`GET /bookings`

Returns only the authenticated user's bookings, ordered from newest to oldest. Each booking includes basic event information.

Success response: `200 OK`

#### Cancel Booking

`PATCH /bookings/:id/cancel`

Example:

```http
PATCH /bookings/1/cancel
```

Users can cancel only their own bookings before the event starts. Cancelled tickets are returned to the event's available seat count.

Success response: `200 OK`

## HTTP Status Codes

| Status | Description |
|---|---|
| `200` | Request completed successfully |
| `201` | Resource created successfully |
| `400` | Invalid input or business rule violation |
| `401` | Missing or invalid authentication token |
| `403` | Insufficient permissions or resource ownership |
| `404` | Requested resource not found |
| `409` | Duplicate email or conflicting resource state |
| `500` | Internal server error |

## Deployment

**Backend Hosting:** [Add Render / Railway / Vercel deployment URL]

**Database Hosting:** NeonDB (PostgreSQL)

**Live API URL:** [Add your deployed API URL]

## Technical Interview Video

The assignment requires answers to any two technical interview questions.

**Video Link:** [Add your Google Drive or YouTube Unlisted video link]

Topics include:

1. JWT Authentication Flow
2. Role-Based Authorization (RBAC)
3. SQL Injection and Parameterized Queries
4. PostgreSQL Database Connection Pooling
5. Centralized Error Handling

## Author

**Swarup Biswas**

CSE Graduate | Software Developer

- **GitHub:** https://github.com/swarupkst
- **Portfolio:** https://swarupkst.com
- **LinkedIn:** https://www.linkedin.com/in/swarupkst/

---

*EventHive – Event & Ticket Booking Platform | Assignment 2*
