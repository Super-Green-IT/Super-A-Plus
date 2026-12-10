import { NextResponse, type NextRequest } from 'next/server'
import { AUTH_COOKIE_NAME, decryptSession } from '@/lib/auth/jwt'

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value
  const user = token ? await decryptSession(token) : null
  if (pathname.startsWith('/api/')) return NextResponse.next()

  const isAuthPage = pathname === '/login' || pathname.startsWith('/login/')
  const isPasswordSetupPage = pathname === '/set-password' || pathname.startsWith('/set-password/')

  if (!user && !isAuthPage && !isPasswordSetupPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/settings/branches'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|favicon.jpeg).*)',
  ],
}
