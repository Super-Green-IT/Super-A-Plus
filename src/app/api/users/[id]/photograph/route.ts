import { NextResponse } from 'next/server'
import { lstat, mkdir, readFile, unlink, writeFile } from 'fs/promises'
import { randomUUID } from 'crypto'
import path from 'path'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizeApi } from '@/lib/auth/api'
import { getDocumentMimeType, getDocumentPath, getDocumentStorageDirectory } from '@/lib/storage/documents'
import { writeAuditLog } from '@/lib/audit'

const MAX_PHOTOGRAPH_BYTES = 5 * 1024 * 1024
const supportedImages = new Map([
  ['image/jpeg', { extension: 'jpg', signature: (bytes: Buffer) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', signature: (bytes: Buffer) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) }],
  ['image/webp', { extension: 'webp', signature: (bytes: Buffer) => bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' }],
])

async function getEmployee(id: string, branchId: string | null, isGlobal: boolean) {
  return prisma.userProfile.findFirst({
    where: isGlobal
      ? { id }
      : { id, branchId: branchId!, role: { in: ['ACCOUNTANT', 'FIELD_OFFICER'] } },
    select: { id: true, photographPath: true },
  })
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApi('team:view')
  if (!auth.user) return auth.response

  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 })
    const employee = await getEmployee(id, auth.user.branchId, auth.user.role === 'ADMIN')
    if (!employee?.photographPath) return NextResponse.json({ error: 'Photograph not found' }, { status: 404 })

    const filePath = getDocumentPath(employee.photographPath)
    const mimeType = getDocumentMimeType(employee.photographPath)
    if (!filePath || !mimeType || !mimeType.startsWith('image/')) {
      return NextResponse.json({ error: 'Photograph is unavailable' }, { status: 404 })
    }

    const info = await lstat(filePath)
    if (!info.isFile() || info.isSymbolicLink() || info.size > MAX_PHOTOGRAPH_BYTES) {
      return NextResponse.json({ error: 'Photograph is unavailable' }, { status: 404 })
    }
    const content = await readFile(filePath)
    return new Response(new Uint8Array(content), {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(content.byteLength),
        'Content-Disposition': `inline; filename="employee-photo.${employee.photographPath.split('.').pop()}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Employee photograph fetch error:', error)
    return NextResponse.json({ error: 'Failed to fetch employee photograph' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApi('team:manage')
  if (!auth.user) return auth.response

  let newPath: string | undefined
  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 })
    const contentLength = Number(request.headers.get('content-length'))
    if (Number.isFinite(contentLength) && contentLength > MAX_PHOTOGRAPH_BYTES + 1024 * 1024) {
      return NextResponse.json({ error: 'Photograph must be 5 MB or smaller' }, { status: 413 })
    }
    const employee = await getEmployee(id, auth.user.branchId, auth.user.role === 'ADMIN')
    if (!employee) return NextResponse.json({ error: 'Employee not found' }, { status: 404 })

    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: 'Choose a photograph to upload' }, { status: 400 })
    if (file.size > MAX_PHOTOGRAPH_BYTES) return NextResponse.json({ error: 'Photograph must be 5 MB or smaller' }, { status: 413 })

    const fileType = supportedImages.get(file.type)
    if (!fileType) return NextResponse.json({ error: 'Choose a JPEG, PNG, or WebP photograph' }, { status: 400 })
    const bytes = Buffer.from(await file.arrayBuffer())
    if (!fileType.signature(bytes)) return NextResponse.json({ error: 'File contents do not match the selected image type' }, { status: 400 })

    const filename = `${randomUUID()}.${fileType.extension}`
    const storageDirectory = getDocumentStorageDirectory()
    await mkdir(storageDirectory, { recursive: true, mode: 0o700 })
    newPath = path.join(storageDirectory, filename)
    await writeFile(newPath, bytes, { flag: 'wx', mode: 0o600 })

    await prisma.$transaction(async (tx) => {
      const updated = await tx.userProfile.updateMany({
        where: auth.user.role === 'ADMIN'
          ? { id }
          : { id, branchId: auth.user.branchId!, role: { in: ['ACCOUNTANT', 'FIELD_OFFICER'] } },
        data: { photographPath: filename },
      })
      if (updated.count !== 1) throw new Error('EMPLOYEE_NOT_FOUND')
      await writeAuditLog(tx, {
        userId: auth.user.id,
        action: 'EMPLOYEE_PHOTOGRAPH_UPDATED',
        tableName: 'user_profiles',
        recordId: id,
        oldValues: { photographPresent: Boolean(employee.photographPath) },
        newValues: { photographPresent: true },
      })
    })
    if (employee.photographPath) {
      const oldPath = getDocumentPath(employee.photographPath)
      if (oldPath) await unlink(oldPath).catch(() => undefined)
    }
    return NextResponse.json({ photographUrl: `/api/users/${id}/photograph` }, { status: 201 })
  } catch (error) {
    if (newPath) await unlink(newPath).catch(() => undefined)
    if (error instanceof Error && error.message === 'EMPLOYEE_NOT_FOUND') {
      return NextResponse.json({ error: 'Employee not found in your branch' }, { status: 404 })
    }
    console.error('Employee photograph upload error:', error)
    return NextResponse.json({ error: 'Failed to upload employee photograph' }, { status: 500 })
  }
}
