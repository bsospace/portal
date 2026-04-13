# Shared Schemas & Types - Full Stack Guide

## Overview

This project uses **shared Zod schemas** at the **root `/schemas` folder** that both frontend and backend can use. This ensures:

- ✅ **Single source of truth** for data contracts
- ✅ **Type consistency** across frontend and backend
- ✅ **Automatic TypeScript types** from schemas
- ✅ **Runtime validation** on both client and server
- ✅ **Easy maintenance** - update once, use everywhere

## Project Structure

```
/
├── schemas/                    # 📦 SHARED - Used by both frontend & backend
│   └── index.ts               # All Zod schemas and types
├── server/                    # Backend
│   ├── routes/                # Express routes
│   ├── middleware/
│   │   └── validation.ts      # Uses schemas for request validation
│   ├── services/              # Business logic
│   └── ...
├── app/                       # Frontend (Next.js)
│   ├── components/
│   ├── hooks/
│   └── lib/
├── components/                # Shared React components
└── lib/                       # Shared utilities
```

## Using Schemas in Backend

### 1. Request Validation (Express Routes)

**Location:** `/server/routes/*.ts`

```typescript
import { validateBody } from "../middleware/validation"
import { PortalCreateSchema, type PortalCreate } from "../../schemas"

router.post("/api/portals", 
  validateBody(PortalCreateSchema),  // ✅ Applies validation
  async (req: Request, res: Response) => {
    // req.body is automatically type-safe and validated
    const data = req.body                    // type: PortalCreate
    const { username, portalName, links } = data

    // No manual validation needed - Zod does it all!
    res.json({ success: true })
  }
)
```

### 2. Type Imports Only

**Location:** `/server/utils/*.ts`, `/server/services/*.ts`

```typescript
import { type UserSession, type LinkInput } from "../../schemas"

export function processUserPortal(user: UserSession, links: LinkInput[]) {
  // Use types from schemas
  console.log(`Creating portal for ${user.username}`)
}
```

### 3. Manual Validation (When Needed)

```typescript
import { safeParse, parse, PortalCreateSchema } from "../../schemas"

// Safe parse - doesn't throw
const result = safeParse(PortalCreateSchema, data)
if (!result.success) {
  console.error(result.error.flatten())
} else {
  const validated = result.data
}

// Direct parse - throws on error
try {
  const validated = parse(PortalCreateSchema, data)
} catch (error) {
  console.error("Validation failed", error)
}
```

## Using Schemas in Frontend

### 1. Form Validation with React Hook Form

**Location:** `/components/*.tsx`

```typescript
"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { PortalCreateSchema, type PortalCreate } from "@/schemas"

export function CreatePortalForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PortalCreate>({
    resolver: zodResolver(PortalCreateSchema),
    defaultValues: {
      isPrivate: false,
      links: [],
    },
  })

  const onSubmit = async (data: PortalCreate) => {
    // data is fully validated and typed ✅
    const response = await fetch("/api/portals", {
      method: "POST",
      body: JSON.stringify(data),
    })
    // ...
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register("username")} />
      {errors.username && <span>{errors.username.message}</span>}

      <input {...register("portalName")} />
      {errors.portalName && <span>{errors.portalName.message}</span>}

      <button type="submit">Create Portal</button>
    </form>
  )
}
```

### 2. Type-Safe API Calls

```typescript
import { type PortalCreate } from "@/schemas"

async function createPortal(data: PortalCreate) {
  const response = await fetch("/api/portals", {
    method: "POST",
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
  })

  if (!response.ok) {
    throw new Error("Failed to create portal")
  }

  return response.json()
}
```

### 3. Client-Side Validation

```typescript
"use client"

import { UsernameChangeRequestSchema, safeParse } from "@/schemas"

export function ChangeUsernameForm() {
  const handleChange = async (newUsername: string) => {
    // Validate before sending
    const result = safeParse(UsernameChangeRequestSchema, { username: newUsername })

    if (!result.success) {
      console.error("Invalid username:", result.error.flatten())
      return
    }

    // Send validated data to server
    const response = await fetch("/api/auth/username", {
      method: "PATCH",
      body: JSON.stringify(result.data),
    })
    // ...
  }

  return (
    <input
      onChange={(e) => handleChange(e.target.value)}
      placeholder="Enter new username"
    />
  )
}
```

## Schema Categories

### Auth Schemas
- `UserSessionSchema` - Current logged-in user
- `UserInputSchema` - User data from database
- `UsernameChangeRequestSchema` - Change username API request
- `OAuthCookiePayloadSchema` - OAuth flow data

### Link Schemas
- `LinkInputSchema` - Link with required fields
- `PartialLinkInputSchema` - Link with all optional fields (for updates)
- `LinkWithIdSchema` - Link with MongoDB _id

### Portal Schemas
- `PortalBodySchema` - Partial portal for updates
- `PortalCreateSchema` - Complete portal creation request
- `PortalUpdateSchema` - Portal update request
- `PortalDetailSchema` - Full portal response

### Request/Response Schemas
- `UsernameChangeRequestSchema` - Change username request
- `LinkMutationRequestSchema` - Link create/update request

## Common Import Patterns

### Backend Imports

```typescript
// Routes - import both schema and type
import { PortalCreateSchema, type PortalCreate } from "../../schemas"
import { validateBody } from "../middleware/validation"

// Services/Utils - import types only
import type { UserSession, LinkInput } from "../../schemas"

// Manual validation - import helpers
import { safeParse, parse } from "../../schemas"
```

### Frontend Imports

```typescript
// Forms - import schema and type
import { PortalCreateSchema, type PortalCreate } from "@/schemas"
import { zodResolver } from "@hookform/resolvers/zod"

// Type-safe functions - import types only
import type { UserSession, LinkInput } from "@/schemas"

// Client validation - import helpers
import { safeParse, PortalCreateSchema } from "@/schemas"
```

## Adding New Schemas

### Step 1: Define Schema (Shared)

```typescript
// /schemas/index.ts
export const BlogPostSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  published: z.boolean().default(false),
})

export type BlogPost = z.infer<typeof BlogPostSchema>
```

### Step 2: Backend Route

```typescript
// /server/routes/blog.ts
import { validateBody } from "../middleware/validation"
import { BlogPostSchema, type BlogPost } from "../../schemas"

router.post("/api/blog", validateBody(BlogPostSchema), async (req, res) => {
  const post = req.body // type: BlogPost
  // ... create post
})
```

### Step 3: Frontend Form

```typescript
// /components/create-blog-form.tsx
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { BlogPostSchema, type BlogPost } from "@/schemas"

export function CreateBlogForm() {
  const form = useForm<BlogPost>({
    resolver: zodResolver(BlogPostSchema),
  })

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* form fields */}
    </form>
  )
}
```

## Benefits of Shared Schemas

| Feature | Benefit |
|---------|---------|
| **Single Definition** | Update schema once, works everywhere |
| **Type Safety** | Full TypeScript support on both sides |
| **Validation** | Same rules frontend & backend (no sync issues) |
| **Consistency** | API contract enforced at compile time |
| **DRY** | No duplicating types or validation logic |
| **Easy Testing** | Can test schemas in isolation |
| **Documentation** | Types serve as API documentation |

## Migration Path

If you have separate frontend types and backend schemas:

1. **Check `/schemas/index.ts`** - move all shared type definitions there
2. **Update backend imports** - change from `../types` to `../../schemas`
3. **Update frontend imports** - change from local types to `@/schemas`
4. **Add React Hook Form resolvers** - use `zodResolver` for forms
5. **Remove duplicate type files** - delete old type definitions

## Best Practices

### ✅ DO:

1. **Keep schemas in `/schemas/index.ts`** - single place for all data contracts
2. **Import types from schemas** - use `z.infer<>` for type generation
3. **Use validation middleware** in Express routes
4. **Use `zodResolver` in React forms**
5. **Share error messages** from the schema validator
6. **Document breaking changes** when updating schemas

### ❌ DON'T:

1. **Define types separately** - always use `z.infer<typeof Schema>`
2. **Skip frontend validation** - validate before sending to server
3. **Create duplicate schemas** - reuse and extend existing ones
4. **Ignore backend validation** - always validate server-side
5. **Use `any` types** - replace with proper schemas
6. **Commit breaking changes** - deprecate old fields first

## File Structure Reference

```
/schemas/
├── index.ts                  # All Zod schemas and inferred types

/server/
├── routes/                   # Import PortalCreateSchema, validateBody
│   ├── auth.ts              # Uses: UsernameChangeRequestSchema
│   ├── portal.ts            # Uses: PortalCreateSchema, LinkMutationRequestSchema
│   └── ...
├── middleware/
│   └── validation.ts        # validateBody(), validateQuery(), validateParams()
├── services/                # Import types only (no schemas)
└── ...

/components/                 # Import schemas and zodResolver
├── create-portal-form.tsx  # Uses: PortalCreateSchema, zodResolver
├── change-username.tsx     # Uses: UsernameChangeRequestSchema
└── ...

/app/
└── /* Frontend pages and layouts */
```

## Testing Schemas

```typescript
import { PortalCreateSchema } from "@/schemas"

describe("PortalCreateSchema", () => {
  it("should validate correct portal", () => {
    const data = {
      username: "john",
      portalName: "My Portal",
      isPrivate: false,
      links: [],
    }
    const result = PortalCreateSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it("should reject missing username", () => {
    const result = PortalCreateSchema.safeParse({
      portalName: "My Portal",
    })
    expect(result.success).toBe(false)
    expect(result.error?.flatten().fieldErrors.username).toBeDefined()
  })
})
```

## Environment Setup

### Install Dependencies (Already Done ✅)

```bash
pnpm add zod
pnpm add -D @hookform/resolvers  # For React forms
```

### TypeScript Configuration

Ensure `tsconfig.json` has correct paths:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"]  // Allows @/schemas imports in frontend
    }
  }
}
```

## Quick Reference: Import Schemas

| Use Case | Import | Example |
|----------|--------|---------|
| **Backend route validation** | `import { PortalCreateSchema, validateBody } from ...` | `validateBody(PortalCreateSchema)` |
| **Backend types only** | `import type { PortalCreate } from ...` | `const data: PortalCreate = ...` |
| **Frontend form** | `import { PortalCreateSchema, type PortalCreate } from ...` | `zodResolver(PortalCreateSchema)` |
| **Frontend types only** | `import type { PortalCreate } from ...` | `function save(data: PortalCreate) {...}` |
| **Manual validation** | `import { safeParse, parse } from ...` | `safeParse(Schema, data)` |

---

**Last Updated:** April 2026  
**Location:** `/schemas/index.ts` (shared)  
**Zod Version:** ^3.24.1  
**Framework:** Next.js + Express.js with TypeScript
