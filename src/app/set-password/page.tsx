'use client'

import { use, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = use(searchParams)
  return <SetPasswordForm token={token} />
}

function SetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [complete, setComplete] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/auth/set-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to set password')
      setComplete(true)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to set password')
    } finally {
      setSaving(false)
    }
  }

  return <main className="flex min-h-dvh items-center justify-center bg-[#eef1ec] px-4 py-8 text-slate-800"><section className="w-full max-w-md border-y border-slate-200 bg-white px-6 py-8 sm:px-9"><h1 className="text-2xl font-semibold">Set your password</h1>{complete ? <><p className="mt-3 text-sm text-slate-600">Your password has been set. You can now sign in.</p><button onClick={() => router.push('/login')} className="mt-6 min-h-11 w-full rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white">Go to sign in</button></> : <><p className="mt-2 text-sm text-slate-600">Choose a new password with at least 12 characters.</p>{error && <p role="alert" className="mt-4 border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-medium">New password<input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-md border border-slate-300 px-3" /></label><button disabled={saving || !token} className="min-h-11 w-full rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Set password'}</button>{!token && <p role="alert" className="text-sm text-rose-700">This password setup link is missing or invalid.</p>}</form></>}</section></main>
}
