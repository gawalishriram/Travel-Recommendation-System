# Travel Recommendation & Package Booking Platform (TravelAI)

A modern full-stack travel discovery, contributor publishing, and package booking platform built with **Spring Boot 4 (Java 21)**, **React 18 (Vite)**, **MySQL 8**, **JWT RBAC Security**, and **Razorpay Checkout**.

## Project Structure

```text
Travel-Recommendation-System/
+-- src/            # Spring Boot 4 REST API Backend (Java 21 + Maven)
+-- pom.xml         # Backend Maven configuration
+-- frontend/       # React 18 + Vite + Bootstrap 5 Frontend
+-- uploads/        # Stored destination & package image uploads
+-- .env.example    # Environment configuration template
```

## User Roles

- **Traveler (`ROLE_USER`)**: Explore approved destinations, search & filter, get personalized recommendations, manage wishlist, book travel packages with departure seat availability, pay securely via Razorpay, cancel eligible bookings, track refunds, and submit booking-verified reviews.
- **Destination Contributor (`ROLE_CONTRIBUTOR`)**: Register as a contributor, submit destinations with multiple images & coordinates, create multi-day travel packages with itineraries & departures, track approval status & admin feedback, and edit/resubmit submissions.
- **Administrator (`ROLE_ADMIN`)**: Manage travelers and contributors (activate/deactivate), review and approve/reject contributor destinations & packages with reasons, publish destinations/packages directly, manage bookings, view Razorpay payment transactions, process refunds, moderate reviews, and monitor database analytics & charts.

## Environment Variables

Copy `.env.example` to `.env` in the repository root and configure:

- `DB_URL` — JDBC connection URL (e.g. `jdbc:mysql://localhost:3306/travel?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata`)
- `DB_USERNAME` — MySQL username
- `DB_PASSWORD` — MySQL password
- `JWT_SECRET` — Strong random JWT signing key (at least 32 characters)
- `JWT_EXPIRATION` — Token lifetime in milliseconds (default `86400000`)
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins (e.g. `http://localhost:5173`)
- `APP_ADMIN_EMAIL` / `APP_ADMIN_PASSWORD` — Optional one-time administrator bootstrap credentials
- `RAZORPAY_KEY_ID` — Razorpay Test Key ID (`rzp_test_...`)
- `RAZORPAY_KEY_SECRET` — Razorpay Test Key Secret
- `RAZORPAY_WEBHOOK_SECRET` — Razorpay Webhook Secret
- `BOOKING_PAYMENT_EXPIRY_MINUTES` — Unpaid booking seat lock window (default `15`)
- `MAIL_USERNAME` / `MAIL_PASSWORD` — Gmail SMTP username & App Password for OTP & email notifications

In `frontend/`, configure `.env` if deploying separately (defaults to `/backend` Vite dev proxy):
```env
VITE_API_BASE_URL=/backend
```

## MySQL Setup & Safe Migration

1. Ensure MySQL 8.x is running and create the database if needed:
   ```sql
   CREATE DATABASE IF NOT EXISTS travel;
   ```
2. Start the backend (`spring.jpa.hibernate.ddl-auto=update` safely adds new tables/columns without dropping existing records).
3. On startup, `SchemaAndDataMigrationRunner` idempotently backfills defaults (`role`, `active`, `approval_status`, `booking_reference`, primary `DestinationImage` records) so existing accounts, destinations, favorites, bookings, and reviews remain intact.

## Razorpay Test Configuration

1. Create a Razorpay account and switch to **Test Mode**.
2. Generate Test API keys (`Key Id` and `Key Secret`) under **Account & Settings → API Keys**.
3. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env` (never expose secret keys in React).
4. Optionally configure a webhook pointing to `POST /payments/webhook` and set `RAZORPAY_WEBHOOK_SECRET`.

## Running Locally

### 1. Start Backend (Spring Boot)
```bash
./mvnw spring-boot:run
```
Backend API runs at `http://localhost:8080`.

### 2. Start Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

## Running Tests & Builds

- **Backend Tests**:
  ```bash
  ./mvnw test
  ```
- **Frontend Production Build**:
  ```bash
  cd frontend
  npm run build
  ```
