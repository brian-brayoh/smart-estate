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
| GET    | /api/payments/status/:id      | All                 |
| GET    | /api/maintenance              | Admin, Manager      |
| GET    | /api/maintenance/my           | Tenant              |
| POST   | /api/maintenance              | Tenant              |
| PATCH  | /api/maintenance/:id/status   | Admin, Manager      |
| GET    | /api/visitors/today           | Guard, Manager      |
| GET    | /api/visitors/my              | Tenant              |
| POST   | /api/visitors                 | Tenant              |
| PATCH  | /api/visitors/:id/check-in    | Guard               |
| PATCH  | /api/visitors/:id/check-out   | Guard               |

## Next steps
- [ ] M-Pesa Daraja API integration for online rent payments
- [ ] Email notifications (nodemailer or Resend)
- [ ] Estates management UI for Super Admin
- [ ] Change password flow
- [ ] QR code visitor check-in
