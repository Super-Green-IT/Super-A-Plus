import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeApi } from '@/lib/auth/api'
import { createCredentialSetupToken } from '@/lib/auth/credential-token'
import { writeAuditLog } from '@/lib/audit'
import { sendHtmlEmail } from '@/lib/email/smtp'

export const runtime = 'nodejs'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi('team:manage')
  if (!auth.user) return auth.response

  const { id } = await params
  const employee = await prisma.userProfile.findFirst({
    where: { id, ...(auth.user.role === 'ADMIN' ? {} : { branchId: auth.user.branchId }) },
    select: { id: true, email: true, fullName: true, role: true, branchId: true, isActive: true, authVersion: true, branch: { select: { name: true } } },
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

  try {
    const token = await createCredentialSetupToken(employee.id, employee.email, employee.authVersion)
    const setupUrl = `${appUrl.replace(/\/$/, '')}/set-password?token=${encodeURIComponent(token)}`
    const role = employee.role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
    const branchText = employee.branch ? ` at ${escapeHtml(employee.branch.name)}` : ''
    const html = `<!doctype html><html lang="en"><body style="margin:0;padding:32px 12px;background:#eef1ec;font-family:Arial,sans-serif;color:#26352b"><table role="presentation" style="max-width:600px;margin:auto;background:#fff;border-radius:10px;overflow:hidden" width="100%"><tr><td style="padding:24px 32px;background:#14412a;color:#fff"><strong style="font-family:Georgia,serif;font-size:22px">Super A Plus</strong><br><span style="color:#b9d3c2">Micro Credit</span></td></tr><tr><td style="height:4px;background:#e3b64d"></td></tr><tr><td style="padding:36px 32px"><h1 style="font-family:Georgia,serif;color:#16231b;font-size:26px">Your account is ready, ${escapeHtml(employee.fullName.split(' ')[0] || employee.fullName)}</h1><p>Hello ${escapeHtml(employee.fullName)},</p><p>An account has been created for you on the Super A Plus Micro Credit management system with the <strong>${role}</strong> role${branchText}. Use the link below to set your password and sign in.</p><p style="padding:20px;background:#f4f7f3;border:1px solid #dbe4dc;border-radius:8px"><strong>Username</strong><br>${escapeHtml(employee.email)}<br><br><strong>Set your password</strong><br>This secure link expires in 24 hours and can only be used once.</p><p><a href="${escapeHtml(setupUrl)}" style="display:inline-block;padding:14px 24px;background:#14412a;border-radius:8px;color:#fff;text-decoration:none;font-weight:bold">Set password and sign in</a></p><p>If you were not expecting this email, contact your administrator. Do not share your sign-in details.</p><p>Regards,<br><strong>Super A Plus Micro Credit</strong></p></td></tr><tr><td style="padding:20px 32px;background:#e4eae5;color:#5d6d63;font-size:12px">Automated message from the Super A Plus Micro Credit management system. Please do not reply.</td></tr></table></body></html>`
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
