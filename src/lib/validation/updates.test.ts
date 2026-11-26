import { centreUpdateSchema, centreUpdateWithIdSchema } from '@/lib/validation/centres'
import { memberUpdateSchema } from '@/lib/validation/members'

describe('centreUpdateSchema', () => {
  it('accepts valid partial update with name', () => {
    const result = centreUpdateSchema.safeParse({ name: 'Mahaweli Centre A' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe('Mahaweli Centre A')
    }
  })

  it('accepts valid update with branchId and isActive', () => {
    const result = centreUpdateSchema.safeParse({
      branchId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
      isActive: false,
    })
    expect(result.success).toBe(true)
  })

  it('rejects empty object update', () => {
    const result = centreUpdateSchema.safeParse({})
    expect(result.success).toBe(false)
  })

  it('rejects short centre name (< 2 characters)', () => {
    const result = centreUpdateSchema.safeParse({ name: ' ' })
    expect(result.success).toBe(false)
  })

  it('rejects invalid branchId format', () => {
    const result = centreUpdateSchema.safeParse({ branchId: 'not-a-uuid' })
    expect(result.success).toBe(false)
  })
})

describe('centreUpdateWithIdSchema', () => {
  it('accepts valid payload with id and name', () => {
    const result = centreUpdateWithIdSchema.safeParse({
      id: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
      name: 'Central Hub',
    })
    expect(result.success).toBe(true)
  })

  it('rejects missing or invalid id', () => {
    const result = centreUpdateWithIdSchema.safeParse({
      name: 'Central Hub',
    })
    expect(result.success).toBe(false)
  })
})

describe('memberUpdateSchema', () => {
  it('accepts valid partial update with fullName and phone', () => {
    const result = memberUpdateSchema.safeParse({
      fullName: 'Kamal Perera',
      phone: '0771234567',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.fullName).toBe('Kamal Perera')
    }
  })

  it('accepts valid update with centreId and isActive', () => {
    const result = memberUpdateSchema.safeParse({
      centreId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
      isActive: false,
    })
    expect(result.success).toBe(true)
  })

  it('accepts valid date of birth string', () => {
    const result = memberUpdateSchema.safeParse({
      dateOfBirth: '1990-05-15',
    })
    expect(result.success).toBe(true)
  })

  it('rejects invalid date of birth string', () => {
    const result = memberUpdateSchema.safeParse({
      dateOfBirth: 'invalid-date',
    })
    expect(result.success).toBe(false)
  })

  it('rejects empty object update', () => {
    const result = memberUpdateSchema.safeParse({})
    expect(result.success).toBe(false)
  })

  it('rejects unknown fields due to strict mode', () => {
    const result = memberUpdateSchema.safeParse({
      fullName: 'Valid Name',
      unexpectedField: 'hack',
    })
    expect(result.success).toBe(false)
  })
})
