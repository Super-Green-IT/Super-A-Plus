import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/auth/password'
import { verifyCredentialSetupToken } from '@/lib/auth/credential-token'
import { readJson } from '@/lib/http/json'

const schema = z.object({ token: z.string().min(1), password: z.string().min(12).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes') }).strict()

export async function POST(request: Request) {
  const body = await readJson(request)
  if (!body.success) return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
  const parsed = schema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid password details' }, { status: 400 })

  const claims = await verifyCredentialSetupToken(parsed.data.token)
  if (!claims) return NextResponse.json({ error: 'This password setup link is invalid or has expired. Ask your administrator for a new one.' }, { status: 400 })
  const passwordHash = await hashPassword(parsed.data.password)
  const result = await prisma.userProfile.updateMany({
    where: { id: claims.userId, email: claims.email, authVersion: claims.authVersion, isActive: true },
    data: { passwordHash, authVersion: { increment: 1 } },
  })
  if (result.count !== 1) return NextResponse.json({ error: 'This password setup link is no longer valid. Ask your administrator for a new one.' }, { status: 400 })
  return NextResponse.json({ success: true })
}
