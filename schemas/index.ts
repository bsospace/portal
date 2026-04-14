import { z } from "zod"

/**
 * SHARED SCHEMAS
 * 
 * These schemas are used by both frontend and backend.
 * They provide:
 * - Runtime validation (backend)
 * - Type safety (both frontend and backend)
 * - Form validation (frontend with React Hook Form)
 * 
 * Keep these in sync with your MongoDB models!
 */

// ============================================================================
// AUTH SCHEMAS
// ============================================================================

export const UserSessionSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email"),
  name: z.string().min(1, "Name is required"),
  picture: z.string().url("Invalid picture URL").optional(),
  hasSetUsername: z.boolean().default(false),
  lastUsernameChangeAt: z.string().datetime().optional(),
})

export type UserSession = z.infer<typeof UserSessionSchema>

export const UserInputSchema = z.object({
  googleId: z.string(),
  email: z.string().email(),
  name: z.string(),
  picture: z.string().url().optional(),
  username: z.string().min(3).max(30),
  lastUsernameChangeAt: z.date(),
  lastActiveAt: z.date(),
})

export type UserInput = z.infer<typeof UserInputSchema>

// ============================================================================
// LINK SCHEMAS
// ============================================================================

export const LinkInputSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  url: z.string().url("Invalid URL"),
  description: z.string().max(500, "Description too long").optional(),
  icon: z.string().optional(),
})

export type LinkInput = z.infer<typeof LinkInputSchema>

export const PartialLinkInputSchema = LinkInputSchema.partial()

export type PartialLinkInput = z.infer<typeof PartialLinkInputSchema>

export const LinkWithIdSchema = PartialLinkInputSchema.extend({
  _id: z
    .object({
      toString: z.function().returns(z.string()),
    })
    .optional(),
})

export type LinkWithId = z.infer<typeof LinkWithIdSchema>

export const BlockTypeSchema = z.enum(["link", "text", "image", "sticker", "embed", "divider", "header"])

export const BlockContentSchema = z.object({
  title: z.string().max(200).optional(),
  url: z.string().url().optional(),
  icon: z.string().optional(),
  description: z.string().max(500).optional(),
  markdown: z.string().max(10000).optional(),
  imageUrl: z.string().url().optional(),
  caption: z.string().max(500).optional(),
  emoji: z.string().max(32).optional(),
  size: z.enum(["sm", "md", "lg"]).optional(),
  embedUrl: z.string().url().optional(),
  embedType: z.enum(["youtube", "spotify", "twitter"]).optional(),
  heading: z.string().max(200).optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
})

export const BlockStyleSchema = z.object({
  backgroundColor: z.string().max(64).optional(),
  textColor: z.string().max(64).optional(),
  width: z.enum(["full", "half", "third"]).optional(),
  alignment: z.enum(["left", "center", "right"]).optional(),
})

export const BlockInputSchema = z.object({
  id: z.string().min(1).max(100),
  type: BlockTypeSchema,
  order: z.number().int().min(0).max(100000),
  content: BlockContentSchema,
  style: BlockStyleSchema.optional(),
})

export type BlockInput = z.infer<typeof BlockInputSchema>

export const PortalThemeSchema = z.object({
  preset: z.string().max(50).optional(),
  colors: z
    .object({
      primary: z.string().max(32),
      secondary: z.string().max(32),
      background: z.string().max(32),
      text: z.string().max(32),
      accent: z.string().max(32),
    })
    .optional(),
  layout: z.enum(["grid", "list"]).optional(),
})

export type PortalTheme = z.infer<typeof PortalThemeSchema>

// ============================================================================
// PORTAL SCHEMAS
// ============================================================================

export const PortalBodySchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username too long")
    .optional(),
  portalName: z
    .string()
    .min(1, "Portal name is required")
    .max(100, "Portal name too long")
    .optional(),
  isPrivate: z.boolean().optional(),
  accessKey: z.string().max(100).optional(),
  links: z.array(LinkInputSchema).max(100, "Maximum 100 links allowed").optional(),
  blocks: z.array(BlockInputSchema).max(300, "Maximum 300 blocks allowed").optional(),
  theme: PortalThemeSchema.optional(),
})

export type PortalBody = z.infer<typeof PortalBodySchema>

export const PortalCreateSchema = z.object({
  username: z.string().min(3).max(30, "Username too long"),
  portalName: z.string().min(1).max(100),
  isPrivate: z.boolean().default(false),
  accessKey: z.string().max(100).optional(),
  links: z.array(LinkInputSchema).max(100, "Maximum 100 links allowed").default([]),
  blocks: z.array(BlockInputSchema).max(300, "Maximum 300 blocks allowed").optional(),
  theme: PortalThemeSchema.optional(),
})

export type PortalCreate = z.infer<typeof PortalCreateSchema>

export const PortalUpdateSchema = z.object({
  isPrivate: z.boolean().optional(),
  accessKey: z.string().max(100).optional(),
  links: z.array(LinkInputSchema).max(100, "Maximum 100 links allowed").optional(),
  blocks: z.array(BlockInputSchema).max(300, "Maximum 300 blocks allowed").optional(),
  theme: PortalThemeSchema.optional(),
})

export type PortalUpdate = z.infer<typeof PortalUpdateSchema>

export const PortalDetailSchema = z.object({
  username: z.string(),
  portalName: z.string(),
  isPrivate: z.boolean(),
  accessKey: z.string().optional(),
  links: z.array(LinkInputSchema),
  blocks: z.array(BlockInputSchema).optional(),
  theme: PortalThemeSchema.optional(),
  lastAccessedAt: z.date(),
  expiresAt: z.date(),
  createdAt: z.date(),
})

export type PortalDetail = z.infer<typeof PortalDetailSchema>

// ============================================================================
// OAUTH SCHEMAS
// ============================================================================

export const SignedCookiePayloadSchema = z.object({
  value: z.string(),
  signature: z.string(),
})

export type SignedCookiePayload = z.infer<typeof SignedCookiePayloadSchema>

export const OAuthCookiePayloadSchema = z.object({
  state: z.string(),
  verifier: z.string(),
})

export type OAuthCookiePayload = z.infer<typeof OAuthCookiePayloadSchema>

export const GoogleTokenResponseSchema = z.object({
  id_token: z.string().optional(),
})

export type GoogleTokenResponse = z.infer<typeof GoogleTokenResponseSchema>

// ============================================================================
// REQUEST/RESPONSE SCHEMAS
// ============================================================================

export const UsernameChangeRequestSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username too long")
    .regex(/^[a-z0-9_-]+$/, "Username can only contain lowercase letters, numbers, underscore, and hyphen"),
})

export type UsernameChangeRequest = z.infer<typeof UsernameChangeRequestSchema>

export const LinkMutationRequestSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  url: z.string().url().optional(),
  description: z.string().max(500).optional(),
  icon: z.string().optional(),
})

export type LinkMutationRequest = z.infer<typeof LinkMutationRequestSchema>

// ============================================================================
// UTILITY SCHEMAS & TYPES
// ============================================================================

export const JsonPrimitiveSchema: z.ZodType<string | number | boolean | null> = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
])

export const JsonValueSchema: z.ZodType<any> = z.lazy(() =>
  z.union([JsonPrimitiveSchema, z.array(JsonValueSchema), z.record(JsonValueSchema)]),
)

export type JsonValue = z.infer<typeof JsonValueSchema>

// Validation error types (used for internal error handling)
export type ValidationFieldError = {
  message?: string
}

export type ValidationErrorLike = {
  name?: string
  errors?: Record<string, ValidationFieldError>
}

// ============================================================================
// HELPER FUNCTION FOR SAFE PARSING
// ============================================================================

/**
 * Safe parse wrapper that provides consistent error handling
 * Returns { success: boolean, data?: T, error?: ZodError }
 */
export function safeParse<T>(schema: z.ZodSchema<T>, data: unknown) {
  const result = schema.safeParse(data)
  return result
}

/**
 * Parse with automatic error throwing (use when you want to throw on invalid data)
 */
export function parse<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data)
}
