import 'server-only'
import nodemailer from 'nodemailer'

export async function sendHtmlEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const user = process.env.EMAIL_USER
  const password = process.env.EMAIL_PASS
  const port = Number(process.env.EMAIL_PORT || 465)
  if (!user || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('EMAIL_CONFIGURATION')
  }

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass: password.replace(/\s/g, '') },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  })

  await transporter.sendMail({ from: process.env.CREDENTIALS_FROM_EMAIL || user, to, subject, html })
}
