# Smart Estate — TypeScript + React + Node.js + Neon

## Stack
- **Frontend:** React 18 + TypeScript + Vite + React Router
- **Backend:** Node.js + TypeScript + Express
- **Database:** Neon (PostgreSQL serverless) via Prisma ORM
- **Auth:** JWT (jsonwebtoken + bcryptjs)

## Project structure
```
smart-estate/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma     ← all 7 tables
│   │   └── seed.ts           ← demo accounts
│   ├── src/
│   │   ├── controllers/      ← auth, houses, tenants, payments, maintenance, visitors
│   │   ├── middleware/       ← JWT auth + role guard
│   │   ├── routes/index.ts   ← all API routes
│   │   ├── lib/prisma.ts     ← DB client singleton
│   │   └── index.ts          ← Express entry point
│   └── .env.example
└── frontend/
    └── src/
        ├── pages/            ← Login, Dashboard, Houses, Tenants, Rent, Maintenance, Visitors
        ├── components/
        │   ├── ui/           ← Button, Input, StatCard, Badge, Spinner, EmptyState
        │   └── layout/       ← Sidebar, AppShell
        ├── lib/              ← api.ts (Axios), auth.tsx (React context)
        └── types/            ← shared TypeScript interfaces
```

## Quick start

### 1. Get your Neon database URL
1. Go to https://console.neon.tech
2. Create a new project → name it "smart-estate"
3. Copy the **Connection String** (starts with `postgresql://...`)

### 2. Set up backend
```bash
cd backend
cp .env.example .env
# Paste your Neon connection string into DATABASE_URL in .env
npm install
npm run db:generate   # generates Prisma client
npm run db:migrate    # creates all tables in Neon
npm run db:seed       # creates demo users
npm run dev           # starts API on http://localhost:3000
```

### 3. Set up frontend
```bash
cd ../frontend
npm install
npm run dev           # starts React app on http://localhost:5173
```

### 4. Open the app
Go to **http://localhost:5173**

## Demo accounts (created by seed)
| Role        | Email                        | Password    |
|-------------|------------------------------|-------------|
| Super Admin | admin@smartestate.co.ke      | admin123    |
| Manager     | manager@smartestate.co.ke    | manager123  |
| Tenant      | brian@example.com            | tenant123   |
| Guard       | guard@smartestate.co.ke      | guard123    |

## API endpoints
| Method | Path                          | Roles               |
|--------|-------------------------------|---------------------|
| POST   | /api/auth/login               | Public              |
| GET    | /api/auth/me                  | All                 |
| GET    | /api/houses                   | Admin, Manager      |
| POST   | /api/houses                   | Admin, Manager      |
| GET    | /api/tenants                  | Admin, Manager      |
| POST   | /api/tenants                  | Admin, Manager      |
| GET    | /api/payments                 | Admin, Manager      |
| POST   | /api/payments                 | Admin, Manager      |
| GET    | /api/payments/status/:id      | Admin, Manager, own Tenant |
| GET    | /api/payments/my-status       | Tenant              |
| POST   | /api/mpesa/stk-push           | Tenant, Manager, Admin |
| GET    | /api/mpesa/transactions       | Admin, Manager      |
| GET    | /api/mpesa/transactions/:id   | Owner / estate      |
| POST   | /api/mpesa/transactions/:id/allocate | Admin        |
| POST   | /api/mpesa/register-c2b       | Admin               |
| GET/POST/DELETE | /api/staff           | Admin, Manager      |
| GET    | /api/maintenance              | Admin, Manager      |
| GET    | /api/maintenance/my           | Tenant              |
| POST   | /api/maintenance              | Tenant              |
| PATCH  | /api/maintenance/:id/status   | Admin, Manager      |
| GET    | /api/visitors/today           | Guard, Manager      |
| GET    | /api/visitors/my              | Tenant              |
| POST   | /api/visitors                 | Tenant              |
| PATCH  | /api/visitors/:id/check-in    | Guard               |
| PATCH  | /api/visitors/:id/check-out   | Guard               |

## M-Pesa rent payments (Daraja)
Tenants pay from the **Rent** page (STK Push — the PIN prompt pops up on their phone), or through the
paybill using their **house number as the account number**. Both are recorded automatically and the
tenant gets an SMS receipt. Managers can also send a prompt to a tenant ("Request via M-Pesa").

**Setup (sandbox)**
1. Create an app at https://developer.safaricom.co.ke and copy the Consumer Key/Secret into `backend/.env`
   (see the `MPESA_*` keys in `.env.example`). The sandbox shortcode `174379` and passkey are already filled in.
2. Set `MPESA_CALLBACK_SECRET` to any long random string.
3. Local dev works **without** a public URL: the app confirms STK payments by querying Daraja.
   For callbacks and paybill (C2B), expose the API with `ngrok http 3000`, put the https URL in
   `MPESA_CALLBACK_BASE_URL`, restart, then (as Super Admin) call `POST /api/mpesa/register-c2b` once.

Paybill payments whose account number doesn't match a house land under **Unmatched paybill payments**
on the Super Admin's Rent page, to be assigned to a tenant.

**Going live:** switch `MPESA_ENV=production`, use your own paybill/till, passkey and production keys,
and register C2B URLs again.

## Deploying to Vercel (smartestate.bmmcreations.co.ke)
One Vercel project serves both: the React app from `frontend/dist`, and the Express API as a serverless
function at `/api` (`api/index.js` → `backend/src/app.ts`). Rent reminders run via Vercel Cron
(`vercel.json`) instead of node-cron. The build runs `prisma migrate deploy`, so new migrations apply on deploy.

1. Import the repo in Vercel — **Root Directory: `./`** (repo root), Framework Preset: **Other**.
   `vercel.json` sets the install/build commands and output folder.
2. Environment variables: everything from `backend/.env`, plus
   `NODE_ENV=production`, `CLIENT_URL=https://smartestate.bmmcreations.co.ke`,
   `MPESA_CALLBACK_BASE_URL=https://smartestate.bmmcreations.co.ke`, `CRON_SECRET=<random>`.
3. Domains → add `smartestate.bmmcreations.co.ke`, then at your DNS host add
   `CNAME  smartestate  →  cname.vercel-dns.com`.
4. As Super Admin, call `POST /api/mpesa/register-c2b` once so paybill payments reach the live URL.

## Estate staff
Managers add guards and caretakers under **Staff**. Staff are tied to one estate and only see that estate's data.

## Next steps
- [x] M-Pesa Daraja API integration for online rent payments
- [ ] Arrears carried over across months + PDF tenant statements
- [ ] Caretaker job assignment for maintenance requests
- [ ] Email notifications (nodemailer or Resend)
- [ ] Estates management UI for Super Admin
- [ ] Change password flow
- [ ] QR code visitor check-in
