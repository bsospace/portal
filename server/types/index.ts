export type JsonPrimitive = string | number | boolean | null
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue }

export type LinkInput = {
  title: string
  url: string
  description?: string
  icon?: string
}

export type PartialLinkInput = {
  title?: string
  url?: string
  description?: string
  icon?: string
}

export type LinkWithId = PartialLinkInput & {
  _id?: { toString: () => string }
}

export type PortalBody = {
  username?: string
  portalName?: string
  isPrivate?: boolean
  accessKey?: string
  links?: LinkInput[]
}

export type ValidationFieldError = {
  message?: string
}

export type ValidationErrorLike = {
  name?: string
  errors?: Record<string, ValidationFieldError>
}

export type UserSession = {
  id: string
  username: string
  email: string
  name: string
  picture?: string
  hasSetUsername: boolean
  lastUsernameChangeAt?: string
}

export type SignedCookiePayload = {
  value: string
  signature: string
}

export type OAuthCookiePayload = {
  state: string
  verifier: string
}

export type GoogleTokenResponse = {
  id_token?: string
}
