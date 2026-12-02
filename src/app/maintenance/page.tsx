import Link from 'next/link'
import { ArrowRight, Wrench } from 'lucide-react'

export default function MaintenancePage() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-3xl flex-col justify-center py-10">
      <div className="flex h-12 w-12 items-center justify-center rounded-md border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-300/25 dark:bg-amber-300/10 dark:text-amber-200">
        <Wrench className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-slate-800 dark:text-slate-100 sm:text-3xl">
        This section is under maintenance
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
        Access to this section is temporarily restricted while we work on the system. Branch Management and Employee Management are still available.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/settings/branches" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2">
          Branch Management <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/settings/users" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:border-white/15 dark:bg-[#202d25] dark:text-slate-100 dark:hover:bg-white/10">
          Employee Management <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
