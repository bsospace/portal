import crypto from "node:crypto"
import { OAuth2Client } from "google-auth-library"
import User from "../../models/User"
import { GOOGLE_CLIENT_ID, PORTAL_ACTIVITY_EXTENSION_MONTHS } from "../config/constants"
import { type GoogleTokenResponse, type OAuthCookiePayload, type UserSession } from "../../schemas"
import { createSignedCookie } from "../utils/cookies"
import { addMonths } from "../utils/string"
import { generateUniqueUsername } from "./userService"
import { extendUserPortals } from "./portalService"

export function generateOAuthState() {
  return {
    state: toBase64Url(crypto.randomBytes(24)),
    verifier: toBase64Url(crypto.randomBytes(32)),
  }
}

export function generateOAuthChallenge(verifier: string) {
  return toBase64Url(crypto.createHash("sha256").update(verifier).digest())
}

function toBase64Url(input: Buffer) {
  return input.toString("base64url")
}

export function buildAuthUrl(clientId: string, redirectUri: string, state: string, challenge: string) {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  authUrl.searchParams.set("client_id", clientId)
  authUrl.searchParams.set("redirect_uri", redirectUri)
  authUrl.searchParams.set("response_type", "code")
  authUrl.searchParams.set("scope", "openid email profile")
  authUrl.searchParams.set("state", state)
  authUrl.searchParams.set("code_challenge", challenge)
  authUrl.searchParams.set("code_challenge_method", "S256")
  authUrl.searchParams.set("access_type", "offline")
  authUrl.searchParams.set("prompt", "select_account")

  return authUrl.toString()
}

export async function exchangeOAuthCode(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string,
  verifier: string,
) {
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  })

  if (!tokenResponse.ok) {
    throw new Error("Failed to exchange OAuth code")
  }

  return (await tokenResponse.json()) as GoogleTokenResponse
}

export async function verifyGoogleToken(idToken: string, clientId: string) {
  const oauthClient = new OAuth2Client(clientId)
  const ticket = await oauthClient.verifyIdToken({
    idToken,
    audience: clientId,
  })

  return ticket.getPayload()
}

export async function getOrCreateUser(googlePayload: any) {
  const now = new Date()
  let user = await User.findOne({ googleId: googlePayload.sub })

  if (!user) {
    const generatedUsername = await generateUniqueUsername(googlePayload.email.split("@")[0])
    user = await User.create({
      googleId: googlePayload.sub,
      email: googlePayload.email,
      name: googlePayload.name,
      picture: googlePayload.picture,
      username: generatedUsername,
      lastUsernameChangeAt: new Date(0),
      lastActiveAt: now,
    })
  } else {
    user.email = googlePayload.email
    user.name = googlePayload.name
    user.picture = googlePayload.picture
    user.lastActiveAt = now
    await user.save()
  }

  return user
}

export function createUserSession(user: any): UserSession {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    picture: user.picture,
    hasSetUsername: user.hasSetUsername,
    lastUsernameChangeAt: user.lastUsernameChangeAt.toISOString(),
  }
}

export async function completeOAuthFlow(user: any): Promise<UserSession> {
  await extendUserPortals(user.id, user.username)

  return createUserSession(user)
}
