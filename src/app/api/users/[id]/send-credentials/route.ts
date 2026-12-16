import { NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { authorizeApi } from '@/lib/auth/api'
import { writeAuditLog } from '@/lib/audit'
import { sendHtmlEmail } from '@/lib/email/smtp'
import { hashPassword } from '@/lib/auth/password'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi('team:manage')
  if (!auth.user) return auth.response

  const { id } = await params
  const employee = await prisma.userProfile.findFirst({
    where: { id, ...(auth.user.role === 'ADMIN' ? {} : { branchId: auth.user.branchId }) },
    select: { id: true, email: true, fullName: true, role: true, branchId: true, isActive: true, authVersion: true, passwordHash: true, branch: { select: { name: true } } },
  })
  if (!employee) return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
  if (!employee.isActive) return NextResponse.json({ error: 'Activate this employee before sending account setup email' }, { status: 400 })

  const emailUser = process.env.EMAIL_USER
  const emailPass = process.env.EMAIL_PASS
  const emailPort = Number(process.env.EMAIL_PORT || 465)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  if (!emailUser || !emailPass || !Number.isInteger(emailPort) || emailPort < 1 || emailPort > 65535 || !appUrl) {
    return NextResponse.json({ error: 'Email is not configured. Set EMAIL_USER, EMAIL_PASS, EMAIL_PORT, and NEXT_PUBLIC_APP_URL.' }, { status: 503 })
  }

  let temporaryPasswordHash = ''
  try {
    const temporaryPassword = randomBytes(8).toString('base64url').slice(0, 10)
    temporaryPasswordHash = await hashPassword(temporaryPassword)
    const changed = await prisma.userProfile.updateMany({
      where: { id: employee.id, email: employee.email, authVersion: employee.authVersion, isActive: true },
      data: { passwordHash: temporaryPasswordHash, authVersion: { increment: 1 } },
    })
    if (changed.count !== 1) return NextResponse.json({ error: 'Employee credentials changed. Refresh the employee list and try again.' }, { status: 409 })

    const role = employee.role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
    const branchText = employee.branch ? ` at ${escapeHtml(employee.branch.name)}` : ''
    const html = `<!doctype html><html lang="en"><body style="margin:0;padding:32px 12px;background:#eef1ec;font-family:Arial,sans-serif;color:#26352b"><table role="presentation" style="max-width:600px;margin:auto;background:#fff;border-radius:10px;overflow:hidden" width="100%"><tr><td style="padding:24px 32px;background:#14412a;color:#fff"><strong style="font-family:Georgia,serif;font-size:22px">Super A Plus</strong><br><span style="color:#b9d3c2">Micro Credit</span></td></tr><tr><td style="height:4px;background:#e3b64d"></td></tr><tr><td style="padding:36px 32px"><h1 style="font-family:Georgia,serif;color:#16231b;font-size:26px">Your account is ready, ${escapeHtml(employee.fullName.split(' ')[0] || employee.fullName)}</h1><p>Hello ${escapeHtml(employee.fullName)},</p><p>An account has been created for you on the Super A Plus Micro Credit management system with the <strong>${role}</strong> role${branchText}. Use the details below to sign in.</p><p style="padding:20px;background:#f4f7f3;border:1px solid #dbe4dc;border-radius:8px"><strong>Sign-in page</strong><br><a href="${escapeHtml(appUrl)}" style="color:#1f6b3a">${escapeHtml(appUrl)}</a><br><br><strong>Username</strong><br>${escapeHtml(employee.email)}<br><br><strong>Initial password</strong><br><span style="font-family:monospace;font-size:17px;font-weight:bold">${escapeHtml(temporaryPassword)}</span></p><p>After signing in, you can change your password from the profile menu. Do not share your password with anyone.</p><p>If you were not expecting this email or cannot sign in, contact your administrator.</p><p>Regards,<br><strong>Super A Plus Micro Credit</strong></p></td></tr><tr><td style="padding:20px 32px;background:#e4eae5;color:#5d6d63;font-size:12px">Automated message from the Super A Plus Micro Credit management system. Please do not reply.</td></tr></table></body></html>`
    await sendHtmlEmail({ to: employee.email, subject: 'Your Super A Plus Micro Credit account is ready', html })

    try {
      await prisma.$transaction(async (tx) => {
        await writeAuditLog(tx, { userId: auth.user.id, action: 'USER_CREDENTIAL_SETUP_EMAIL_SENT', tableName: 'user_profiles', recordId: employee.id, newValues: { email: employee.email } })
      })
    } catch (auditError) {
      console.error('Account setup email sent, but audit logging failed:', auditError)
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    if (temporaryPasswordHash) {
      const rollback = await prisma.userProfile.updateMany({
        where: { id: employee.id, authVersion: employee.authVersion + 1, passwordHash: temporaryPasswordHash },
        data: { passwordHash: employee.passwordHash, authVersion: { decrement: 1 } },
      }).catch(() => ({ count: 0 }))
      if (rollback.count === 0) console.error('Could not restore employee password after email failure:', employee.id)
    }
    console.error('Error sending account setup email:', error)
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : ''
    if (code === 'EAUTH') {
      return NextResponse.json({ error: 'Gmail rejected SMTP authentication. Use the account email and a Google App Password in EMAIL_PASS.' }, { status: 502 })
    }
    if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') {
      return NextResponse.json({ error: 'Could not connect to Gmail SMTP. Check EMAIL_HOST and EMAIL_PORT, and confirm outbound SMTP is allowed by the server.' }, { status: 502 })
    }
    return NextResponse.json({ error: 'Unable to send account setup email. Check the Gmail SMTP settings.' }, { status: 502 })
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
}
