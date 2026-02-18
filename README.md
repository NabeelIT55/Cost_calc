# In-House Cost Calculator

A React + Vite + PostgreSQL application for managing costs, editing them over time, keeping timestamped history, and assembling cost groups/packages that automatically use the latest cost values.

## Stack
- Frontend: React + Vite
- Backend: Express + pg
- Database: PostgreSQL

## Setup
1. Install dependencies:
   ```bash
   npm install
   npm install --prefix server
   npm install --prefix client
   ```
2. Create DB and run schema:
   ```bash
   createdb cost_calc
   psql postgresql://postgres:postgres@localhost:5432/cost_calc -f server/schema.sql
   ```
3. Configure server environment:
   ```bash
   cp server/.env.example server/.env
   ```
4. Start both apps:
   ```bash
   npm run dev
   ```

Frontend: http://localhost:5173
Backend: http://localhost:4000

## Features
- Create and edit costs.
- Track all cost changes in `cost_history` with timestamp + change type.
- Create/edit cost groups (packages).
- Add/edit/remove group items.
- Group totals always compute using the latest cost values.
