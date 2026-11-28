# Pulse Share — Full-Stack Blood Bank, Hospital & Donor Platform

Pulse Share connects **Donors**, **Hospitals**, and **Blood Banks** over a shared PostgreSQL + Drizzle ORM backend with Next.js Server Actions and REST API endpoints.

## Database & Backend Setup

1. **Install dependencies** (requires Node.js 20+ and `pnpm`):
   ```bash
   pnpm install
   ```

2. **Configure PostgreSQL**:
   Copy `.env.example` to `.env.local` and set your PostgreSQL connection string:
   ```bash
   cp .env.example .env.local
   ```
   Example `.env.local`:
   ```env
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pulse_share
   ```

3. **Create tables in PostgreSQL**:
   Either push the Drizzle schema:
   ```bash
   pnpm db:push
   ```
   Or apply the standalone SQL file directly:
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```

4. **Seed baseline data** (also runs automatically on first API/action request):
   ```bash
   pnpm db:seed
   ```

5. **Run the development server**:
   ```bash
   pnpm dev
   ```

## PostgreSQL Schema (`lib/db/schema.ts` & `db/schema.sql`)

| Table | Purpose |
| --- | --- |
| `hospital_blood_requests` | Blood requests created by hospitals (`blood_group`, `blood_component`, `required_units`, `required_at`, `priority`) |
| `hospital_delivery_tracking` | Shared delivery lifecycle status (`Pending` → `Approved` → `Allocated` → `Dispatched` → `Received` → `Completed` / `Cancelled`) |
| `hospital_alert_preferences` | Hospital matching alert toggles (`nearby_donors`, `nearby_blood_banks`) |
| `donor_request_responses` | Donor responses to open hospital blood requests |
| `donor_profiles` | Donor personal, contact, location, Aadhaar format check (`aadhaar_last4`), and availability status |
| `donor_notification_preferences` | Channel & reminder toggles (`email`, `whatsapp`, `in_app`, `emergency`, `appointment_reminder`, `donation_reminder`) |
| `donor_notifications` | Live donor notification feed (auto-populated on Urgent/Emergency hospital requests & appointments) |
| `donation_records` | Completed donations and scheduled appointments |
| `blood_banks` | Registered blood centers in the network |
| `blood_inventory_stock` | Per-bank stock by blood group & component (`units`, `reserved`, `quarantined`, `reserve_target`) |
| `inventory_transactions` | Audit log of stock receipts, removals, reservations, releases, and quarantine actions |
| `blood_unit_expiry_records` | Unit-level expiry tracking, reviewed alerts, and disposal audit records |
| `blood_bank_replenishment_actions` | Persisted low-stock reviews, replenishment drafts, and inter-bank transfer recommendations |
| `blood_bank_inquiries` | Inquiries sent from hospitals to verified blood banks |

## REST API Endpoints (`app/api/`)

- `GET /api/health` — Checks PostgreSQL connectivity (`SELECT 1`) and ensures baseline seed data exists
- `GET, POST /api/hospital/requests` — List hospital requests & delivery state; create a new blood request
- `PATCH /api/hospital/requests/:id/delivery` — Update delivery status for a request
- `GET, PUT /api/hospital/matching` — Fetch emergency requests & alert preferences; toggle alert preferences
- `GET, POST, DELETE /api/donor/requests` — List open hospital requests for donors; respond or withdraw response
- `GET, PUT, PATCH /api/donor/profile` — Fetch/save donor profile, update availability, or validate 12-digit Aadhaar format
- `GET, POST, DELETE /api/donor/donations` — Fetch donation history & eligibility; schedule or cancel appointments
- `GET, PUT, PATCH /api/donor/notifications` — Fetch notification history & preferences; update toggles or mark read
- `GET, POST, PATCH /api/blood-bank/inventory` — Fetch inventory & transactions (`?scope=network` for center breakdown); add or update stock
- `GET, POST, PATCH /api/blood-bank/expiry` — List unit expiry lots & disposals; add lot, record disposal, or mark alert reviewed
- `GET, POST /api/blood-bank/alerts` — Fetch low-stock & shortage analytics; toggle review/draft/transfer actions
- `GET, POST /api/directory` — Fetch verified blood banks & available donors; send blood bank inquiry
