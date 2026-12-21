# Free Cloud Hosting Guide (Vercel + Render + Aiven MySQL)

This guide explains how to deploy **TravelAI (Travel Recommendation & Package Booking Platform)** completely on **free tiers**:

| Layer | Platform | Plan | Source Directory |
| :--- | :--- | :--- | :--- |
| **Database (MySQL 8)** | **Aiven** | Free MySQL Plan | Managed MySQL 8 |
| **Backend (Spring Boot 4 / Java 21)** | **Render** | Free Web Service (Docker) | Repository root (`Dockerfile`) |
| **Frontend (React + Vite)** | **Vercel** | Free Hobby Plan | `frontend/` |

> **Alternative Free Providers**
> - **MySQL alternatives**: TiDB Cloud (Serverless free tier, MySQL-compatible), Clever Cloud (free small MySQL), or Railway (free trial credits).
> - **Backend Docker alternatives**: Koyeb (Free Nano Web Service with Docker) or Fly.io / Railway.

---

## Step 1: Set Up Free MySQL Database on Aiven

1. Sign up / log in at [https://console.aiven.io/](https://console.aiven.io/).
2. Click **Create service** → select **MySQL** → choose the **Free** plan (pick a cloud region close to your Render region, e.g., Singapore, Frankfurt, or US-East).
3. Wait until the service status becomes **Running**.
4. Open the service **Overview** tab and note down:
   - **Host** (e.g., `mysql-xxxx-xxxx.aivencloud.com`)
   - **Port** (e.g., `12345`)
   - **Database name** (usually `defaultdb`, or create a database named `travel` in Aiven / MySQL Workbench)
   - **User** (`avnadmin`)
   - **Password** (click to reveal/copy)
5. Build your JDBC `DB_URL` using Aiven's SSL requirement:
   ```text
   jdbc:mysql://<AIVEN_HOST>:<AIVEN_PORT>/<AIVEN_DB_NAME>?sslMode=REQUIRED&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata
   ```
   Example:
   ```text
   jdbc:mysql://mysql-12345-travel.aivencloud.com:24680/defaultdb?sslMode=REQUIRED&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata
   ```
   *(Spring Boot's `spring.jpa.hibernate.ddl-auto=update` and `SchemaAndDataMigrationRunner` will automatically create tables and backfill defaults on first startup.)*

---

## Step 2: Deploy the Backend on Render (Docker)

The repository already includes a multi-stage `Dockerfile` for Java 21 + Maven.

1. Push your project to GitHub.
2. Sign up / log in at [https://dashboard.render.com/](https://dashboard.render.com/).
3. Click **New +** → **Web Service** → connect your GitHub repository.
4. Configure the service settings:
   - **Name**: `travelai-backend` (or any name)
   - **Region**: Choose a region close to your Aiven MySQL region
   - **Branch**: `main` (or your default branch)
   - **Root Directory**: *(leave blank — uses repo root)*
   - **Runtime / Language**: **Docker** (auto-detected from `Dockerfile`)
   - **Instance Type**: **Free**
5. Under **Environment Variables**, add all the keys from the **Render Environment Variables** section below (you can temporarily set `CORS_ALLOWED_ORIGINS` to `http://localhost:5173` and update it right after Step 3 gives you your Vercel URL).
6. Click **Create Web Service**.
7. Once deployed, copy your Render backend URL, e.g.:
   ```text
   https://travelai-backend.onrender.com
   ```
   Verify it works by opening `https://travelai-backend.onrender.com/health` (returns `{"status":"UP"}`) or `/destinations` in your browser. *(Optional: set Render's Health Check Path to `/health`.)*

> **Note on Render Free Tier:**
> - Render free services sleep after ~15 minutes of inactivity; the first request after sleep takes ~30–50 seconds to wake up.
> - Render's local filesystem is ephemeral on the free plan, so images uploaded to `/app/uploads/destinations` reset when the container restarts/redeploys.

---

## Step 3: Deploy the Frontend on Vercel

### 3.1 SPA Routing Support (Already Configured)
Because this app uses `react-router-dom`, refreshing nested URLs (like `/destinations`, `/login`, `/packages`) on Vercel requires a rewrite rule. This is already configured in `frontend/vercel.json`:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### 3.2 Deploy on Vercel
1. Sign up / log in at [https://vercel.com/](https://vercel.com/).
2. Click **Add New...** → **Project** → import the same GitHub repository.
3. Configure the build settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add the **Vercel Environment Variable** (`VITE_API_BASE_URL`) listed below.
5. Click **Deploy** and copy your live Vercel URL, e.g.:
   ```text
   https://travel-recommendation-system.vercel.app
   ```

---

## Step 4: Connect Frontend & Backend CORS (Final Sync)

1. Go back to **Render Dashboard** → your backend service → **Environment**.
2. Update `CORS_ALLOWED_ORIGINS` to include your exact Vercel URL (no trailing slash):
   ```text
   https://travel-recommendation-system.vercel.app,http://localhost:5173
   ```
3. Save changes and let Render redeploy once.
4. *(Optional)* If using **Google OAuth**, open Google Cloud Console → **Credentials** → your OAuth Client ID → add your Vercel URL (`https://travel-recommendation-system.vercel.app`) to **Authorized JavaScript origins**.
5. *(Optional)* If using **Razorpay Webhooks**, set the webhook URL in Razorpay Dashboard to:
   ```text
   https://travelai-backend.onrender.com/payments/webhook
   ```

---

## Complete Environment Variables Reference

### 1. Render (Backend) — All Keys & Values

Add these in **Render → Web Service → Environment**:

| Key | Required | Example / Value to Use | Notes |
| :--- | :---: | :--- | :--- |
| `DB_URL` | **Yes** | `jdbc:mysql://<AIVEN_HOST>:<AIVEN_PORT>/<AIVEN_DB>?sslMode=REQUIRED&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata` | Use the Host, Port, and DB name from Aiven. |
| `DB_USERNAME` | **Yes** | `avnadmin` | Aiven MySQL username. |
| `DB_PASSWORD` | **Yes** | `your_aiven_mysql_password` | Aiven MySQL password. |
| `JWT_SECRET` | **Yes** | `ReplaceWithAStrongRandomSecretKeyAtLeast32CharsLong!` | Must be at least **32 characters** and kept private. |
| `JWT_EXPIRATION` | **Yes** | `86400000` | Token validity in ms (`86400000` = 24 hours). |
| `CORS_ALLOWED_ORIGINS` | **Yes** | `https://your-app.vercel.app,http://localhost:5173` | Comma-separated origins, **no trailing slash**. |
| `SPRING_PROFILES_ACTIVE` | **Yes** | `prod` | Activates `application-prod.properties` (`ddl-auto=validate`, strict JWT & CORS, Cloudinary default). |
| `PORT` | Optional | `8080` | Render automatically injects `PORT`; `application.properties` reads `${PORT:8080}`. |
| `DB_POOL_MAX_SIZE` | Optional | `5` | Caps HikariCP pool size (`5` in prod) so Aiven free tier connection limits aren't exceeded. |
| `DB_POOL_MIN_IDLE` | Optional | `1` | Minimum idle HikariCP connections. |
| `DB_POOL_CONN_TIMEOUT_MS` | Optional | `10000` | HikariCP connection wait timeout in milliseconds. |
| `UPLOAD_DIR` | Optional | `/app/uploads/destinations` | Matches `Dockerfile` directory `/app/uploads/destinations`. |
| `APP_ADMIN_EMAIL` | Optional | `admin@yourdomain.com` | Used once on startup to bootstrap an Admin account if `APP_ADMIN_PASSWORD` is set. |
| `APP_ADMIN_PASSWORD` | Optional | `StrongAdminPass@123` | Password for the bootstrapped Admin account. Leave empty after first run if desired. |
| `BOOKING_PAYMENT_EXPIRY_MINUTES` | Optional | `15` | Unpaid booking seat-reservation lock duration in minutes. |
| `RAZORPAY_KEY_ID` | Optional* | `rzp_test_xxxxxxxxxxxxxx` | *Required for Razorpay Checkout payments. |
| `RAZORPAY_KEY_SECRET` | Optional* | `your_razorpay_test_secret` | *Required for Razorpay payment verification & refunds. |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | `your_razorpay_webhook_secret` | Required only if you configure Razorpay webhooks (`/payments/webhook`). |
| `GOOGLE_CLIENT_ID` | Optional* | `1234567890-abc.apps.googleusercontent.com` | *Required only for "Continue with Google" login. |
| `MAIL_USERNAME` | Optional* | `your_gmail@gmail.com` | *Required only for Gmail SMTP OTP / email notifications. |
| `MAIL_PASSWORD` | Optional* | `abcd efgh ijkl mnop` | *16-character Gmail App Password (not your regular Gmail password). |
| `MEDIA_STORAGE_PROVIDER` | Optional* | `cloudinary` | Set to `cloudinary` on Render so review photos & destination videos persist across restarts (`local` is fallback). |
| `CLOUDINARY_CLOUD_NAME` | Optional* | `your_cloud_name` | *Required when `MEDIA_STORAGE_PROVIDER=cloudinary`. |
| `CLOUDINARY_API_KEY` | Optional* | `your_cloudinary_api_key` | *Required when `MEDIA_STORAGE_PROVIDER=cloudinary`. |
| `CLOUDINARY_API_SECRET` | Optional* | `your_cloudinary_api_secret` | *Required when `MEDIA_STORAGE_PROVIDER=cloudinary` (kept private on server). |
| `ROUTING_PROVIDER` | Optional | `osrm` | `osrm` (free default) or `ors` (OpenRouteService with `ROUTING_API_KEY`). |
| `ROUTING_BASE_URL` | Optional | `https://router.project-osrm.org` | Road routing engine base URL. |
| `WEATHER_ENABLED` | Optional | `true` | Enables cached Open-Meteo current weather card on destination pages. |

#### Copy-Paste `.env` Format for Render ("Add from .env")
```env
SPRING_PROFILES_ACTIVE=prod
DB_URL=jdbc:mysql://<AIVEN_HOST>:<AIVEN_PORT>/<AIVEN_DB>?sslMode=REQUIRED&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata
DB_USERNAME=avnadmin
DB_PASSWORD=your_aiven_mysql_password
DB_POOL_MAX_SIZE=5

JWT_SECRET=ReplaceWithAStrongRandomSecretKeyAtLeast32CharsLong!
JWT_EXPIRATION=86400000

CORS_ALLOWED_ORIGINS=https://your-app.vercel.app,http://localhost:5173

PORT=8080
UPLOAD_DIR=/app/uploads/destinations

APP_ADMIN_EMAIL=admin@yourdomain.com
APP_ADMIN_PASSWORD=StrongAdminPass@123

BOOKING_PAYMENT_EXPIRY_MINUTES=15

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

GOOGLE_CLIENT_ID=

MAIL_USERNAME=
MAIL_PASSWORD=
```

---

### 2. Vercel (Frontend) — All Keys & Values

Add this in **Vercel → Project → Settings → Environment Variables** (select **Production**, **Preview**, and **Development**):

| Key | Required | Example / Value to Use | Notes |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | **Yes** | `https://travelai-backend.onrender.com` | Your Render backend URL **without** a trailing `/`. |

#### Copy-Paste Format for Vercel
```env
VITE_API_BASE_URL=https://travelai-backend.onrender.com
```

---

## Quick Post-Deploy Checklist

- [ ] Aiven MySQL service is **Running** and `DB_URL` includes `sslMode=REQUIRED`.
- [ ] Render backend starts cleanly (`Started TravelManagementSystemApplication`) and `/destinations` returns HTTP `200`.
- [ ] Vercel `VITE_API_BASE_URL` points to `https://<your-render-service>.onrender.com` (no trailing slash).
- [ ] Render `CORS_ALLOWED_ORIGINS` contains your exact `https://<your-vercel-app>.vercel.app` URL.
- [ ] `frontend/vercel.json` is committed so React Router sub-routes don't 404 on browser refresh.
