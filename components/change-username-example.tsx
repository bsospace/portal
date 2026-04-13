"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { UsernameChangeRequestSchema, type UsernameChangeRequest } from "@/schemas"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useState } from "react"

/**
 * Example Component: Using Shared Zod Schemas in Frontend
 *
 * This component demonstrates how to:
 * 1. Import shared schemas from @/schemas
 * 2. Use zodResolver with React Hook Form
 * 3. Get automatic type safety and validation
 * 4. Send validated data to backend API
 */
export function ChangeUsernameExample() {
  const [isLoading, setIsLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")

  // ✅ Using shared schema with React Hook Form
  // Provides:
  // - Automatic validation before submit
  // - Type-safe form data
  // - Error messages from schema
  // - Form state management
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    reset,
  } = useForm<UsernameChangeRequest>({
    resolver: zodResolver(UsernameChangeRequestSchema),
    mode: "onChange", // Validate as user types
  })

  // ✅ Type-safe form submission
  // The 'data' parameter is guaranteed to be UsernameChangeRequest
  // and has been validated by Zod before this function is called
  const onSubmit = async (data: UsernameChangeRequest) => {
    setIsLoading(true)
    setSuccessMessage("")
    setErrorMessage("")

    try {
      // Send validated data to backend
      const response = await fetch("/api/auth/username", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        setErrorMessage(error.error || "Failed to change username")
        return
      }

      setSuccessMessage("Username changed successfully!")
      reset()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "An error occurred"
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto p-4">
      <h2 className="text-2xl font-bold mb-4">Change Username</h2>

      {/* Success Alert */}
      {successMessage && (
        <Alert className="mb-4 bg-green-50 border-green-200">
          <AlertDescription className="text-green-800">
            {successMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <Alert className="mb-4 bg-red-50 border-red-200">
          <AlertDescription className="text-red-800">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* Form with Zod validation */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Username Input */}
        <div>
          <label
            htmlFor="username"
            className="block text-sm font-medium mb-2"
          >
            New Username
          </label>
          <Input
            id="username"
            placeholder="Enter new username"
            // ✅ All validation rules from UsernameChangeRequestSchema
            // - Minimum 3 characters
            // - Maximum 30 characters
            // - Only lowercase, numbers, _, -
            {...register("username")}
            disabled={isLoading}
            aria-invalid={Boolean(errors.username)}
          />

          {/* Show validation error from schema */}
          {errors.username && (
            <p className="text-red-500 text-sm mt-1">
              {errors.username.message}
            </p>
          )}

          {/* Helpful hints matching schema requirements */}
          <p className="text-gray-500 text-xs mt-2">
            3-30 characters, lowercase letters, numbers, underscore, and hyphen
            only
          </p>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={!isValid || isLoading}
          className="w-full"
        >
          {isLoading ? "Changing..." : "Change Username"}
        </Button>
      </form>

      {/* Info Box: What's Happening */}
      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded">
        <h3 className="font-semibold text-sm mb-2">How This Works:</h3>
        <ul className="text-xs space-y-1 text-gray-700">
          <li>✅ Schema defines validation rules</li>
          <li>✅ zodResolver applies them automatically</li>
          <li>✅ Validation happens as you type</li>
          <li>✅ Only valid data is sent to server</li>
          <li>✅ Backend validates again (defense in depth)</li>
          <li>✅ Same schema = consistent validation</li>
        </ul>
      </div>
    </div>
  )
}

/**
 * COMPARISON: Manual Validation vs Shared Schemas
 *
 * ❌ WITHOUT Shared Schemas:
 * - Define ValidationRules component
 * - Define UsernameChangeRequest type in frontend
 * - Define UsernameChangeRequestSchema in backend
 * - Manually sync validation rules
 * - Risk of inconsistencies
 * - More code to maintain
 *
 * ✅ WITH Shared Schemas:
 * - Define UsernameChangeRequestSchema once in /schemas
 * - Frontend imports and uses with zodResolver
 * - Backend imports and uses with validateBody middleware
 * - Same rules everywhere automatically
 * - Type safety across the stack
 * - Single source of truth
 */
