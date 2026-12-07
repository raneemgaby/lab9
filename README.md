## 1. Installation and running
Install Node.js (current LTS), npm and Docker Desktop. Start Docker Desktop and run from the repository root:

``` powershell
docker compose up -d
cd server
npm ci
Copy-Item .env.example .env
```

MongoDB runs on port 27017. Set the following variables in `server/.env` (replace placeholders locally; do not commit this file):

``` dotenv
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/readinglist
JWT_SECRET=REPLACE_WITH_RANDOM_SECRET
JWT_EXPIRES_IN=1h
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=REPLACE_WITH_ADMIN_PASSWORD
SEED_USER_EMAIL=student@example.com
SEED_USER_PASSWORD=REPLACE_WITH_USER_PASSWORD
```

Generate the JWT secret using `node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"`. Use passwords of at least eight characters and no more than 72 UTF-8 bytes.

``` powershell
npm run seed
npm run dev
```

The seed script creates the administrator and one normal user using the credentials above, adds four authors and eight books, and migrates books without owners to the seed user. It preserves existing records. The current project does not provide a separate `seed-admin` script. The backend runs on port 3000.

In another terminal, from the repository root:

``` powershell
cd client
npm ci
Copy-Item .env.example .env
npm run dev
```

The client `.env` contains `VITE_API_URL=http://localhost:3000`. Open http://localhost:5173.

## 2. File organization and middleware order

-   `compose.yaml`: MongoDB container and persistent volume.
-   `server/server.js`: Express configuration, routes, error handling and database connection.
-   `server/models/`: User, Book, Author and shared serialization helpers.
-   `server/middleware/auth.js`: token verification and role checks.
-   `server/middleware/requestLogger.js`: request logging.
-   `server/middleware/validateId.js`: ID validation.
-   `server/seed.js`: account creation, sample data and ownership migration.
-   `client/src/api/`: API requests, authentication and token storage.
-   `client/src/components/`: forms, lists, filters, pagination and statistics.
-   `client/src/App.jsx`: session state, login and logout.
-   `client/src/ReadingList.jsx`: reading list and role-based UI.
-   `.env.example` files: configuration templates.
-   `.gitignore`: excludes local configuration and dependencies.

Middleware order in `server.js`:

1.  `requestLogger`: starts timing before other middleware and logs the method, path, status and duration on completion.
2.  `cors`: handles preflight before authentication and permits the configured frontend origin.
3.  `express.json()`: parses JSON before route handlers use the body.
4.  Public registration and login routes: allow users to obtain credentials without an existing token.
5.  `requireAuth`: protects `/api/me` and the authors, books and stats prefixes before their handlers.
6.  `requireRole('admin')`: restricts author update and deletion after authentication.
7.  `validateId`: checks route IDs before database lookups on routes with IDs; on administrator-only routes it follows the role check.
8.  Route handlers: perform the requested database operation.
9.  API 404 fallback: handles unmatched API requests after the routes.
10. Error handler: returns JSON errors, including invalid JSON, validation and duplicate records.

## 3. Testing evidence

Actual responses collected using `curl.exe --include` in PowerShell on 7 December 2026. All 17 listed requests returned the expected status.

### Test 1: Registration — POST /api/auth/register

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 166
ETag: W/"a6-klYvU7Ph9TKRxrGh/RBqyzpfZJ4"
Date: Mon, 07 Dec 2026 18:07:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"test20261207200743@example.com","role":"user","createdAt":"2026-12-07T18:07:44.021Z","updatedAt":"2026-12-07T18:07:44.021Z","id":"6b16f5f0b278e67f99cbdad6"}
```

The response contains no password or hash.

### Test 2: Registration with role: admin — POST /api/auth/register

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 171
ETag: W/"ab-jUqMB4roubaeWRNvTpIgRFEIXjE"
Date: Mon, 07 Dec 2026 18:08:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"role-test20261207200743@example.com","role":"user","createdAt":"2026-12-07T18:08:37.315Z","updatedAt":"2026-12-07T18:08:37.315Z","id":"6b16f625b278e67f99cbdad7"}
```

The supplied admin role was ignored.

### Test 3: Duplicate email — POST /api/auth/register

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 28
ETag: W/"1c-kXZjNa8aM+CWPGL2ZO6eFbHWX4c"
Date: Mon, 07 Dec 2026 18:09:06 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Duplicate record"}
```

### Test 4: Invalid email — POST /api/auth/register

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-ZXxU9PuyF+UpUGdndifSZ6AtgHo"
Date: Mon, 07 Dec 2026 18:09:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email format"}
```

### Test 5: Successful login — POST /api/auth/login

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 377
ETag: W/"179-kubHiSiLK8zE5pwqfGOibF7GgkY"
Date: Mon, 07 Dec 2026 18:10:08 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"[REDACTED]","user":{"email":"test20261207200743@example.com","role":"user","createdAt":"2026-12-07T18:07:44.021Z","updatedAt":"2026-12-07T18:07:44.021Z","id":"6b16f5f0b278e67f99cbdad6"}}
```

The token is redacted; headers retain their original values.

### Test 6: Wrong password — POST /api/auth/login

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 18:10:49 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### Test 7: Unknown email — POST /api/auth/login

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 18:11:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### Test 8: Valid token — GET /api/me

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 166
ETag: W/"a6-klYvU7Ph9TKRxrGh/RBqyzpfZJ4"
Date: Mon, 07 Dec 2026 18:11:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"test20261207200743@example.com","role":"user","createdAt":"2026-12-07T18:07:44.021Z","updatedAt":"2026-12-07T18:07:44.021Z","id":"6b16f5f0b278e67f99cbdad6"}
```

### Test 9: Missing token — GET /api/me

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Mon, 07 Dec 2026 18:12:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

### Test 10: Tampered token — GET /api/me

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Mon, 07 Dec 2026 18:12:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

I decoded the payload, changed role to admin, re-encoded it and retained the original signature.

### Test 11: Expired token — GET /api/me

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 24
ETag: W/"18-XPDV80vbMk4yY1/PADG4jYM4rSI"
Date: Mon, 07 Dec 2026 18:13:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Unauthorized"}
```

I generated a signed HS256 token with expiresIn: -1 using the local secret.

### Test 12: Another user’s book — GET /api/books/:id

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 18:14:31 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### Test 13: Supplied owner — POST /api/books

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b16f7a6b278e67f99cbdada
Content-Type: application/json; charset=utf-8
Content-Length: 313
ETag: W/"139-aURGZ4aIeiE4Zcfc7JJd8rADRDk"
Date: Mon, 07 Dec 2026 18:15:02 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16f5f0b278e67f99cbdad6","title":"Owner Manipulation Test","author":{"name":"George Orwell","id":"6b0dbcf335b9606708841401"},"year":2024,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T18:15:02.082Z","updatedAt":"2026-12-07T18:15:02.082Z","id":"6b16f7a6b278e67f99cbdada"}
```

The supplied owner was 6b16f625b278e67f99cbdad7; the returned owner is the authenticated user 6b16f5f0b278e67f99cbdad6.

### Test 14: Normal user — DELETE /api/authors/:id

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-TLNzmZqKxaTuFdX/dVWWPBu44/c"
Date: Mon, 07 Dec 2026 18:15:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden"}
```

### Test 15: Administrator — DELETE /api/authors/:id

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Mon, 07 Dec 2026 18:22:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### Test 16: First account — GET /api/stats

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 76
ETag: W/"4c-k/fDTYNwiLBwuNMwFruaMACsFYk"
Date: Mon, 07 Dec 2026 18:22:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":1,"read":0,"unread":1,"averageRating":null,"byGenre":{"fiction":1}}
```

### Test 17: Second account (administrator) — GET /api/stats

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 65
ETag: W/"41-wWLfxawLM9q6zhCaStDyOgegyxY"
Date: Mon, 07 Dec 2026 18:23:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":0,"read":0,"unread":0,"averageRating":null,"byGenre":{}}
```

The administrator was used because the seeded normal-user login failed. The two accounts returned different statistics.

### Corrected PUT endpoint

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 313
ETag: W/"139-GvWSljCCS1ZTlD6TTOfRhmWdkKc"
Date: Mon, 07 Dec 2026 18:38:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16f5f0b278e67f99cbdad6","title":"Owner Manipulation Test","author":{"name":"George Orwell","id":"6b0dbcf335b9606708841401"},"year":2025,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T18:15:02.082Z","updatedAt":"2026-12-07T18:38:48.413Z","id":"6b16f7a6b278e67f99cbdada"}
```

The updated year is 2025 and the owner remains unchanged.

### MongoDB evidence

I ran `docker exec -it lab9-mongo-1 mongosh` and selected the `readinglist` database.

```javascript
readinglist> db.users.findOne()
{
  _id: ObjectId('6b15b67e196ef9c8721e72a5'),
  email: 'student@example.com',
  passwordHash: '$2b$12$[REDACTED]',
  role: 'user',
  createdAt: ISODate('2026-12-06T19:24:46.820Z'),
  updatedAt: ISODate('2026-12-06T19:24:46.820Z'),
  __v: 0
}
readinglist> db.books.findOne()
{
  _id: ObjectId('6b0dbcf335b9606708841405'),
  title: '1984',
  author: ObjectId('6b0dbcf335b9606708841401'),
  year: 1949,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'dystopia' ],
  __v: 0,
  createdAt: ISODate('2026-11-30T18:14:11.083Z'),
  updatedAt: ISODate('2026-12-07T18:22:10.172Z'),
  owner: ObjectId('6b15b67e196ef9c8721e72a5')
}
```

The user document stores a bcrypt hash (cost 12), not a plain-text password. The book stores owner and author as ObjectId references. The owner matches the user document above.

### Browser preflight evidence

I tested the equivalent preflight in PowerShell:

```powershell
curl.exe --include -X OPTIONS "$base/books" -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization,content-type"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
Access-Control-Expose-Headers: X-Total-Count
Content-Length: 0
Date: Mon, 07 Dec 2026 18:27:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

After restoring the correct middleware order, I repeated the request:

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
Access-Control-Expose-Headers: X-Total-Count
Content-Length: 0
Date: Mon, 07 Dec 2026 18:38:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

The response permits the frontend origin and Authorization and Content-Type headers. In the browser, an OPTIONS request should appear before the protected request in the Network tab; no actual browser Network capture was collected, so this is terminal evidence only.

## 4. Reasoning questions

### 1. Order

CORS needs to run before requireAuth because the browser sends the preflight without a Bearer token. If authentication intercepts that OPTIONS request first, it can reject it with 401 and the browser will not send the actual request. The expected browser result is a CORS failure; the incorrect-order browser output was not collected. After restoring the order, the actual OPTIONS request returned 204.

### 2. Hashing

bcrypt is deliberately slow and uses a salt, unlike a single SHA-256 hash, so password guessing is more expensive. Cost 14 requires roughly 16 times as much hashing work as cost 10, which slows both attackers and legitimate login requests. My measured times were 78.943 ms for cost 10 and 751.541 ms for cost 14, approximately 9.52 times slower in this run.

### 3. Tampering

Changing the role in a JWT payload without signing it again invalidates the signature. The current middleware uses jwt.verify with HS256, so the expected response is 401; jwt.decode would still read the changed payload without verifying it. I changed the role to admin without changing the signature and the actual response was 401 Unauthorized.

### 4. Status codes

401 is appropriate for GET /api/me without a valid token because the user's identity is not verified. 403 is appropriate when an authenticated normal user tries to delete an author because the identity is known but permission is missing. 404 is appropriate when requesting another user's book because revealing that it exists would expose private information; 401 would incorrectly imply missing authentication and 403 would reveal its existence.

### 5. Login messages

The login code returns the same 401 status, Bearer challenge and error message for an unknown email and a wrong password. It also compares the password against a dummy bcrypt hash when no user exists to reduce timing differences. The five wrong-password timings were 295.147, 282.875, 204.973, 199.493 and 246.465 ms (average 245.791 ms), while the unknown-email timings were 202.928, 217.891, 209.490, 272.085 and 249.759 ms (average 230.431 ms). Database lookups and other processing may still produce timing differences that could reveal registered emails.

### 6. Logout

Logout removes the token from localStorage and clears the user state. An old token is expected to remain usable until its expiration because the server does not revoke it; immediate revocation would require a server-side denylist or another revocation mechanism. After the logout step, a previously issued terminal token returned 200 OK from GET /api/me at 18:27:29 GMT; I did not verify that it was the exact browser session token.

### 7. Token storage

The client stores the token in localStorage, which allows malicious JavaScript injected through XSS to read it. An httpOnly cookie would prevent JavaScript from directly reading the token, but automatically sent cookies introduce CSRF risks that require additional protection.

## 5. Self-study notes

-   **bcrypt limit:** bcrypt uses only the first 72 bytes. Registration checks `Buffer.byteLength(password, 'utf8')` and rejects longer passwords; login also rejects them. The hashing cost is 12.
-   **Login timing:** the server creates a dummy hash at startup and uses bcrypt.compare with it when the email is unknown, rather than skipping the comparison.
-   **JWT secret:** Node's crypto.randomBytes generates unpredictable random bytes. The server reads JWT_SECRET from the environment and exits before listening if it is missing or shorter than 32 characters.
-   **jwt.verify:** the middleware restricts verification to HS256. TokenExpiredError and JsonWebTokenError are examples of verification failures; the current catch block returns the same generic 401 for them.
-   **WWW-Authenticate:** the Bearer challenge tells clients which authentication scheme is required. The authentication middleware and invalid-credentials login response set this header on 401 responses.
-   **Expired tokens:** jsonwebtoken supports short expiration durations. The application reads JWT_EXPIRES_IN, defaulting to one hour; I tested expiry by signing a token with expiresIn: -1 and received 401 Unauthorized.
-   **Refresh tokens:** a refresh token can be exchanged for a new short-lived access token without entering credentials again. This is a concept only; the project does not implement refresh tokens.

## 6. Challenges I faced

-   Adding ownership to existing books required migrating records that had no owner.
-   The unique book index needed to include the owner so different users could save the same book.
-   Protected book routes needed to pass the authenticated user when looking up a book.
-   Authentication component code was accidentally placed in the wrong file, causing import problems.
-   Some new authentication files were not included in the original commits and had to be added separately.
