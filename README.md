# Hospital Blood Bank Monitoring

Sprint 1 provides a MERN modular-monolith foundation with authentication and role-aware administration.

## Requirements

- Node.js 20.12 or later
- MongoDB 7 or later, local or hosted
- npm 10 or later

## Setup

1. Copy the repository-root `.env.example` to `server/.env`. Set `MONGODB_URI` and replace `JWT_SECRET` with a random secret of at least 32 characters. The server loads this file for development, start, and seed commands and rejects missing or placeholder values at startup.
2. Run `npm install`.
3. Start MongoDB.
4. Run `npm run dev --workspace server`.
5. Run `npm run dev --workspace client`.
6. Open `http://localhost:5173`.

Use synthetic accounts only. Create a user through MongoDB seed tooling or an approved bootstrap process; do not commit passwords or secrets.
For local demo setup only, copy the repository-root `.env.example` to `server/.env`, start MongoDB, and run `npm run seed --workspace server`. This creates non-clinical demo accounts.

## Scripts

- `npm install` - install all workspace dependencies
- `npm test --workspace server` - run server tests
- `npm test --workspace client` - run client tests
- `npm run dev --workspace server` - start the API
- `npm run dev --workspace client` - start the React application
