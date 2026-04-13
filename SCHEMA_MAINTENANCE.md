# Schema Management & Validation Guide

## Overview

This project uses **Zod** for comprehensive runtime validation of all data schemas throughout the backend. Zod provides type-safe schema validation that automatically generates TypeScript types and validates data at runtime.

## Architecture

### Layer 1: Schema Definition (`server/schemas/index.ts`)

All data schemas are defined in a single place using Zod's schema builders:

```typescript
// Define schemas
const UserSessionSchema = z.object({ ... })
const PortalBodySchema = z.object({ ... })

// Automatically infer TypeScript types
export type UserSession = z.infer<typeof UserSessionSchema>
export type PortalBody = z.infer<typeof PortalBodySchema>
```

**Benefits:**
- ✅ Single source of truth for data contracts
- ✅ Automatic TypeScript type generation
- ✅ Runtime validation
- ✅ Clear API contracts

### Layer 2: Validation Middleware (`server/middleware/validation.ts`)

Middleware functions automatically validate incoming requests:

```typescript
// Validate request body
validateBody(UsernameChangeRequestSchema)

// Validate query parameters  
validateQuery(QuerySchema)

// Validate URL parameters
validateParams(ParamsSchema)
```

### Layer 3: Route Handlers (`server/routes/`)

Routes use validated data with confidence:

```typescript
router.post(
  "/api/endpoint",
  validateBody(MySchema),  // Automatically validates req.body
  (req, res) => {
    // req.body is now type-safe and validated ✅
    const validated = req.body // type: MySchema
    // No need for manual validation!
  }
)
```

## Schema Categories

### 1. Core Data Schemas
These represent your main business entities:

```typescript
const UserSessionSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(3),
  email: z.string().email(),
  name: z.string().min(1),
  picture: z.string().url().optional(),
})
type UserSession = z.infer<typeof UserSessionSchema>
```

**When to update:** When user profile structure changes

### 2. Input/Request Schemas
Reusable schemas for request bodies:

```typescript
const UsernameChangeRequestSchema = z.object({
  username: z.string().min(3).max(30).regex(/^[a-z0-9_-]+$/),
})
type UsernameChangeRequest = z.infer<typeof UsernameChangeRequestSchema>
```

**When to update:** When API expects different input

### 3. Nested Schemas
Schemas that reference other schemas for reusability:

```typescript
const LinkInputSchema = z.object({ ... })
const PortalCreateSchema = z.object({
  links: z.array(LinkInputSchema).default([]),
})
```

**Benefits:** Changes to LinkInput automatically propagate to all portals

## How to Add a New Schema

### Step 1: Define the Schema

```typescript
// In server/schemas/index.ts
export const MyNewSchema = z.object({
  field1: z.string().min(1, "field1 is required"),
  field2: z.number().positive("Must be positive"),
  field3: z.boolean().optional(),
  nested: z.array(SomeOtherSchema).default([]),
})

export type MyNew = z.infer<typeof MyNewSchema>
```

### Step 2: Use in Validation Middleware

```typescript
// In server/routes/my-route.ts
import { validateBody } from "../middleware/validation"
import { MyNewSchema } from "../schemas"

router.post("/api/my-endpoint", validateBody(MyNewSchema), (req, res) => {
  // req.body is type-safe and validated!
  // No need for manual type guards or validation checks
})
```

### Step 3: TypeScript Handles Everything

```typescript
// req.body has automatic type inference
const data = req.body // type: MyNew
data.field1 // ✅ TypeScript knows this exists and is a string
data.field99 // ❌ TypeScript error: property doesn't exist
```

## How to Update an Existing Schema

### Scenario 1: Add Optional Field

```typescript
// BEFORE
const PortalSchema = z.object({
  username: z.string(),
  portalName: z.string(),
})

// AFTER - Add optional field
const PortalSchema = z.object({
  username: z.string(),
  portalName: z.string(),
  category: z.string().optional(), // ✅ New optional field
})
```

**Impact:** 
- ✅ Existing code still works (optional field)
- ✅ Type automatically includes `category?: string`
- ✅ Validation automatically accepts or ignores this field

### Scenario 2: Make Required Field Optional

```typescript
// BEFORE
email: z.string().email()  // ❌ Required

// AFTER
email: z.string().email().optional()  // ✅ Now optional
```

**Validation errors that will occur:**
- If you send requests with the old required field missing, they'll fail validation
- **Fix in clients:** Update requests to send the field or make it optional in clients

### Scenario 3: Add Validation to Existing Field

```typescript
// BEFORE
username: z.string()

// AFTER - Add validation
username: z.string()
  .min(3, "Username must be 3+ characters")
  .max(30, "Username must be <30 characters")
  .regex(/^[a-z0-9_-]+$/, "Only lowercase, numbers, _, -")
```

**Validation errors that will occur:**
- Old requests that violate new rules will fail validation
- **Response:** 400 error with detailed error messages
- **Client impact:** Clients sending invalid data will get validation errors

### Scenario 4: Change Field Type

```typescript
// BEFORE
port: z.string()

// AFTER  
port: z.number()
```

**BREAKING CHANGE ⚠️:**
All clients sending this field must change from string to number!

## Common Zod Schema Patterns

### String Validation

```typescript
z.string()                 // Any string
z.string().min(3)          // At least 3 chars
z.string().max(100)        // Max 100 chars
z.string().email()         // Valid email
z.string().url()           // Valid URL
z.string().uuid()          // UUID format
z.string().regex(/pattern/) // Custom regex
z.string().optional()      // Can be undefined
z.string().nullable()      // Can be null
z.string().default("hi")   // Default value
```

### Number Validation

```typescript
z.number()                 // Any number
z.number().int()           // Must be integer
z.number().positive()      // > 0
z.number().negative()      // < 0
z.number().min(0)
z.number().max(255)
```

### Array Validation

```typescript
z.array(z.string())        // Array of strings
z.array(LinkSchema)        // Array of Link objects
z.array(...).min(1)        // At least 1 item
z.array(...).max(10)       // Max 10 items
```

### Object Validation

```typescript
z.object({
  name: z.string(),
  age: z.number(),
})

// Partial object (all fields optional)
MySchema.partial()

// Extending schemas
const ExtendedSchema = BaseSchema.extend({
  newField: z.string(),
})
```

### Discriminated Union (One of several schemas)

```typescript
z.discriminatedUnion("type", [
  z.object({ type: z.literal("admin"), role: z.literal("admin") }),
  z.object({ type: z.literal("user"), role: z.literal("user") }),
])
```

## Error Handling

When validation fails, the middleware automatically returns:

```typescript
{
  error: "Validation failed",
  details: {
    fieldName: ["Error message 1", "Error message 2"]
  }
}

// Example response:
{
  error: "Validation failed",
  details: {
    username: ["Username must be at least 3 characters"],
    email: ["Invalid email"]
  }
}
```

## Safe Parsing Pattern

For manual validation (not in middleware):

```typescript
import { safeParse, parse } from "../schemas"

// Safe parse - doesn't throw
const result = safeParse(UserSessionSchema, data)
if (!result.success) {
  console.error(result.error.flatten())
  // Handle error
} else {
  const validated = result.data
  // Use validated data
}

// Direct parse - throws on error
try {
  const validated = parse(UserSessionSchema, data)
} catch (error) {
  console.error("Validation failed", error)
}
```

## Migration Checklist

When updating schemas in production:

- [ ] Update schema definition in `server/schemas/index.ts`
- [ ] Test new schema with `safeParse()` first
- [ ] Update affected routes if needed
- [ ] Update route tests
- [ ] Update API documentation
- [ ] Test new validation rules manually
- [ ] Communicate breaking changes to API clients
- [ ] Gradually roll out (feature flags if possible)
- [ ] Monitor validation error rates after deployment

## Best Practices

### ✅ DO:

1. **Keep schemas in one file** - Single source of truth
2. **Use descriptive error messages** - Help client developers
3. **Use types inferred from schemas** - Avoid duplicating type definitions
4. **Group related schemas together** - Organize by feature
5. **Use `.partial()` for updates** - Allow partial object updates
6. **Use `.optional()` for new fields** - Backward compatibility
7. **Document breaking changes** - Communicate to clients
8. **Use discriminated unions** - For polymorphic types

### ❌ DON'T:

1. **Define types separately** - Let Zod generate them with `z.infer<>`
2. **Skip validation in routes** - Always validate input
3. **Use `any` type** - Use proper Zod schemas
4. **Remove fields from schemas** - Deprecate instead with `.optional()`
5. **Ignore validation errors** - Let middleware handle them
6. **Duplicate schema logic** - Reuse schemas with `.extend()` or `.merge()`
7. **Skip error messages** - Always provide helpful message strings

## Testing Schemas

```typescript
import { UsernameChangeRequestSchema } from "../schemas"

describe("UsernameChangeRequestSchema", () => {
  it("should accept valid username", () => {
    const result = UsernameChangeRequestSchema.safeParse({
      username: "john_doe"
    })
    expect(result.success).toBe(true)
  })

  it("should reject short username", () => {
    const result = UsernameChangeRequestSchema.safeParse({
      username: "ab"  // Too short
    })
    expect(result.success).toBe(false)
    expect(result.error?.flatten().fieldErrors.username).toBeDefined()
  })

  it("should reject invalid characters", () => {
    const result = UsernameChangeRequestSchema.safeParse({
      username: "JOHN_DOE"  // Uppercase not allowed
    })
    expect(result.success).toBe(false)
  })
})
```

## File Structure

```
server/
├── schemas/
│   └── index.ts              # All schema definitions (SINGLE SOURCE OF TRUTH)
├── middleware/
│   └── validation.ts         # Validation middleware (validateBody, etc.)
├── routes/
│   ├── auth.ts              # Uses validation middleware + schemas
│   ├── portal.ts            # Uses validation middleware + schemas
│   └── health.ts
├── services/
│   └── ...
└── types/
    └── index.ts             # DEPRECATED - use schemas instead
```

## Reference: Adding New Endpoint

1. Add schema in `server/schemas/index.ts`:
```typescript
export const MyRequestSchema = z.object({ ... })
export type MyRequest = z.infer<typeof MyRequestSchema>
```

2. Add endpoint in `server/routes/my-route.ts`:
```typescript
router.post(
  "/api/my-endpoint",
  validateBody(MyRequestSchema),
  async (req: Request, res: Response) => {
    const data = req.body // ✅ type-safe, validated
    // Your logic here
  }
)
```

3. That's it! Zod handles:
- ✅ Request validation
- ✅ Type safety
- ✅ Error responses
- ✅ TypeScript intellisense

---

**Last Updated:** April 2026
**Zod Version:** ^3.24.1
**Framework:** Express.js with TypeScript
