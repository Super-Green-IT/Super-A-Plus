import 'server-only'
import { SignJWT, jwtVerify } from 'jose'

function secretKey() {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be configured with at least 32 characters')
  return new TextEncoder().encode(secret)
}

export function createCredentialSetupToken(userId: string, email: string, authVersion: number) {
  return new SignJWT({ purpose: 'credential-setup', email, authVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secretKey())
}

export async function verifyCredentialSetupToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] })
    if (payload.purpose !== 'credential-setup' || typeof payload.sub !== 'string' || typeof payload.email !== 'string' || typeof payload.authVersion !== 'number') return null
    return { userId: payload.sub, email: payload.email, authVersion: payload.authVersion }
  } catch {
    return null
  }
}
