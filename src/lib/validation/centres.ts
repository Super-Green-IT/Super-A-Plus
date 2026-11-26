import { z } from 'zod'

export const centreCreateSchema = z.object({
  name: z.string().trim().min(2, 'Centre name is required').max(100),
  branchId: z.string().uuid('Valid Branch ID is required'),
}).strict()

export const centreUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Centre name must be at least 2 characters').max(100).optional(),
  branchId: z.string().uuid('Valid Branch ID is required').optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')

export const centreUpdateWithIdSchema = z.object({
  id: z.string().uuid('Valid Centre ID is required'),
  name: z.string().trim().min(2, 'Centre name must be at least 2 characters').max(100).optional(),
  branchId: z.string().uuid('Valid Branch ID is required').optional(),
  isActive: z.boolean().optional(),
}).strict().refine(
  (data) => data.name !== undefined || data.branchId !== undefined || data.isActive !== undefined,
  'Provide at least one field to update'
)
