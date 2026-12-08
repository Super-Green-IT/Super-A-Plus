import { z } from 'zod'

const dateField = z.string().refine((value) => {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}, 'Use a valid calendar date')
const shortText = z.string().trim().max(200)
const longText = z.string().trim().max(1000)

export const employeeApplicationSchema = z.object({
  applicationType: z.enum(['', 'NEW_REQUIREMENT', 'REJOIN']),
  joinDate: dateField,
  designation: shortText,
  nameWithInitials: shortText,
  permanentAddress: longText,
  dateOfBirth: dateField,
  maritalStatus: shortText,
  nicNo: shortText,
  mobileNo: shortText,
  bankName: shortText,
  bankBranch: shortText,
  accountNo: shortText,
  educationQualification: longText,
  workExperience: z.array(z.object({
    period: shortText,
    employer: shortText,
    position: shortText,
    reasonForLeaving: shortText,
  }).strict()).max(10),
  familyDetails: z.array(z.object({
    name: shortText,
    nicNo: shortText,
    relation: shortText,
    contactNo: shortText,
  }).strict()).max(20),
  criminalConviction: z.enum(['', 'YES', 'NO']),
  criminalConvictionDetails: longText,
  lifeThreat: z.enum(['', 'YES', 'NO']),
  lifeThreatDetails: longText,
  referees: z.array(z.object({
    name: shortText,
    address: longText,
    telephone: shortText,
  }).strict()).max(2),
  emergencyContactName: shortText,
  emergencyContactAddress: longText,
  emergencyContactNicNo: shortText,
  emergencyContactMobile: shortText,
  emergencyContactRelationship: shortText,
  applicantSignature: shortText,
  signatureDate: dateField,
  reportingOrder: shortText,
  reportingCode: shortText,
  approvedByBranchManager: shortText,
  branchManagerSignSeal: shortText,
  approvedByRegionalManager: shortText,
  regionalManagerSignSeal: shortText,
  approvedByGeneralManager: shortText,
  generalManagerSignSeal: shortText,
  hrManagerNotes: longText,
}).strict()

