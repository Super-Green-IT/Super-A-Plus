import { NextResponse, type NextRequest } from 'next/server'
import { AUTH_COOKIE_NAME, decryptSession } from '@/lib/auth/jwt'

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (pathname.startsWith('/api/')) {
    const isAvailableApi = [
      '/api/auth',
      '/api/branches',
      '/api/centres',
      '/api/centers',
      '/api/users',
    ].some((path) => pathname === path || pathname.startsWith(`${path}/`))

    if (!isAvailableApi) {
      return NextResponse.json(
        { error: 'This feature is temporarily under maintenance.' },
        { status: 503 }
      )
    }

    return NextResponse.next()
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value
  const user = token ? await decryptSession(token) : null

  const isAuthPage = pathname === '/login' || pathname.startsWith('/login/')

  if (!user && !isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/settings/branches'
    return NextResponse.redirect(url)
  }

  const isAvailablePage = [
    '/maintenance',
    '/settings/branches',
    '/settings/users',
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`))

  if (user && !isAvailablePage) {
    const url = request.nextUrl.clone()
    url.pathname = '/maintenance'
    url.search = ''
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
