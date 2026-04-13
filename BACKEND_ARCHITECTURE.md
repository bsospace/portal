# Backend Architecture Guide

## Overview

The Portal backend has been restructured into a modular, scalable architecture following Express.js and Node.js best practices. This makes the codebase easier to maintain, test, and extend.

## Directory Structure

```
server/
├── config/
│   └── constants.ts          # All environment variables and constants
├── types/
│   └── index.ts              # TypeScript types and interfaces
├── middleware/
│   └── auth.ts               # Authentication middleware
├── utils/
│   ├── cookies.ts            # Cookie creation, verification, session management
│   ├── validation.ts         # Form validation and normalization
│   └── string.ts             # String utilities (sanitization, encoding, hashing)
├── services/
│   ├── authService.ts        # OAuth flow, token verification, user session
│   ├── portalService.ts      # Portal CRUD, expiry extension, filtering
│   ├── userService.ts        # User creation, username generation
│   ├── cacheService.ts       # Redis cache operations (wrapper)
│   └── cronService.ts        # Scheduled jobs (daily cleanup, etc.)
├── routes/
│   ├── auth.ts               # Authentication endpoints
│   ├── portal.ts             # Portal CRUD endpoints
│   └── health.ts             # Health check endpoint
├── index.ts                  # App setup and server startup
└── redis.ts                  # Redis connection (existing)
```

## Key Concepts

### 1. Config Layer (`config/constants.ts`)

Centralized configuration management. All constants, environment variables, and configuration values go here:

- OAuth credentials
- Cache TTL values
- Cookie settings
- Portal activity extension duration
- Username change cooldown
- Timezone for cron jobs

```typescript
// Usage
import { PORTAL_ACTIVITY_EXTENSION_MONTHS, SESSION_MAX_AGE_SECONDS } from "./config/constants"
```

**Why**: Easier to change settings without touching business logic. Single source of truth.

### 2. Types Layer (`types/index.ts`)

All TypeScript types and interfaces. Keeps types organized and separate from logic:

- `UserSession` - Authenticated user data
- `PortalBody` - Portal creation/update request
- `LinkInput` - Link data
- `OAuthCookiePayload` - OAuth state/verifier
- `GoogleTokenResponse` - OAuth token response

```typescript
// Usage
import { type UserSession, type PortalBody } from "../types"
```

**Why**: Single location for type definitions. Easy to review and maintain data contracts.

### 3. Utils Layer (`utils/`)

Pure utility functions with no side effects or dependencies:

- **cookies.ts**: Cookie signing/verification, session extraction
- **validation.ts**: Data validation, normalization
- **string.ts**: String manipulation, sanitization, hashing

```typescript
// Usage
import { getSessionUser, createSignedCookie } from "../utils/cookies"
import { normalizeLinks } from "../utils/validation"
import { sanitizeUsername, addMonths } from "../utils/string"
```

**Why**: Reusable functions. Easy to test. Clear separation of concerns.

### 4. Services Layer (`services/`)

Business logic orchestration. Services handle the "how" - they use utils and interact with models:

- **authService.ts**:
  - OAuth token generation (`generateOAuthState()`)
  - Token verification (`verifyGoogleToken()`)
  - User creation/login (`getOrCreateUser()`)
  - Session creation (`createUserSession()`)

- **portalService.ts**:
  - Portal CRUD operations
  - Lifetime extension logic
  - Expiration filter building
  - Cascade deletion

- **userService.ts**:
  - Username generation with uniqueness
  - User activity tracking

- **cacheService.ts**:
  - Cache key generation
  - Cache wrapper functions for better readability

- **cronService.ts**:
  - Job initialization
  - Scheduled tasks setup

```typescript
// Usage
import { getOrCreateUser, completeOAuthFlow } from "../services/authService"
import { extendPortalLifetime, buildActivePortalFilter } from "../services/portalService"
```

**Why**: Centralized business logic. Easier to test. Easy to reuse logic across different endpoints.

### 5. Middleware Layer (`middleware/`)

Request/response interceptors:

- **auth.ts**: Authentication checks, user extraction

```typescript
import { requireAuthenticated } from "../middleware/auth"

// Usage in routes:
const authUser = requireAuthenticated(req, res)
if (!authUser) return  // Automatically responded with 401
```

**Why**: Reusable, consistent authentication logic. DRY principle.

### 6. Routes Layer (`routes/`)

Endpoint definitions and HTTP request handling:

- **auth.ts**: Google OAuth, username change, me endpoint, logout
- **portal.ts**: CRUD endpoints for portals and links
- **health.ts**: Status check

```typescript
export function setupAuthRoutes(router: Router) {
  router.get("/api/auth/google/start", ...)
  router.get("/api/auth/google/callback", ...)
  // ...
}
```

**Why**: Clear endpoint separation. Routes are thin, delegating to services. Easy to test endpoints independently.

### 7. Index Entry Point (`index.ts`)

Minimal server setup:

1. Express app configuration
2. Middleware setup
3. Route registration
4. Static file serving
5. Cron job initialization
6. Server startup

```typescript
const app = express()
app.use(helmet())
app.use(compression())

setupHealthRoute(app)
setupAuthRoutes(app)
setupPortalRoutes(app)

initializeCronJobs()

app.listen(PORT, ...)
```

**Why**: Clear, readable setup. Easy to onboard new developers. No hidden logic.

## Data Flow Example

### Request: Create a new portal

1. Incoming request → `POST /api/portals`
2. **Route handler** (`portal.ts`):
   - Calls `requireAuthenticated()` from middleware
   - Validates request body
   - Calls `norma lizeLinks()` from utils for data preparation
3. **Service** (`portalService.ts`):
   - Not called directly in this case (simple CRUD), but could be for complex operations
4. **Model** (Mongoose):
   - `Portal.create()` - database operation
5. **Cache** (`cacheService.ts`):
   - `invalidatePortalCache()` - bust related caches
6. Response sent back

### Diagram

```
HTTP Request
    ↓
Route Handler (routes/portal.ts)
    ├→ Middleware (requireAuthenticated)
    ├→ Utils (normalizeLinks)
    ├→ Model (Portal.create)
    ├→ Service (invalidatePortalCache)
    ↓
HTTP Response
```

## Adding a New Feature

Example: Add a "star portal" endpoint

1. **Add type** in `types/index.ts`:
   ```typescript
   type StarPortalRequest = {
     username: string
     portalName: string
   }
   ```

2. **Add service** in `services/portalService.ts`:
   ```typescript
   export async function starPortal(userId: string, portalId: string) {
     // Business logic here
   }
   ```

3. **Add route** in `routes/portal.ts`:
   ```typescript
   router.post("/api/portals/:username/:portalName/star", async (req, res) => {
     const authUser = requireAuthenticated(req, res)
     if (!authUser) return

     const portal = await Portal.findOne(...)
     await starPortal(authUser.id, portal.id)
     res.json(portal)
   })
   ```

4. **If needed, add util** in `utils/`:
   ```typescript
   // If star logic requires string manipulation, sanitization, etc.
   ```

## Testing Strategy

With modular architecture, testing becomes straightforward:

1. **Unit test utils** - Pure functions, easy to test
   ```typescript
   describe("sanitizeUsername", () => {
     it("should lowercase and remove special chars", () => {
       expect(sanitizeUsername("User@123")).toBe("user123")
     })
   })
   ```

2. **Unit test services** - Mock models, test logic
   ```typescript
   describe("extendPortalLifetime", () => {
     it("should extend expiry by 6 months", () => {
       // Mock Portal.updateOne
       // Call service
       // Verify update called correctly
     })
   })
   ```

3. **Integration test routes** - Mock/use test database
   ```typescript
   describe("POST /api/portals", () => {
     it("should create portal and invalidate cache", () => {
       // Call endpoint
       // Verify portal created
       // Verify cache invalidated
     })
   })
   ```

## Benefits of This Architecture

✅ **Maintainability**: Clear separation of concerns  
✅ **Scalability**: Easy to add new features without affecting existing code  
✅ **Testability**: Pure functions and services are easy to unit test  
✅ **Reusability**: Services can be used by multiple endpoints  
✅ **Readability**: New developers can quickly understand the codebase  
✅ **Debugging**: Stack traces clearly show which layer failed  
✅ **Performance**: Middleware and services can be optimized independently  

## Next Steps (Optional Optimizations)

1. **Error handling middleware**: Centralize error responses
2. **Logger service**: Structured logging across all layers
3. **Validator middleware**: Automatic request validation
4. **Rate limiter**: Prevent abuse
5. **Prometheus metrics**: Monitor endpoint performance
6. **Request ID tracking**: Trace requests across services

---

**Last Updated**: April 2026  
**Architecture Pattern**: Layered Architecture with Clear Separation of Concerns
