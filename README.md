# Personal To-Do App (GetFly Technologies assignment)
Private task manager: register, log in, and manage your own tasks with priorities, due dates, search, filters and a dashboard.

**Stack:** React, Vite, Tailwind, Axios, Express, MongoDB/Mongoose, JWT, bcrypt (bcryptjs).

**Structure:** `backend/` (server.js routes and middleware, models.js, test.js), `frontend/` (src/main.jsx).

## Setup
Needs Node 20.6+ and MongoDB (local or Atlas).

    cd backend && cp .env.example .env && npm install && npm start
    cd frontend && cp .env.example .env && npm install && npm run dev   # second terminal
    cd backend && npm test   # third terminal, server running; use a test database

## Environment variables
Backend: `PORT`, `MONGODB_URI` (your connection string), `JWT_SECRET` (long random value), `CLIENT_URL`.
Frontend: `VITE_API_URL`. Keep PORT at 5000 for the tests.

## API
- POST `/api/auth/register`, `/api/auth/login`; GET `/api/auth/me`
- GET, POST `/api/tasks`; GET, PUT, DELETE `/api/tasks/:id`; PATCH `/api/tasks/:id/status`
- GET, PUT `/api/users/profile`; PUT `/api/users/change-password`

Send `Authorization: Bearer <token>` on all routes except register and login.

## Privacy
The user ID comes only from the verified JWT. Every task query filters by that owner, and only listed fields are accepted, so ownership cannot be overridden. Missing or invalid token: 401. Another user's task: 404. No admin, sharing or assignment.

## Screenshots
Add after running: login, dashboard, task form, profile, mobile view.
