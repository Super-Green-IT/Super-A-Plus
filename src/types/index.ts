import type {
  Role,
  LoanStatus,
  InstallmentStatus,
  DayCloseStatus,
  InterestMethod,
  LoanType,
} from '@prisma/client'

export type {
  Role,
  LoanStatus,
  InstallmentStatus,
  DayCloseStatus,
  InterestMethod,
  LoanType,
}

export interface SessionUser {
  id: string
  email: string
  fullName: string
  role: Role
  branchId: string | null
}

export type EmployeeApplicationType = '' | 'NEW_REQUIREMENT' | 'REJOIN'
export type YesNoAnswer = '' | 'YES' | 'NO'

export interface EmployeeWorkExperience {
  period: string
  employer: string
  position: string
  reasonForLeaving: string
}

export interface EmployeeFamilyMember {
  name: string
  nicNo: string
  relation: string
  contactNo: string
}

export interface EmployeeReferee {
  name: string
  address: string
  telephone: string
}

export interface EmployeeApplicationData {
  applicationType: EmployeeApplicationType
  joinDate: string
  designation: string
  nameWithInitials: string
  permanentAddress: string
  dateOfBirth: string
  maritalStatus: string
  nicNo: string
  mobileNo: string
  bankName: string
  bankBranch: string
  accountNo: string
  educationQualification: string
  workExperience: EmployeeWorkExperience[]
  familyDetails: EmployeeFamilyMember[]
  criminalConviction: YesNoAnswer
  criminalConvictionDetails: string
  lifeThreat: YesNoAnswer
  lifeThreatDetails: string
  referees: EmployeeReferee[]
  emergencyContactName: string
  emergencyContactAddress: string
  emergencyContactNicNo: string
  emergencyContactMobile: string
  emergencyContactRelationship: string
  applicantSignature: string
  signatureDate: string
  reportingOrder: string
  reportingCode: string
  approvedByBranchManager: string
  branchManagerSignSeal: string
  approvedByRegionalManager: string
  regionalManagerSignSeal: string
  approvedByGeneralManager: string
  generalManagerSignSeal: string
  hrManagerNotes: string
}


export interface LoanProduct {
  id: string
  name: string
  loanType: LoanType
  interestMethod: InterestMethod
  annualInterestRate: string
  minAmount: string
  maxAmount: string
  minTermWeeks: number
  maxTermWeeks: number
  processingFeeRate: string
  requiresGuarantor: boolean
  isActive: boolean
  createdAt: string
}
