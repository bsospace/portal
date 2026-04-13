import { type Request, type Response, type NextFunction } from "express"
import { type ZodSchema } from "zod"

/**
 * Middleware factory to validate request body against a Zod schema
 * Returns 400 with detailed validation errors if validation fails
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body)

    if (!result.success) {
      const errors = result.error.flatten()
      res.status(400).json({
        error: "Validation failed",
        details: errors.fieldErrors,
      })
      return
    }

    // Attach validated data to request for use in route handler
    req.body = result.data
    next()
  }
}

/**
 * Middleware factory to validate request query parameters against a Zod schema
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query)

    if (!result.success) {
      const errors = result.error.flatten()
      res.status(400).json({
        error: "Invalid query parameters",
        details: errors.fieldErrors,
      })
      return
    }

    // Attach validated query to request
    req.query = result.data as any
    next()
  }
}

/**
 * Middleware factory to validate request params against a Zod schema
 */
export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params)

    if (!result.success) {
      const errors = result.error.flatten()
      res.status(400).json({
        error: "Invalid URL parameters",
        details: errors.fieldErrors,
      })
      return
    }

    req.params = result.data as any
    next()
  }
}
