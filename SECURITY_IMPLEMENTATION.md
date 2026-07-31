# 🛡️ MotoFix — Complete Advanced Security Architecture & Documentation

> **Comprehensive Security Implementation Guide & Technical Whitepaper**  
> *A full-stack, enterprise-grade security hardening document for the MotoFix MERN Platform.*

---

## 📋 Table of Contents

1. [Executive Summary & Threat Model](#1-executive-summary--threat-model)
2. [Security Feature 1: Double-Submit Cookie CSRF Protection](#2-security-feature-1-double-submit-cookie-csrf-protection)
3. [Security Feature 2: SHA-256 Session Fingerprinting](#3-security-feature-2-sha-256-session-fingerprinting)
4. [Security Feature 3: AES-256-GCM Field-Level Encryption at Rest](#4-security-feature-3-aes-256-gcm-field-level-encryption-at-rest)
5. [Security Feature 4: Web Application Firewall (WAF) Middleware](#5-security-feature-4-web-application-firewall-waf-middleware)
6. [Testing Guide (Burp Suite, cURL & Browser)](#6-testing-guide-burp-suite-curl--browser)
7. [45 Comprehensive Technical Q&A (Interview & Viva Preparation)](#7-45-comprehensive-technical-qa-interview--viva-preparation)

---

## 1. Executive Summary & Threat Model

The **MotoFix** platform processes user authentication, motorcycle service bookings, personal addresses, phone numbers, and payment details. To defend against modern web attacks and credential theft, we implemented a **Defense-in-Depth** security strategy.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                             INCOMING HTTP REQUEST                                │
└─────────────────────────────────────────┬────────────────────────────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 1. Helmet HTTP Security Headers       │
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 2. Dynamic CORS Whitelisting          │
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 3. Express Body Parsers & Cookie     │
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 4. WAF Middleware (SQLi, Traversal)  │ ◄── [Feature 4]
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 5. Double-Submit CSRF Guard           │ ◄── [Feature 1]
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 6. NoSQL Operator Sanitization       │
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 7. JWT Auth & Session Fingerprint    │ ◄── [Feature 2]
                      └───────────────────┬──────────────────┘
                                          │
                                          ▼
                      ┌──────────────────────────────────────┐
                      │ 8. Mongoose Model (AES-256-GCM)      │ ◄── [Feature 3]
                      └──────────────────────────────────────┘
```

---

## 2. Security Feature 1: Double-Submit Cookie CSRF Protection

### **Why It Was Implemented**
Cross-Site Request Forgery (CSRF) allows malicious websites visited by an authenticated user to perform unwanted actions on MotoFix (e.g., submitting fake bookings or changing passwords) using the user's stored cookies.

### **How It Works**
We use the **Double-Submit Cookie Pattern** implemented via `csrf-csrf` (v4):
1. **Token Generation (`GET /api/auth/csrf-token`):** The server generates a cryptographic CSRF secret, sets a signed `HttpOnly` cookie (`x-csrf-secret`), and returns the CSRF token in the JSON body.
2. **Frontend Interceptor:** The React frontend (Axios interceptor in [`api.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-Frontend/src/api/api.js)) fetches the token on application load, caches it in memory, and automatically attaches it as an `X-CSRF-Token` HTTP header on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
3. **Server Validation:** The backend middleware ([`middlewares/csrfProtection.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/csrfProtection.js)) verifies that the token in the `X-CSRF-Token` header matches the signed cookie. Since cross-origin attackers cannot read cookies due to the **Same-Origin Policy (SOP)**, forged requests fail with `403 Forbidden`.

### **Code Architecture**
- **Middleware:** [`middlewares/csrfProtection.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/csrfProtection.js)
- **Endpoint:** `GET /api/auth/csrf-token` registered in [`index.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/index.js)
- **Frontend Interceptor:** [`src/api/api.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-Frontend/src/api/api.js) and [`src/api/authApi.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-Frontend/src/api/authApi.js)

---

## 3. Security Feature 2: SHA-256 Session Fingerprinting

### **Why It Was Implemented**
If an attacker manages to steal a user's JWT token (via XSS, network interception, or local storage extraction), they can use it from anywhere. Standard JWT verification only checks signature and expiration, not client identity.

### **How It Works**
1. **Capture on Login:** Upon successful authentication in [`controllers/userController.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/controllers/userController.js), [`captureFingerprint()`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/fingerprintGuard.js) calculates a SHA-256 hash of client identity headers (`User-Agent` + `Accept-Language`) and stores it in the database (`user.sessionFingerprint`).
2. **Validation on Every Protected Request:** When `authorizedUser` processes an authenticated request, [`fingerprintGuard`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/fingerprintGuard.js) recalculates the fingerprint of the incoming request and compares it to `user.sessionFingerprint`.
3. **Mismatch Detection:** If an attacker sends a stolen JWT from a different browser or automated script (e.g., Python `requests`, curl, or a different browser), the fingerprint hash mismatches. The server blocks the request with `401 Unauthorized`:
   ```json
   { "success": false, "message": "Session context changed. Please log in again." }
   ```

### **Code Architecture**
- **Middleware:** [`middlewares/fingerprintGuard.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/fingerprintGuard.js)
- **User Schema Field:** `sessionFingerprint` in [`models/User.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/models/User.js)
- **Integration:** Auth middleware [`middlewares/authorizedUser.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/authorizedUser.js) and Login Controller [`controllers/userController.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/controllers/userController.js)

---

## 4. Security Feature 3: AES-256-GCM Field-Level Encryption at Rest

### **Why It Was Implemented**
Even if the database server is compromised, leaked via a DB dump, or accessed by unauthorized database administrators, sensitive user data (phone numbers, home addresses) should remain unreadable.

### **How It Works**
1. **Algorithm:** Authenticated Encryption using **AES-256-GCM** (Galois/Counter Mode). GCM provides both **confidentiality** and **integrity authentication** (prevents tampering).
2. **Key Storage:** A 256-bit (32-byte) hex key stored in `.env` as `FIELD_ENCRYPTION_KEY`.
3. **Ciphertext Storage Format:** Stored in MongoDB as `iv:authTag:ciphertext` (all Base64-encoded). A unique 12-byte initialization vector (IV) is generated for *every single field write*.
4. **Mongoose Hooks:**
   - `pre('save')` / `pre('findOneAndUpdate')`: Automatically encrypts fields (`User.phone`, `User.address`, `Booking.pickupAddress`, `Booking.dropoffAddress`) right before saving to MongoDB.
   - `post('find')` / `post('findOne')`: Automatically decrypts fields back to plain text when requested by the backend application.
5. **Database Migration Script:** A CLI script ([`scripts/migrateEncryptFields.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/scripts/migrateEncryptFields.js)) encrypts pre-existing unencrypted legacy database documents.

### **Code Architecture**
- **Helper Utility:** [`utils/fieldEncryption.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/utils/fieldEncryption.js)
- **Mongoose Models:** [`models/User.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/models/User.js) and [`models/Booking.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/models/Booking.js)
- **CLI Migration:** [`scripts/migrateEncryptFields.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/scripts/migrateEncryptFields.js)

---

## 5. Security Feature 4: Web Application Firewall (WAF) Middleware

### **Why It Was Implemented**
To inspect all incoming traffic at the perimeter before it reaches controllers or database query builders, instantly blocking malicious payloads and automated vulnerability scanners.

### **Rules Enforced**
1. **SQL Injection (SQLi):** Detects `UNION SELECT`, `OR '1'='1'`, `DROP TABLE`, `EXEC()`, `--` SQL comments, time-based delays (`pg_sleep`, `benchmark`).
2. **Path Traversal / Local File Inclusion (LFI):** Detects `../`, `..\`, `%2e%2e%2f`, double-encoding `%252e%252e`.
3. **Server-Side Request Forgery (SSRF):** Blocks private/internal IP ranges (`127.0.0.1`, `10.x.x.x`, `192.168.x.x`, `169.254.169.254`) in input parameters.
4. **Automated Scanner Detection:** Identifies scanner User-Agents (`sqlmap`, `nikto`, `nmap`, `masscan`, `nuclei`, `acunetix`, `burpsuite`, `dirbuster`, `gobuster`).
5. **Null-Byte Injection:** Blocks `\x00` characters in parameters.
6. **Oversized Body Guard:** Blocks request payloads exceeding 100KB (`WAF_MAX_BODY_BYTES`).

### **Fail-Open Policy**
If an unexpected error occurs within the WAF parsing logic, it logs a warning to Winston and allows the request to continue (`fail-open`), ensuring zero downtime or application crashes.

### **Code Architecture**
- **Middleware:** [`middlewares/waf.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/waf.js)
- **Registration:** Mounted in [`index.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/index.js) right after body parsers.

---

## 6. Testing Guide (Burp Suite, cURL & Browser)

### **Testing CSRF Protection**
- **Without CSRF Token:**
  ```bash
  curl -X POST http://localhost:5050/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@motofix.com","password":"password123"}'
  # Response: 403 Forbidden — "CSRF token invalid or missing"
  ```
- **Fetch Token & Execute:**
  ```bash
  curl -c cookies.txt http://localhost:5050/api/auth/csrf-token
  # Returns: {"csrfToken":"..."} and sets x-csrf-secret cookie
  ```

### **Testing Fingerprint Guard**
- **Same User-Agent:** `GET /api/user/export-data` with valid JWT + matching User-Agent → `200 OK`
- **Changed User-Agent (In Burp Repeater):** Change `User-Agent` to `AttackerBot/1.0` → `401 Unauthorized` (`"Session context changed. Please log in again."`)

### **Testing Field-Level Encryption**
- **In MongoDB Shell / Direct DB Query:**
  ```javascript
  db.users.findOne({ email: "admin@motofix.com" })
  // phone:   "R0QckwXI6pzolC3E:OMLo3KVSoGue4DZae7yk1g==:N/b4Nv80EmOJQ/scHT+V"
  // address: "n5UBp3icMawAwuj3:ia2BQwBiFyr56RzaVRINnw==:9s5Ttaih/wUxp/EIlS2bHWqxY5y3d210Jksovmo="
  ```

### **Testing WAF Protection**
- **SQL Injection Payload in Burp Repeater:**
  ```http
  POST /api/auth/login HTTP/1.1
  Host: 192.168.1.106:5050
  Content-Type: application/json

  {"email":"' OR '1'='1 --","password":"password123"}
  ```
  > Response: `400 Bad Request` — `{"success":false,"message":"Request blocked by security policy.","code":"SQL_INJECTION"}`

---

## 7. 45 Comprehensive Technical Q&A (Interview & Viva Preparation)

### **Category A: Architecture & Overall Security Concept**

#### **Q1: What security model does MotoFix follow?**
**Answer:** MotoFix follows a **Defense-in-Depth** architecture. Security is implemented across multiple layers: transport layer (HTTPS/TLS), HTTP headers (Helmet), dynamic CORS whitelisting, perimeter request inspection (WAF), double-submit CSRF cookies, session fingerprinting, role-based access control (RBAC), and AES-256-GCM encryption at rest.

#### **Q2: What is the difference between Security in Transit vs Security at Rest?**
**Answer:** 
- **Security in Transit** protects data while moving between browser and server (HTTPS/TLS).
- **Security at Rest** protects data while stored on physical disk or database (AES-256-GCM field encryption).

#### **Q3: What happens if an attacker intercepts HTTP traffic on a non-HTTPS connection?**
**Answer:** Helmet enforces `Strict-Transport-Security` (HSTS), forcing browsers to use HTTPS only for 1 year (`max-age=31536000`), preventing SSL stripping attacks.

#### **Q4: What is fail-open vs fail-closed design in security middleware?**
**Answer:** 
- **Fail-Closed:** If the security middleware errors out, block the request. (Used for auth check).
- **Fail-Open:** If WAF or logging fails due to an unexpected code exception, log a warning and let the request proceed so legitimate users are not locked out due to a logging bug.

#### **Q5: What auditing mechanism is in place for security events?**
**Answer:** MotoFix uses a dedicated `AuditLog` Mongoose schema and Winston logger to record events such as `login_success`, `session_fingerprint_mismatch`, `waf_block`, `account_locked`, and `2fa_enabled` with IP address, timestamp, user ID, and request metadata.

---

### **Category B: CSRF Protection (Double-Submit Cookie)**

#### **Q6: What is a CSRF attack?**
**Answer:** Cross-Site Request Forgery occurs when a malicious website causes a user's browser to perform an unwanted action on a trusted site where the user is currently authenticated (because browsers automatically send cookies with cross-site requests).

#### **Q7: How does Double-Submit Cookie pattern prevent CSRF?**
**Answer:** The server issues a CSRF secret in a cookie AND a CSRF token in the response body. The client sends the token back in an HTTP header (`X-CSRF-Token`). The server checks if the header matches the secret. Since a cross-origin attacker site cannot read cookies or custom headers due to SOP, they cannot forge the matching header.

#### **Q8: Why can't a cross-site attacker read the CSRF cookie or send the header?**
**Answer:** Browser Same-Origin Policy (SOP) restricts scripts on `attacker.com` from reading cookies or setting custom headers for requests sent to `motofix.com`.

#### **Q9: Why are GET, HEAD, and OPTIONS methods excluded from CSRF checks?**
**Answer:** Under HTTP specification, GET, HEAD, and OPTIONS are defined as **safe methods** that should only retrieve data and not alter server state.

#### **Q10: What is the role of `SameSite=Strict` or `SameSite=Lax` on CSRF cookies?**
**Answer:** `SameSite=Strict` prevents the browser from sending the cookie on any cross-site request. `SameSite=Lax` allows cookies on top-level navigation GET requests but blocks them on cross-site POST requests.

#### **Q11: How does the React frontend handle CSRF tokens across reloads?**
**Answer:** An Axios interceptor in [`api.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-Frontend/src/api/api.js) automatically calls `GET /api/auth/csrf-token` on boot, caches the token in memory, and injects `x-csrf-token` into every POST/PUT/PATCH/DELETE request.

#### **Q12: If a 403 CSRF error occurs on the frontend, how does MotoFix recover?**
**Answer:** The response interceptor detects `403 CSRF error`, clears the cached in-memory token, and re-fetches a fresh CSRF token from the server automatically.

#### **Q13: Why not store CSRF tokens in localStorage?**
**Answer:** Storing sensitive session tokens in `localStorage` makes them vulnerable to XSS attacks (any injected script can read `localStorage`). In our architecture, the CSRF secret is in an `HttpOnly` cookie and the token is kept in memory closure.

#### **Q14: What package is used for CSRF in MotoFix?**
**Answer:** We use `csrf-csrf` (v4), configured with `getSessionIdentifier` mapped to client IP/forwarded IP.

#### **Q15: How does CORS work alongside CSRF protection?**
**Answer:** CORS restricts which domains can make cross-origin requests. `Access-Control-Allow-Credentials: true` ensures cookies are sent only for explicitly whitelisted origins.

---

### **Category C: Session Fingerprinting**

#### **Q16: What problem does Session Fingerprinting solve?**
**Answer:** It prevents **JWT Token Hijacking**. If an attacker steals a valid JWT, they cannot use it from a different machine or browser because their request fingerprint will not match the hash recorded during login.

#### **Q17: What HTTP headers are included in MotoFix's session fingerprint?**
**Answer:** We compute a SHA-256 digest of `User-Agent` + `Accept-Language`.

#### **Q18: Why was IP address excluded from the fingerprint hash?**
**Answer:** IP addresses change legitimately (e.g., switching between Wi-Fi and mobile LTE, using VPNs, or proxying through Burp Suite). Excluding IP prevents false-positive logouts for legitimate mobile users while `User-Agent` + `Language` remains highly effective for detecting device/browser switching.

#### **Q19: Where is the session fingerprint stored?**
**Answer:** It is stored directly on the `User` document in MongoDB under the `sessionFingerprint` field when authentication succeeds.

#### **Q20: What status code and message are returned when a fingerprint mismatch occurs?**
**Answer:** `401 Unauthorized` with body `{"success": false, "message": "Session context changed. Please log in again."}`.

#### **Q21: How is a new fingerprint established?**
**Answer:** Every time a user completes a successful login or OTP verification, [`captureFingerprint()`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/middlewares/fingerprintGuard.js) overwrites `user.sessionFingerprint` with the new environment's hash.

#### **Q22: Does fingerprinting add high performance overhead?**
**Answer:** No. SHA-256 calculation of small header strings takes less than 0.05ms in Node.js standard `crypto` module.

#### **Q23: How does Fingerprint Guard handle unauthenticated public routes?**
**Answer:** Fingerprint Guard only executes inside `authorizedUser` middleware for protected routes. Unauthenticated routes (like viewing service catalog) bypass fingerprint checks.

#### **Q24: Can an attacker forge the User-Agent header in a custom Python script to bypass fingerprinting?**
**Answer:** Only if the attacker knows the *exact* User-Agent and Accept-Language strings of the victim's browser. If they steal just the JWT token, their default script User-Agent (e.g., `python-requests/2.28`) will trigger immediate rejection.

#### **Q25: What audit log action is triggered on fingerprint mismatch?**
**Answer:** `session_fingerprint_mismatch` logged to `AuditLog` DB collection with severity `warning`.

---

### **Category D: AES-256-GCM Field-Level Encryption at Rest**

#### **Q26: What is AES-256-GCM?**
**Answer:** Advanced Encryption Standard with a 256-bit key operating in Galois/Counter Mode. It is an **Authenticated Encryption with Associated Data (AEAD)** cipher that provides confidentiality and data integrity verification.

#### **Q27: Why GCM mode over CBC mode?**
**Answer:** Cipher Block Chaining (CBC) mode requires padding and is vulnerable to **Padding Oracle Attacks** unless combined with HMAC. GCM mode includes a 16-byte authentication tag that detects any unauthorized modification of stored ciphertext.

#### **Q28: Why is a unique Initialization Vector (IV) generated for every single field encryption?**
**Answer:** Using the same IV with the same key under AES-GCM destroys security guarantees (allows attackers to recover plaintexts via XOR analysis). A random 12-byte IV per field ensures identical phone numbers produce completely different ciphertexts in DB.

#### **Q29: How are encrypted fields stored in MongoDB?**
**Answer:** As a single string in the format `iv:authTag:ciphertext` (Base64-encoded).

#### **Q30: Which fields are encrypted in MotoFix?**
**Answer:** `User.phone`, `User.address`, `Booking.pickupAddress`, and `Booking.dropoffAddress`.

#### **Q31: How do Mongoose hooks automate encryption and decryption?**
**Answer:** 
- `pre('save')`: Runs right before writing to DB; encrypts plain text string fields.
- `post('find')` / `post('findOne')`: Runs right after fetching from DB; decrypts ciphertext strings back to plain text for application use.

#### **Q32: What happens if decryption fails (e.g., corrupted data or invalid key)?**
**Answer:** The helper catches the error, logs a warning via Winston, and returns the original string (`fail-safe`), preventing server crashes.

#### **Q33: How was existing unencrypted legacy database data converted?**
**Answer:** We wrote a CLI migration script (`scripts/migrateEncryptFields.js`) that scans all documents, checks if fields match `isEncrypted()`, and calls `user.save()` to trigger encryption.

#### **Q34: Can you perform MongoDB `$regex` or text searches on AES-256-GCM encrypted fields?**
**Answer:** No. Because every write uses a random IV, searching encrypted fields directly via DB queries is not possible. Exact matches require deterministically hashed blind indexes if searchability is needed.

#### **Q35: Where is the encryption key stored?**
**Answer:** In environment variable `FIELD_ENCRYPTION_KEY` in `.env` (never committed to git repository).

---

### **Category E: Web Application Firewall (WAF)**

#### **Q36: What is a Web Application Firewall (WAF)?**
**Answer:** A security layer that filters, monitors, and blocks HTTP traffic to and from a web application based on signature patterns and rule sets.

#### **Q37: How does MotoFix's WAF detect SQL Injection?**
**Answer:** It checks query params, URL paths, and JSON body strings against regex patterns matching SQL keywords (`UNION SELECT`, `DROP TABLE`, `' OR '1'='1`, `--`).

#### **Q38: What HTTP status code is returned when WAF blocks a request?**
**Answer:** `400 Bad Request` (or `403 Forbidden`) with JSON payload containing error code (e.g. `SQL_INJECTION`, `PATH_TRAVERSAL`, `SCANNER_UA`).

#### **Q39: How does WAF prevent Path Traversal?**
**Answer:** It inspects request strings for sequences like `../`, `..\`, `%2e%2e%2f`, and double-encoded `%252e%252e`.

#### **Q40: How does WAF identify automated vulnerability scanners?**
**Answer:** It inspects the `User-Agent` header for signatures of tools like `sqlmap`, `nikto`, `nmap`, `masscan`, `nuclei`, `acunetix`, `burpsuite`, `dirbuster`, `gobuster`.

#### **Q41: Why is request body size limited by WAF?**
**Answer:** To prevent **Denial of Service (DoS)** via memory exhaustion attacks. Payloads exceeding 100KB are rejected instantly with `OVERSIZED_BODY`.

#### **Q42: What is Null-Byte Injection and how is it blocked?**
**Answer:** Injecting a `%00` or `\x00` character to terminate string parameters prematurely in underlying file system or C-level operations. WAF screens all input strings for `\x00`.

#### **Q43: Why are `/api/payment/*` and `/api/gemini/*` excluded from certain WAF checks?**
**Answer:** Payment callbacks (eSewa/Khalti) originate from external gateway servers, and Gemini AI endpoints contain long, unstructured user text prompts that could trigger false positives.

#### **Q44: Where is WAF mounted in Express middleware chain?**
**Answer:** Mounted in [`index.js`](file:///f:/Semester-6/Linux-Arya/motofix/MotoFix-backend/index.js) right after body parsers (`express.json()`, `express.urlencoded()`) so it can inspect full parsed JSON body structures.

#### **Q45: How does MotoFix protect against NoSQL Injection specifically?**
**Answer:** In addition to WAF, MotoFix runs a custom NoSQL sanitizer (`stripMongoOperators`) that recursively strips any object key starting with `$` (such as `{"$gt": ""}`) from `req.body`, `req.query`, and `req.params`.

---

## 📄 License & Attribution

Documented and implemented for **MotoFix Platform**.  
*All rights reserved.*
