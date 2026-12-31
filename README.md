# AgriDirect

**Grow Smarter. Trade Direct. Waste Less. Earn Better.**

AgriDirect is a full-stack AI-powered agricultural intelligence, B2B direct trade, procurement management, and smart supply-chain ecosystem built for Indian agriculture.

---

## 1. Project Overview & Problem Statement

Traditional agricultural trade follows a reactive loop:

`Grow → Harvest → Search for Buyers → Distress Negotiate → Sell through Middlemen`

This leads to price opacity, post-harvest spoilage, fragmented logistics, and uncoordinated cultivation.

**The AgriDirect Approach:**

`Discover Demand → Analyze Profitability → Plan Cultivation → Match Buyers → Negotiate Fairly → Verify Quality → Pool Logistics → Trace & Deliver → Receive Payment → Build Reputation`

---

## 2. Key Innovations & Main Features

1. **Bilingual English & Kannada Experience (EN / ಕನ್ನಡ):** Global language switcher across farmer dashboards, navigation, daily guidance, and voice-first AI assistant.
2. **Farmer "What Should I Do Today?":** Personalized daily guidance derived directly from active buyer requests, harvest dates, market price references, pending quality checks, unpaid invoices, group pools, and weather advisories.
3. **AgriGrade AI – Quality & Maturity Intelligence:** Crop-specific grading configurations (e.g., Bottle Gourd length/diameter/rind maturity, Tomatoes, Onions, Mangoes), live image preview, manual measurement fusion, market acceptance prediction against Buyer Quality Specs, and alternative processor/Waste Rescue routing.
4. **AI Farm Digital Twin (`/digital-twin`):** Models farm plot yield scenarios (Conservative / Baseline / Optimistic) using acreage, sowing/harvest dates, soil, irrigation, historical yield, weather risks, and open buyer demand.
5. **7-Factor Smart Opportunity Engine:** Explainable scoring across Crop (25), Volume (20), Price (15), Proximity (10), Quality (10), Maturity (10), and Delivery Feasibility (10), plus missing requirements and next actions.
6. **AI Price Intelligence & Forecasting:** 6-month historical trend + 90-day estimated range forecasting with uncertainty bands, influencing factors, and farmer asking comparisons.
7. **Profitability Simulator (3-Scenario Comparison):** Includes packaging & storage costs and compares Local Market (Mandi), Direct Bulk Buyer, and Group Procurement + Pooled Transport.
8. **Farmer-Led & Buyer-Led Reverse Auctions:** Supports both farmer lot auctions and buyer procurement reverse auctions with configurable composite winner-selection scoring (price + quality + reliability).
9. **Smart Group Procurement & Overcommitment Prevention:** Multiple farmers combine stock toward bulk targets with transaction-safe remaining-quantity checks.
10. **Waste Rescue Network & Green Impact Score (0–100):** Enforces food-safety consumption rules, tracks measured rescued produce kg separately from estimated transport savings.
11. **Farm Passport & QR Batch Traceability:** Links scanned batch tokens directly to stored harvest, storage temperature, AgriGrade quality inspections, and transportation delivery status while protecting private farmer PII.
12. **Payments, Financial Intelligence & Admin Control Center:** Cash-flow summary, mock demo ledger, KYC verification, quality/procurement/auction/waste monitoring, and system health metrics.
13. **Smart Logistics & Driver Management System (`/buyer/truck-booking`, `/farmer/tracking`, `/driver/dashboard`, `/admin/logistics`):** Dedicated verified `DRIVER` role with driving licence & vehicle registration/KYC, Buyer-only transparent fare booking & multi-truck split support, zero-cost Farmer pickup confirmation & live/simulated map tracking, 10-stage Trip progression, OTP delivery verification, driver trip-wise earnings, Emergency SOS/breakdown reporting, and Admin logistics control.

---

## 3. Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React, React Hook Form, Zod, Leaflet & React-Leaflet, Socket.IO Client, `qrcode.react`
- **Backend:** Node.js, Express.js, TypeScript (`tsx`), Socket.IO, JWT, `bcryptjs`, Multer, Zod, `qrcode`, Helmet, `express-rate-limit`
- **Database:** SQLite (local development) via Prisma ORM (`server/prisma/schema.prisma`, PostgreSQL-compatible normalized relational design)

---

## 4. Folder Structure

```text
AGRI_DIRECT/
├── package.json              # Root workspace scripts (dev, build, db:migrate, db:seed, test)
├── README.md                 # Documentation & Windows PowerShell setup guide
├── server/
│   ├── .env.example          # Environment variable template
│   ├── prisma/
│   │   ├── schema.prisma     # Normalized DB schema (BuyerQualitySpec, Driver, TruckBooking, Trip, PricingRule, DriverEarning, etc.)
│   │   ├── seed.ts           # Full Indian agricultural demo data seeder
│   │   └── upgradeSeed.ts    # Idempotent additive seed preserving existing DB records & demo drivers
│   ├── src/
│   │   ├── config/env.ts     # Typed env loader
│   │   ├── lib/              # Prisma singleton & audit/notification helpers
│   │   ├── middleware/       # JWT auth, RBAC, Multer file upload validation
│   │   ├── routes/           # Modular REST APIs (auth, marketplace, trade, intelligence, supplyChain, trust, admin, driverLogistics)
│   │   ├── services/         # AgriGrade AI, Digital Twin, Daily Actions, Opportunity Engine, Price Forecast, smartLogisticsService, Weather/Payment
│   │   ├── utils/            # Agricultural units (kg/quintal/tonne) & Haversine distance
│   │   ├── app.ts            # Express app setup
│   │   └── index.ts          # HTTP + Socket.IO server entrypoint
│   └── tests/
│       └── workflows.test.ts # Automated end-to-end workflow, intelligence, driver logistics & RBAC tests
└── client/
    ├── index.html
    ├── tailwind.config.js    # Forest Green (#1B4332), Leaf Green, Warm White (#FAF9F6), Earth Brown palette
    └── src/
        ├── components/       # Layout (EN/KN toggle), FloatingAssistant (EN/KN voice), shared UI primitives
        ├── context/          # AuthContext, ToastContext, LanguageContext
        ├── lib/              # API client & INR formatter
        └── pages/            # Public, Farmer, Buyer, Driver, Logistics, Admin & Shared ecosystem pages
```

---

## 5. Installation & Running Locally (Windows PowerShell)

### Prerequisites

- Node.js `v20+` (verified on `v24.20.0`)
- `npm`

### Step 1: Install Dependencies

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### Step 2: Configure Environment Variables

`server/.env` is pre-configured for local SQLite and Demo Mode. See `server/.env.example` for optional external AI, Vision, Weather, or Payment adapter keys.

### Step 3: Initialize or Upgrade Database (Preserving Existing Records)

For an existing database:

```powershell
npm --prefix server run db:generate
npm run db:migrate
npx --prefix server tsx server/prisma/upgradeSeed.ts
```

For a fresh reset with full demo data:

```powershell
npm run db:seed
```

### Step 4: Start Backend & Frontend Together

```powershell
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/health`

Or run them in separate PowerShell terminals:

```powershell
npm run dev:server
npm run dev:client
```

### Step 5: Build & Run Automated Tests

```powershell
npm run build
npm test
```

---

## 6. Demo Account Credentials

All seeded demo accounts use password **`Demo@123`** (also available via one-click demo buttons on `/login`):

| Role | Name / Organization | Email | Password |
| :--- | :--- | :--- | :--- |
| **Farmer** | Ravi Gowda (`Ravi Farms`, Kolar) | `ravi@agridirect.in` | `Demo@123` |
| **Farmer** | Mahesh Patil (`Green Valley Farm`, Mysuru) | `greenvalley@agridirect.in` | `Demo@123` |
| **Farmer** | Lakshmi Devi (`Karnataka Fresh Farms`) | `karnatakafresh@agridirect.in` | `Demo@123` |
| **Farmer** | Arjun Shetty (`Sunshine Organic Farm`) | `sunshine@agridirect.in` | `Demo@123` |
| **Buyer** | Vikram Rao (`FreshMart Supermarkets`) | `buyer@agridirect.in` | `Demo@123` |
| **Buyer** | Ananya Sharma (`QuickBasket Grocery`) | `grocery@agridirect.in` | `Demo@123` |
| **Buyer** | Suresh Hegde (`Deccan Agro Foods`) | `processor@agridirect.in` | `Demo@123` |
| **Buyer** | Meera Menon (`Southern Spice Hotels`) | `hotel@agridirect.in` | `Demo@123` |
| **Driver (Verified)** | Suresh Yadav (`KA-07-DR-2041`, Mini Truck) | `driver@agridirect.in` | `Demo@123` |
| **Driver (Verified)** | Prakash Gowda (`KA-01-RF-7782`, Refrigerated) | `driver2@agridirect.in` | `Demo@123` |
| **Driver (Verified)** | Mahesh Kumar (`KA-43-HT-9015`, 10-Tonne Truck) | `driver3@agridirect.in` | `Demo@123` |
| **Driver (Pending KYC)** | Kiran Naik (`KA-14-PK-3318`, Awaiting Admin) | `newdriver@agridirect.in` | `Demo@123` |
| **Logistics** | Karthik Reddy (`Kaveri Cold Chain`) | `logistics@agridirect.in` | `Demo@123` |
| **Admin** | Priya Nair (`Platform Admin`) | `admin@agridirect.in` | `Demo@123` |

---

## 7. External Integrations & Honest Demo Boundaries

- **AI & Vision (`AI_PROVIDER`, `VISION_PROVIDER`):** Defaults to `fallback` rule-based agricultural logic using authorized DB records; modularly supports OpenAI when keys are provided server-side. Image quality analysis is explicitly labelled as a preliminary visual indicator—never a certified lab inspection.
- **Market Prices:** Seeded historical/reference demo datasets in INR; never claimed as live APMC/exchange feeds.
- **Cold-Chain IoT & GPS:** Clearly labelled simulated sensor telemetry and simulated GPS coordinates unless hardware telematics adapters are connected.
- **Weather (`WEATHER_PROVIDER`):** Defaults to `demo` forecast scenarios with modular OpenWeather hook; forecasts are separated from confirmed observations.
- **Payments (`PAYMENT_PROVIDER`):** Mock Indian escrow/UPI demo adapter (`isDemoMode: true`); no real money is transferred.

---

## 8. Limitations & Future Enhancements

- Local demo uses SQLite (`file:./dev.db`); switch `provider = "postgresql"` in `schema.prisma` for cloud production deployment.
- Live hardware IoT MQTT ingestion, Razorpay/UPI production webhook signing, and APMC e-NAM market feed connectors can be plugged into `server/src/services/`.

---

**AgriDirect – Grow Smarter. Trade Direct. Waste Less. Earn Better.**