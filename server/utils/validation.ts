import { type ValidationErrorLike } from "../../schemas"

export function getValidationErrorMessages(error: ValidationErrorLike) {
  if (error.name !== "ValidationError" || !error.errors) {
    return null
  }

  return Object.values(error.errors)
    .map((fieldError) => fieldError.message)
    .filter((message): message is string => Boolean(message))
}

export function normalizeLinks(links: any[] | undefined) {
  if (!links) {
    return []
  }

  return links.map((link) => ({
    title: link.title,
    url: link.url,
    description: link.description || undefined,
    icon: link.icon || undefined,
  }))
}
