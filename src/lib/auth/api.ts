import 'server-only'
import { NextResponse } from 'next/server'
import type { SessionUser } from '@/types'
import { getCurrentUser } from './session'
import { hasPermission, type Permission } from './permissions'

type ApiAuthorization =
  | { user: SessionUser; response?: never }
  | { user?: never; response: NextResponse }

export async function authorizeApi(permission?: Permission): Promise<ApiAuthorization> {
  const user = await getCurrentUser()

  if (!user) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }

  // DEV receives the same full app access as ADMIN while retaining its own role in sessions.
  const authorizedUser = user.role === 'DEV' ? { ...user, role: 'ADMIN' as const } : user

  if (authorizedUser.role !== 'ADMIN' && !authorizedUser.branchId) {
    return { response: NextResponse.json({ error: 'No branch is assigned to this account' }, { status: 403 }) }
  }

  if (permission && !hasPermission(authorizedUser.role, permission)) {
    return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { user: authorizedUser }
}

export function branchScope(user: SessionUser): { branchId?: string } {
  return user.role === 'ADMIN' ? {} : { branchId: user.branchId! }
}
