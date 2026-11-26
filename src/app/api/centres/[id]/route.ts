import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { authorizeApi } from '@/lib/auth/api'
import { hasPermission } from '@/lib/auth/permissions'
import { writeAuditLog } from '@/lib/audit'
import { readJson } from '@/lib/http/json'
import { centreUpdateSchema } from '@/lib/validation/centres'

export { centreUpdateSchema }

export async function executeCentreUpdate(
  id: string,
  data: z.infer<typeof centreUpdateSchema>,
  user: { id: string; role: any; branchId: string | null }
) {
  const isAuthorized = hasPermission(user.role, 'branches:manage') || user.role === 'BRANCH_MANAGER'
  if (!isAuthorized) {
    return { status: 403, error: 'Forbidden' }
  }

  const existing = await prisma.centre.findUnique({
    where: { id },
    include: {
      branch: { select: { id: true, name: true } },
      _count: { select: { members: true } },
    },
  })

  if (!existing) {
    return { status: 404, error: 'Centre not found' }
  }

  // Branch manager can only manage centres in their assigned branch
  if (user.role === 'BRANCH_MANAGER' && existing.branchId !== user.branchId) {
    return { status: 404, error: 'Centre not found in your branch' }
  }

  const { name, branchId, isActive } = data

  // Branch manager cannot transfer centre to another branch
  if (user.role === 'BRANCH_MANAGER' && branchId !== undefined && branchId !== user.branchId) {
    return { status: 403, error: 'Branch managers cannot reassign centres to another branch' }
  }

  const targetBranchId = branchId ?? existing.branchId

  // If changing branch, verify target branch exists and is active
  if (branchId !== undefined && branchId !== existing.branchId) {
    const targetBranch = await prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
      select: { id: true },
    })
    if (!targetBranch) {
      return { status: 404, error: 'Target active branch not found' }
    }

    // Check if any member has loans or guarantee records
    const membersWithRecords = await prisma.member.count({
      where: {
        centreId: id,
        OR: [
          { loans: { some: {} } },
          { guarantors: { some: {} } },
          { guaranteedFor: { some: {} } },
        ],
      },
    })
    if (membersWithRecords > 0) {
      return {
        status: 409,
        error: 'Cannot move centre to another branch while it has members with loan or guarantee records',
      }
    }
  }

  // If name is changed (or branch changed), check for name duplicate in target branch
  if (name !== undefined || branchId !== undefined) {
    const checkName = name ?? existing.name
    const duplicate = await prisma.centre.findFirst({
      where: {
        name: { equals: checkName, mode: 'insensitive' },
        branchId: targetBranchId,
        id: { not: id },
        isActive: true,
      },
    })
    if (duplicate) {
      return { status: 409, error: 'A centre with this name already exists in this branch' }
    }
  }

  // If deactivating centre, check if there are active loans attached to members of this centre
  if (isActive === false && existing.isActive) {
    const activeLoansCount = await prisma.loan.count({
      where: {
        member: { centreId: id },
        status: { in: ['ACTIVE', 'APPROVED', 'DISBURSED'] },
      },
    })
    if (activeLoansCount > 0) {
      return {
        status: 409,
        error: `Cannot deactivate centre while it has ${activeLoansCount} active loan(s)`,
      }
    }
  }

  const updateData: { name?: string; branchId?: string; isActive?: boolean } = {}
  if (name !== undefined) updateData.name = name
  if (branchId !== undefined) updateData.branchId = branchId
  if (isActive !== undefined) updateData.isActive = isActive

  const updatedCentre = await prisma.$transaction(async (tx) => {
    const centre = await tx.centre.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    })

    await writeAuditLog(tx, {
      userId: user.id,
      action: 'CENTRE_UPDATED',
      tableName: 'centres',
      recordId: id,
      oldValues: {
        name: existing.name,
        branchId: existing.branchId,
        isActive: existing.isActive,
      },
      newValues: {
        name: centre.name,
        branchId: centre.branchId,
        isActive: centre.isActive,
      },
    })

    return centre
  })

  return { status: 200, centre: updatedCentre }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApi('centres:view')
  if (!auth.user) return auth.response

  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid centre ID' }, { status: 400 })
    }

    const centre = await prisma.centre.findFirst({
      where: auth.user.role === 'ADMIN'
        ? { id }
        : { id, branchId: auth.user.branchId! },
      include: {
        branch: { select: { id: true, name: true, isActive: true } },
        _count: { select: { members: true } },
      },
    })

    if (!centre) {
      return NextResponse.json({ error: 'Centre not found' }, { status: 404 })
    }

    return NextResponse.json({ centre })
  } catch (error) {
    console.error('Error fetching centre:', error)
    return NextResponse.json({ error: 'Failed to fetch centre' }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApi()
  if (!auth.user) return auth.response

  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid centre ID' }, { status: 400 })
    }

    const body = await readJson(request)
    if (!body.success) {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
    }

    const parsed = centreUpdateSchema.safeParse(body.value)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid centre update data' },
        { status: 400 }
      )
    }

    const result = await executeCentreUpdate(id, parsed.data, auth.user)
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json({ centre: result.centre })
  } catch (error) {
    console.error('Error updating centre:', error)
    return NextResponse.json({ error: 'Failed to update centre' }, { status: 500 })
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return PATCH(request, context)
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApi()
  if (!auth.user) return auth.response

  const isAuthorized = hasPermission(auth.user.role, 'branches:manage') || auth.user.role === 'BRANCH_MANAGER'
  if (!isAuthorized) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid centre ID' }, { status: 400 })
    }

    const existing = await prisma.centre.findUnique({
      where: { id },
      include: {
        _count: { select: { members: true } },
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Centre not found' }, { status: 404 })
    }

    if (auth.user.role === 'BRANCH_MANAGER' && existing.branchId !== auth.user.branchId) {
      return NextResponse.json({ error: 'Centre not found in your branch' }, { status: 404 })
    }

    // If centre has members, check active loans
    if (existing._count.members > 0) {
      const activeLoansCount = await prisma.loan.count({
        where: {
          member: { centreId: id },
          status: { in: ['ACTIVE', 'APPROVED', 'DISBURSED'] },
        },
      })
      if (activeLoansCount > 0) {
        return NextResponse.json(
          { error: `Cannot delete centre with ${activeLoansCount} active loan(s)` },
          { status: 409 }
        )
      }
      // Soft-deactivate if members exist
      const centre = await prisma.$transaction(async (tx) => {
        const updated = await tx.centre.update({
          where: { id },
          data: { isActive: false },
        })
        await writeAuditLog(tx, {
          userId: auth.user.id,
          action: 'CENTRE_DEACTIVATED',
          tableName: 'centres',
          recordId: id,
          oldValues: { isActive: existing.isActive },
          newValues: { isActive: false },
        })
        return updated
      })
      return NextResponse.json({ message: 'Centre deactivated (has associated members)', centre })
    }

    // No members, delete completely
    await prisma.$transaction(async (tx) => {
      await tx.centre.delete({ where: { id } })
      await writeAuditLog(tx, {
        userId: auth.user.id,
        action: 'CENTRE_DELETED',
        tableName: 'centres',
        recordId: id,
        oldValues: { name: existing.name, branchId: existing.branchId },
      })
    })

    return NextResponse.json({ message: 'Centre deleted successfully' })
  } catch (error) {
    console.error('Error deleting centre:', error)
    return NextResponse.json({ error: 'Failed to delete centre' }, { status: 500 })
  }
}
