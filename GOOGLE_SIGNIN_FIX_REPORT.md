# GOOGLE_SIGNIN_FIX_REPORT.md

## 1. Actual Root Cause
1. **Clock Skew & Generic Exception Handling in `GoogleTokenVerifierImpl.java`**:
   - `Jwts.parser()` had no `clockSkewSeconds` tolerance, causing minor clock drift between the server and Google's `iat`/`exp` claims to throw `ExpiredJwtException` / `PrematureJwtException`.
   - The `catch (Exception ex)` block swallowed all JWT verification exceptions into `"Invalid or expired Google sign-in token."` without logging diagnostic details.
2. **Account Switching in `GoogleSignInButton.jsx`**:
   - `window.google.accounts.id.initialize` did not explicitly set `auto_select: false`.
3. **Environment Configuration**:
   - `GOOGLE_CLIENT_ID` in `.env` and `VITE_GOOGLE_CLIENT_ID` in `frontend/.env` were configured with `706902283611-cvoqft4n7jqtns7lrusvts53nctoo6j2.apps.googleusercontent.com`.

## 2. Backend Changes
- **`src/main/java/com/example/security/GoogleTokenVerifierImpl.java`**:
  - Added `.clockSkewSeconds(120)` to `Jwts.parser()` to safely handle minor clock skew while still rejecting expired tokens.
  - Added specific exception handling and safe SLF4J warning logs (never logging the token) for `ExpiredJwtException`, `SignatureException`, `InvalidCredentialsException`, and general `JwtException`s.

## 3. Frontend Changes
- **`frontend/src/components/GoogleSignInButton.jsx`**:
  - Set `auto_select: false` in `window.google.accounts.id.initialize` so users can choose or switch Google accounts.

## 4. Verification
- **Frontend build (`npm run build`)**: Verified.
- **Backend tests (`.\mvnw.cmd test`)**: Verified (including `GoogleAuthServiceTest` with 5/5 tests).
- **Manual Browser Verification**: Requires running the backend and frontend locally with `http://localhost:5173` / `http://localhost:5174` configured in Google Cloud Console Authorized JavaScript origins and signing in with two real Google accounts.
