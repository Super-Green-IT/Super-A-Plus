import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, createSession, destroySession } from '@/lib/auth/session'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import { writeAuditLog } from '@/lib/audit'
import { readJson } from '@/lib/http/json'

const schema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(12).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes'),
}).strict()

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await readJson(request)
  if (!body.success) return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
  const parsed = schema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid password details' }, { status: 400 })

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { passwordHash: true, authVersion: true, isActive: true },
  })
  if (!profile?.isActive || !(await verifyPassword(parsed.data.currentPassword, profile.passwordHash))) {
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 })
  }
  if (await verifyPassword(parsed.data.newPassword, profile.passwordHash)) {
    return NextResponse.json({ error: 'Choose a password different from your current one' }, { status: 400 })
  }

  const passwordHash = await hashPassword(parsed.data.newPassword)
  const changed = await prisma.$transaction(async (tx) => {
    const result = await tx.userProfile.updateMany({
      where: { id: user.id, authVersion: profile.authVersion, isActive: true },
      data: { passwordHash, authVersion: { increment: 1 } },
    })
    if (result.count !== 1) return false
    await writeAuditLog(tx, {
      userId: user.id,
      action: 'USER_PASSWORD_CHANGED',
      tableName: 'user_profiles',
      recordId: user.id,
    })
    return true
  })
  if (!changed) return NextResponse.json({ error: 'Your account changed. Sign in again and retry.' }, { status: 409 })

  try {
    await createSession(user, profile.authVersion + 1)
  } catch {
    await destroySession()
    return NextResponse.json({ success: true, requiresLogin: true })
  }
  return NextResponse.json({ success: true })
}
