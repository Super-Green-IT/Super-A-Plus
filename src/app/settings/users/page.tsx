'use client'

import * as React from 'react'
import { Search, UserPlus, UserRound, Pencil, X, Check, ShieldCheck, Eye, EyeOff, Mail } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import type { EmployeeApplicationData, EmployeeFamilyMember, EmployeeReferee, EmployeeWorkExperience, Role } from '@/types'

interface StaffUser {
  id: string
  fullName: string
  email: string
  role: Role
  branchId: string | null
  branch: { id: string; name: string } | null
  applicationData: EmployeeApplicationData | null
  photographUrl: string | null
  isActive: boolean
}

interface Branch { id: string; name: string; isActive: boolean }

const roles: { value: Role; label: string }[] = [
  ...(process.env.NODE_ENV === 'development' ? [{ value: 'DEV' as Role, label: 'Developer (development only)' }] : []),
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'BRANCH_MANAGER', label: 'Branch Manager' },
  { value: 'ACCOUNTANT', label: 'Accountant' },
  { value: 'FIELD_OFFICER', label: 'Field Officer' },
]

const fieldClass = 'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-white/15 dark:bg-[#1b2820] dark:text-slate-100'

const emptyApplication = (): EmployeeApplicationData => ({
  applicationType: '', joinDate: '', designation: '', nameWithInitials: '', permanentAddress: '', dateOfBirth: '',
  maritalStatus: '', nicNo: '', mobileNo: '', bankName: '', bankBranch: '', accountNo: '', educationQualification: '',
  workExperience: [], familyDetails: [], criminalConviction: '', criminalConvictionDetails: '', lifeThreat: '',
  lifeThreatDetails: '', referees: [{ name: '', address: '', telephone: '' }, { name: '', address: '', telephone: '' }],
  emergencyContactName: '', emergencyContactAddress: '', emergencyContactNicNo: '', emergencyContactMobile: '',
  emergencyContactRelationship: '', applicantSignature: '', signatureDate: '', reportingOrder: '', reportingCode: '',
  approvedByBranchManager: '', branchManagerSignSeal: '', approvedByRegionalManager: '', regionalManagerSignSeal: '',
  approvedByGeneralManager: '', generalManagerSignSeal: '', hrManagerNotes: '',
})

const emptyExperience = (): EmployeeWorkExperience => ({ period: '', employer: '', position: '', reasonForLeaving: '' })
const emptyFamilyMember = (): EmployeeFamilyMember => ({ name: '', nicNo: '', relation: '', contactNo: '' })
const emptyReferee = (): EmployeeReferee => ({ name: '', address: '', telephone: '' })
type ApplicationTextField = { [Field in keyof EmployeeApplicationData]: EmployeeApplicationData[Field] extends string ? Field : never }[keyof EmployeeApplicationData]
const employeeTabs = [
  { id: 'account', label: 'Employee account' },
  { id: 'application', label: 'Application & personal' },
  { id: 'experience', label: 'Work experience' },
  { id: 'family', label: 'Family details' },
  { id: 'other', label: 'Other information' },
  { id: 'referees', label: 'Referees' },
  { id: 'emergency', label: 'Emergency contact' },
  { id: 'office', label: 'Office use' },
] as const
type EmployeeTabId = (typeof employeeTabs)[number]['id']

export default function UserManagementPage() {
  const { user, loading: authLoading } = useAuth()
  const [staff, setStaff] = React.useState<StaffUser[]>([])
  const [branches, setBranches] = React.useState<Branch[]>([])
  const [search, setSearch] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState('ALL')
  const [editing, setEditing] = React.useState<StaffUser | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState<EmployeeTabId>('account')
  const formDialogRef = React.useRef<HTMLDialogElement>(null)
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [role, setRole] = React.useState<Role>('FIELD_OFFICER')
  const [branchId, setBranchId] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [applicationData, setApplicationData] = React.useState<EmployeeApplicationData>(emptyApplication)
  const [photographFile, setPhotographFile] = React.useState<File | null>(null)
  const [photographPreview, setPhotographPreview] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [sendingCredentialsId, setSendingCredentialsId] = React.useState<string | null>(null)
  const [sentCredentialsId, setSentCredentialsId] = React.useState<string | null>(null)

  const canManage = user?.role === 'ADMIN' || user?.role === 'BRANCH_MANAGER' || user?.role === 'DEV'
  const canView = canManage
  const hasGlobalAccess = user?.role === 'ADMIN' || user?.role === 'DEV'
  const availableRoles = hasGlobalAccess ? roles : roles.filter((item) => ['ACCOUNTANT', 'FIELD_OFFICER'].includes(item.value))

  const loadTeam = React.useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [usersResponse, branchesResponse] = await Promise.all([fetch('/api/users'), fetch('/api/branches')])
      const usersData = await usersResponse.json()
      const branchesData = await branchesResponse.json()
      if (!usersResponse.ok) throw new Error(usersData.error || 'Unable to load staff')
      if (!branchesResponse.ok) throw new Error(branchesData.error || 'Unable to load branches')
      setStaff(usersData.users)
      setBranches(branchesData.branches.filter((branch: Branch) => branch.isActive))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load staff')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!authLoading && canView) void loadTeam()
  }, [authLoading, canView, loadTeam])

  React.useEffect(() => {
    const dialog = formDialogRef.current
    if (formOpen && dialog && !dialog.open) dialog.showModal()
  }, [formOpen])

  if (authLoading) return <div aria-label="Loading team" className="h-40 animate-pulse border-y border-slate-200 dark:border-white/10" />
  if (!canView) {
    return <div className="border-y border-slate-200 bg-white p-8 text-center dark:border-white/10 dark:bg-[#202d25]">
      <ShieldCheck className="mx-auto h-8 w-8 text-slate-500 dark:text-slate-400" />
      <h1 className="mt-3 text-lg font-semibold text-slate-800 dark:text-slate-100">Management access required</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Only administrators and branch managers can manage staff.</p>
    </div>
  }

  const visibleUsers = staff.filter((item) =>
    `${item.fullName} ${item.email} ${item.branch?.name ?? ''}`.toLowerCase().includes(search.toLowerCase()) &&
    (roleFilter === 'ALL' || item.role === roleFilter)
  )

  const openNewUser = () => {
    setEditing(null)
    setName('')
    setEmail('')
    setRole('FIELD_OFFICER')
    setBranchId(user?.branchId ?? branches[0]?.id ?? '')
    setPassword('')
    setApplicationData(emptyApplication())
    setPhotographFile(null)
    setPhotographPreview('')
    setShowPassword(false)
    setError('')
    setActiveTab('account')
    setFormOpen(true)
  }

  const openEditUser = (item: StaffUser) => {
    setEditing(item)
    setName(item.fullName)
    setEmail(item.email)
    setRole(item.role)
    setBranchId(item.branchId ?? '')
    setPassword('')
    const savedApplication = item.applicationData ?? emptyApplication()
    setApplicationData({
      ...emptyApplication(),
      ...savedApplication,
      workExperience: savedApplication.workExperience ?? [],
      familyDetails: savedApplication.familyDetails ?? [],
      referees: savedApplication.referees ?? [emptyReferee(), emptyReferee()],
    })
    setPhotographFile(null)
    setPhotographPreview(item.photographUrl ?? '')
    setShowPassword(false)
    setError('')
    setActiveTab('account')
    setFormOpen(true)
  }

  const saveUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    const payload: { fullName: string; email: string; role: Role; branchId: string; applicationData: EmployeeApplicationData; password?: string } = {
      fullName: name.trim(), email: email.trim(), role, branchId, applicationData,
    }
    if (password) payload.password = password
    if (!editing && !password) {
      setSaving(false)
      setError('Set an initial password with at least 12 characters.')
      return
    }
    try {
      const response = await fetch(editing ? `/api/users/${editing.id}` : '/api/users', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to save staff member')
      const savedId = editing?.id ?? data.user?.id
      if (photographFile && savedId) {
        const photoForm = new FormData()
        photoForm.append('file', photographFile)
        const photoResponse = await fetch(`/api/users/${savedId}/photograph`, { method: 'POST', body: photoForm })
        const photoData = await photoResponse.json()
        if (!photoResponse.ok) throw new Error(photoData.error || 'Employee details saved, but the photograph could not be uploaded')
      }
      setFormOpen(false)
      await loadTeam()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save staff member')
    } finally {
      setSaving(false)
    }
  }

  const updateApplicationField = <Field extends ApplicationTextField>(field: Field, value: EmployeeApplicationData[Field]) => {
    setApplicationData((current) => ({ ...current, [field]: value }))
  }

  const setPhotograph = (file: File | undefined) => {
    setPhotographFile(file ?? null)
    setPhotographPreview(file ? URL.createObjectURL(file) : editing?.photographUrl ?? '')
  }

  const toggleActive = async (item: StaffUser) => {
    setError('')
    try {
      const response = await fetch(`/api/users/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to update staff status')
      await loadTeam()
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'Unable to update staff status')
    }
  }

  const sendCredentials = async (item: StaffUser) => {
    setSendingCredentialsId(item.id)
    setSentCredentialsId(null)
    setError('')
    try {
      const response = await fetch(`/api/users/${item.id}/send-credentials`, { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to send account setup email')
      setSentCredentialsId(item.id)
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Unable to send account setup email')
    } finally {
      setSendingCredentialsId(null)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4  pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Employee Management</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{hasGlobalAccess ? 'Manage staff access across branches.' : 'Manage employees assigned to your branch.'}</p>
        </div>
        {canManage && <button type="button" onClick={openNewUser} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[#274b38] px-4 text-sm font-medium text-white transition-colors hover:bg-[#396349] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2">
          <UserPlus className="h-4 w-4" /> Add employee
        </button>}
      </header>

      {error && !formOpen && <p role="alert" className="border-y border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-300/20 dark:bg-rose-300/10 dark:text-rose-100">{error}</p>}

      {canManage && formOpen && <dialog ref={formDialogRef} onClose={() => setFormOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) formDialogRef.current?.close() }} className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-lg border border-slate-200 bg-white p-0 text-slate-800 shadow-xl backdrop:bg-black/50 dark:border-white/10 dark:bg-[#202d25] dark:text-slate-100">
      <form onSubmit={saveUser} className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10 sm:px-7">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{editing ? 'Edit employee' : 'Add employee'}</h2>
          <button type="button" onClick={() => formDialogRef.current?.close()} aria-label="Close form" className="flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-slate-400 dark:hover:bg-white/10"><X className="h-4 w-4" /></button>
        </div>
        {error && <p role="alert" className="mx-5 mt-4 border-y border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-300/20 dark:bg-rose-300/10 dark:text-rose-100 sm:mx-7">{error}</p>}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7">
        <div role="tablist" aria-label="Employee details sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/10">
          {employeeTabs.map((tab, index) => <button key={tab.id} type="button" id={`employee-tab-${tab.id}`} role="tab" aria-selected={activeTab === tab.id} aria-controls="employee-tab-panel" tabIndex={activeTab === tab.id ? 0 : -1} onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? employeeTabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + employeeTabs.length) % employeeTabs.length
            setActiveTab(employeeTabs[nextIndex].id)
            document.getElementById(`employee-tab-${employeeTabs[nextIndex].id}`)?.focus()
          }} className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 ${activeTab === tab.id ? 'border-[#274b38] text-[#274b38] dark:border-emerald-300 dark:text-emerald-200' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'}`}>{tab.label}</button>)}
        </div>
        <div id="employee-tab-panel" role="tabpanel" aria-labelledby={`employee-tab-${activeTab}`} tabIndex={0}>
        {activeTab === 'account' && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Full name<input required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} autoComplete="name" /></label>
          <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} autoComplete="email" /></label>
          <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Role<select value={role} onChange={(event) => setRole(event.target.value as Role)} className={fieldClass}>{availableRoles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Branch<select required value={branchId} onChange={(event) => setBranchId(event.target.value)} disabled={!hasGlobalAccess} className={fieldClass}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
          <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
            {photographPreview ? <img src={photographPreview} alt="Employee photograph preview" className="h-16 w-16 rounded-md border border-slate-200 object-cover dark:border-white/15" /> : <span className="flex h-16 w-16 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-500 dark:border-white/15 dark:bg-white/5"><UserRound className="h-6 w-6" /></span>}
            <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Photograph (JPEG, PNG, WebP; up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhotograph(event.target.files?.[0])} className="block max-w-full text-xs file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-emerald-800 file:px-3 file:font-medium file:text-white" /></label>
          </div>
        </div>}

        <div className="mt-5 space-y-2">
          {activeTab === 'application' && <section className="space-y-4">
            <div className="grid gap-4 border-t border-slate-200 py-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10">
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Application type<select value={applicationData.applicationType} onChange={(event) => updateApplicationField('applicationType', event.target.value as EmployeeApplicationData['applicationType'])} className={fieldClass}><option value="">Select</option><option value="NEW_REQUIREMENT">New Requirement</option><option value="REJOIN">Re-Join</option></select></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Join date<input type="date" value={applicationData.joinDate} onChange={(event) => updateApplicationField('joinDate', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Designation<input value={applicationData.designation} onChange={(event) => updateApplicationField('designation', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Name with initials<input value={applicationData.nameWithInitials} onChange={(event) => updateApplicationField('nameWithInitials', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Date of birth<input type="date" value={applicationData.dateOfBirth} onChange={(event) => updateApplicationField('dateOfBirth', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Marital status<input value={applicationData.maritalStatus} onChange={(event) => updateApplicationField('maritalStatus', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">NIC number<input value={applicationData.nicNo} onChange={(event) => updateApplicationField('nicNo', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Mobile number<input type="tel" value={applicationData.mobileNo} onChange={(event) => updateApplicationField('mobileNo', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2 lg:col-span-3">Permanent address<textarea value={applicationData.permanentAddress} onChange={(event) => updateApplicationField('permanentAddress', event.target.value)} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Bank<input value={applicationData.bankName} onChange={(event) => updateApplicationField('bankName', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Bank branch<input value={applicationData.bankBranch} onChange={(event) => updateApplicationField('bankBranch', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Account number (not a join account)<input value={applicationData.accountNo} onChange={(event) => updateApplicationField('accountNo', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2 lg:col-span-3">Education qualification (O/L, A/L, etc.)<textarea value={applicationData.educationQualification} onChange={(event) => updateApplicationField('educationQualification', event.target.value)} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
            </div>
          </section>}

          {activeTab === 'experience' && <section className="space-y-4">
            <div className="space-y-3 border-t border-slate-200 py-4 dark:border-white/10">
              {applicationData.workExperience.map((experience, index) => <div key={index} className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:bg-white/5">
                <label className="space-y-1 text-xs font-medium">Period<input value={experience.period} onChange={(event) => setApplicationData((current) => ({ ...current, workExperience: current.workExperience.map((row, rowIndex) => rowIndex === index ? { ...row, period: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">Employer<input value={experience.employer} onChange={(event) => setApplicationData((current) => ({ ...current, workExperience: current.workExperience.map((row, rowIndex) => rowIndex === index ? { ...row, employer: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">Position held<input value={experience.position} onChange={(event) => setApplicationData((current) => ({ ...current, workExperience: current.workExperience.map((row, rowIndex) => rowIndex === index ? { ...row, position: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">Reason for leaving<input value={experience.reasonForLeaving} onChange={(event) => setApplicationData((current) => ({ ...current, workExperience: current.workExperience.map((row, rowIndex) => rowIndex === index ? { ...row, reasonForLeaving: event.target.value } : row) }))} className={fieldClass} /></label>
                <button type="button" onClick={() => setApplicationData((current) => ({ ...current, workExperience: current.workExperience.filter((_, rowIndex) => rowIndex !== index) }))} className="min-h-9 justify-self-start rounded-md px-2 text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-300/10">Remove row</button>
              </div>)}
              <button type="button" disabled={applicationData.workExperience.length >= 10} onClick={() => setApplicationData((current) => ({ ...current, workExperience: [...current.workExperience, emptyExperience()] }))} className="min-h-10 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5">Add work experience</button>
            </div>
          </section>}

          {activeTab === 'family' && <section className="space-y-4">
            <div className="space-y-3 border-t border-slate-200 py-4 dark:border-white/10">
              {applicationData.familyDetails.map((member, index) => <div key={index} className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:bg-white/5">
                <label className="space-y-1 text-xs font-medium">Name<input value={member.name} onChange={(event) => setApplicationData((current) => ({ ...current, familyDetails: current.familyDetails.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">NIC number<input value={member.nicNo} onChange={(event) => setApplicationData((current) => ({ ...current, familyDetails: current.familyDetails.map((row, rowIndex) => rowIndex === index ? { ...row, nicNo: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">Relation<input value={member.relation} onChange={(event) => setApplicationData((current) => ({ ...current, familyDetails: current.familyDetails.map((row, rowIndex) => rowIndex === index ? { ...row, relation: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="space-y-1 text-xs font-medium">Contact number<input value={member.contactNo} onChange={(event) => setApplicationData((current) => ({ ...current, familyDetails: current.familyDetails.map((row, rowIndex) => rowIndex === index ? { ...row, contactNo: event.target.value } : row) }))} className={fieldClass} /></label>
                <button type="button" onClick={() => setApplicationData((current) => ({ ...current, familyDetails: current.familyDetails.filter((_, rowIndex) => rowIndex !== index) }))} className="min-h-9 justify-self-start rounded-md px-2 text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-300/10">Remove row</button>
              </div>)}
              <button type="button" disabled={applicationData.familyDetails.length >= 20} onClick={() => setApplicationData((current) => ({ ...current, familyDetails: [...current.familyDetails, emptyFamilyMember()] }))} className="min-h-10 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5">Add family member</button>
            </div>
          </section>}

          {activeTab === 'other' && <section className="space-y-4">
            <div className="grid gap-4 border-t border-slate-200 py-4 sm:grid-cols-2 dark:border-white/10">
              <label className="space-y-1.5 text-xs font-medium">Convicted of a criminal offence in a court?<select value={applicationData.criminalConviction} onChange={(event) => updateApplicationField('criminalConviction', event.target.value as EmployeeApplicationData['criminalConviction'])} className={fieldClass}><option value="">Select</option><option value="YES">Yes</option><option value="NO">No</option></select></label>
              <label className="space-y-1.5 text-xs font-medium">Details<textarea value={applicationData.criminalConvictionDetails} onChange={(event) => updateApplicationField('criminalConvictionDetails', event.target.value)} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
              <label className="space-y-1.5 text-xs font-medium">Any kind of threat on your life?<select value={applicationData.lifeThreat} onChange={(event) => updateApplicationField('lifeThreat', event.target.value as EmployeeApplicationData['lifeThreat'])} className={fieldClass}><option value="">Select</option><option value="YES">Yes</option><option value="NO">No</option></select></label>
              <label className="space-y-1.5 text-xs font-medium">Details<textarea value={applicationData.lifeThreatDetails} onChange={(event) => updateApplicationField('lifeThreatDetails', event.target.value)} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
            </div>
          </section>}

          {activeTab === 'referees' && <section className="space-y-4">
            <div className="grid gap-4 border-t border-slate-200 py-4 md:grid-cols-2 dark:border-white/10">
              {applicationData.referees.map((referee, index) => <div key={index} className="space-y-3 rounded-md bg-slate-50 p-3 dark:bg-white/5">
                <h4 className="text-sm font-medium text-slate-800 dark:text-slate-100">Referee {index + 1}</h4>
                <label className="block space-y-1 text-xs font-medium">Name<input value={referee.name} onChange={(event) => setApplicationData((current) => ({ ...current, referees: current.referees.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row) }))} className={fieldClass} /></label>
                <label className="block space-y-1 text-xs font-medium">Address<textarea value={referee.address} onChange={(event) => setApplicationData((current) => ({ ...current, referees: current.referees.map((row, rowIndex) => rowIndex === index ? { ...row, address: event.target.value } : row) }))} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
                <label className="block space-y-1 text-xs font-medium">Telephone number<input type="tel" value={referee.telephone} onChange={(event) => setApplicationData((current) => ({ ...current, referees: current.referees.map((row, rowIndex) => rowIndex === index ? { ...row, telephone: event.target.value } : row) }))} className={fieldClass} /></label>
              </div>)}
            </div>
          </section>}

          {activeTab === 'emergency' && <section className="space-y-4">
            <div className="grid gap-4 border-t border-slate-200 py-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10">
              <label className="space-y-1.5 text-xs font-medium">Emergency contact full name<input value={applicationData.emergencyContactName} onChange={(event) => updateApplicationField('emergencyContactName', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Relationship<input value={applicationData.emergencyContactRelationship} onChange={(event) => updateApplicationField('emergencyContactRelationship', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">NIC number<input value={applicationData.emergencyContactNicNo} onChange={(event) => updateApplicationField('emergencyContactNicNo', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Mobile number<input type="tel" value={applicationData.emergencyContactMobile} onChange={(event) => updateApplicationField('emergencyContactMobile', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium sm:col-span-2">Address<textarea value={applicationData.emergencyContactAddress} onChange={(event) => updateApplicationField('emergencyContactAddress', event.target.value)} rows={2} className={`${fieldClass} h-auto py-2`} /></label>
              <label className="space-y-1.5 text-xs font-medium">Applicant signature (type full name)<input value={applicationData.applicantSignature} onChange={(event) => updateApplicationField('applicantSignature', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Signature date<input type="date" value={applicationData.signatureDate} onChange={(event) => updateApplicationField('signatureDate', event.target.value)} className={fieldClass} /></label>
            </div>
          </section>}

          {activeTab === 'office' && <section className="space-y-4">
            <div className="grid gap-4 border-t border-slate-200 py-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10">
              <label className="space-y-1.5 text-xs font-medium">Reporting order<input value={applicationData.reportingOrder} onChange={(event) => updateApplicationField('reportingOrder', event.target.value)} className={fieldClass} placeholder="COO, GM, AGM, ZM, RM, BM, TL" /></label>
              <label className="space-y-1.5 text-xs font-medium">Reporting code<input value={applicationData.reportingCode} onChange={(event) => updateApplicationField('reportingCode', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Approved by BM<input value={applicationData.approvedByBranchManager} onChange={(event) => updateApplicationField('approvedByBranchManager', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">BM signature / seal<input value={applicationData.branchManagerSignSeal} onChange={(event) => updateApplicationField('branchManagerSignSeal', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Approved by RM / ZM<input value={applicationData.approvedByRegionalManager} onChange={(event) => updateApplicationField('approvedByRegionalManager', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">RM / ZM signature / seal<input value={applicationData.regionalManagerSignSeal} onChange={(event) => updateApplicationField('regionalManagerSignSeal', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">Approved by GM / AGM<input value={applicationData.approvedByGeneralManager} onChange={(event) => updateApplicationField('approvedByGeneralManager', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium">GM / AGM signature / seal<input value={applicationData.generalManagerSignSeal} onChange={(event) => updateApplicationField('generalManagerSignSeal', event.target.value)} className={fieldClass} /></label>
              <label className="space-y-1.5 text-xs font-medium sm:col-span-2 lg:col-span-3">HR Manager notes<textarea value={applicationData.hrManagerNotes} onChange={(event) => updateApplicationField('hrManagerNotes', event.target.value)} rows={3} className={`${fieldClass} h-auto py-2`} /></label>
            </div>
          </section>}
        </div>

          {activeTab === 'account' && <div className="mt-5 max-w-md space-y-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <label htmlFor="user-password-input" className="block">
              {editing ? 'Reset password (optional)' : 'Initial password'}
            </label>
            <div className="relative">
              <input
                id="user-password-input"
                type={showPassword ? 'text' : 'password'}
                required={!editing}
                minLength={editing ? 6 : 12}
                maxLength={editing ? 8 : 72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${fieldClass} pr-10`}
                autoComplete="new-password"
                placeholder={editing ? 'Leave blank to keep current password; reset needs 6–8 characters' : 'At least 12 characters'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none dark:text-slate-400 dark:hover:text-slate-200"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>}
        </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-white/10 sm:px-7">
          <button type="button" onClick={() => formDialogRef.current?.close()} className="min-h-11 rounded-md border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#274b38] px-4 text-sm font-medium text-white hover:bg-[#396349] disabled:opacity-60"><Check className="h-4 w-4" />{saving ? 'Saving…' : editing ? 'Save changes' : 'Add employee'}</button>
        </div>
      </form></dialog>}

      <section className="overflow-hidden border-y border-slate-200 bg-white dark:border-white/10 dark:bg-[#202d25]">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="relative w-full sm:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" /><input aria-label="Search employees" placeholder="Search name, email, or branch" value={search} onChange={(event) => setSearch(event.target.value)} className={`${fieldClass} pl-9`} /></div>
          <select aria-label="Filter by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={`${fieldClass} sm:w-52`}><option value="ALL">All roles</option>{availableRoles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f5f4ed] text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-600 dark:bg-white/5 dark:text-slate-400"><tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Status</th>{canManage && <th className="px-4 py-3 text-right">Actions</th>}</tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {loading ? <tr><td colSpan={canManage ? 5 : 4} className="px-4 py-12 text-center text-sm text-slate-500">Loading team…</td></tr> : visibleUsers.map((item) => (
                <tr key={item.id} className="text-slate-700 dark:text-slate-200">
                  <td className="px-4 py-3.5"><div className="flex items-center gap-3">{item.photographUrl ? <img src={item.photographUrl} alt="" className="h-9 w-9 rounded-full border border-slate-200 object-cover dark:border-white/10" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e4ece2] text-sm font-semibold text-[#274b38] dark:bg-emerald-300/10 dark:text-emerald-200"><UserRound className="h-4 w-4" /></span>}<span className="min-w-0"><span className="block font-medium text-slate-900 dark:text-slate-100">{item.fullName}</span><span className="block truncate text-xs text-slate-500 dark:text-slate-400">{item.email}</span></span></div></td>
                  <td className="px-4 py-3.5">{roles.find((entry) => entry.value === item.role)?.label ?? item.role}</td><td className="px-4 py-3.5">{item.branch?.name ?? 'Unassigned'}</td>
                  <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${item.isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-300/10 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'}`}><span className={`h-1.5 w-1.5 rounded-full ${item.isActive ? 'bg-emerald-600 dark:bg-emerald-300' : 'bg-slate-400'}`} />{item.isActive ? 'Active' : 'Inactive'}</span></td>
                  {canManage && <td className="px-4 py-3.5"><div className="flex justify-end gap-2"><button type="button" disabled={!item.isActive || sendingCredentialsId === item.id} onClick={() => void sendCredentials(item)} aria-label={`Send password setup link to ${item.fullName}`} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"><Mail className="h-3.5 w-3.5" />{sendingCredentialsId === item.id ? 'Sending…' : sentCredentialsId === item.id ? 'Sent' : 'Send credentials'}</button><button type="button" onClick={() => openEditUser(item)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"><Pencil className="h-3.5 w-3.5" /> Edit</button><button type="button" onClick={() => void toggleActive(item)} className="h-9 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">{item.isActive ? 'Deactivate' : 'Activate'}</button></div></td>}
                </tr>
              ))}
              {!loading && visibleUsers.length === 0 && <tr><td colSpan={canManage ? 5 : 4} className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400">No employees match your search.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">Showing {visibleUsers.length} of {staff.length} employees</div>
      </section>
    </div>
  )
}
