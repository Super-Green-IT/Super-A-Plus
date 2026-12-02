import {
  LayoutDashboard,
  Users,
  UserCog,
  CreditCard,
  HandCoins,
  BarChart3,
  Settings,
  Landmark,
  ClockAlert,
  Building2,
} from 'lucide-react'
import type { Permission } from '@/lib/auth/permissions'
import type { Role } from '@/types'

export interface NavItem {
  label: string
  href: string
  icon: typeof Building2
  permission?: Permission | null
  allowedRoles?: Role[]
  badge?: string
  underMaintenance?: boolean
}

export const navItems: NavItem[] = [
  { label: 'Branch Management', href: '/settings/branches', icon: Building2 },
  { label: 'Employee Management', href: '/settings/users', icon: UserCog, allowedRoles: ['ADMIN', 'BRANCH_MANAGER'] },
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, underMaintenance: true },
  { label: 'Members', href: '/members', icon: Users, permission: 'members:create', underMaintenance: true },
  { label: 'Loans', href: '/loans', icon: CreditCard, permission: 'loans:view', underMaintenance: true },
  { label: 'Collections', href: '/collections', icon: HandCoins, permission: 'collections:create', underMaintenance: true },
  {
    label: 'Accounting',
    href: '/accounting',
    icon: Landmark,
    allowedRoles: ['ADMIN', 'BRANCH_MANAGER', 'ACCOUNTANT'],
    underMaintenance: true,
  },
  { label: 'Arrears', href: '/arrears', icon: ClockAlert, permission: 'loans:view', underMaintenance: true },
  { label: 'Reports', href: '/reports', icon: BarChart3, permission: 'reports:view', underMaintenance: true },
  { label: 'Settings', href: '/settings', icon: Settings, permission: 'settings:manage', underMaintenance: true },
]
