// src/pages/JoinGroupPage.jsx
// Phase 1 — invite link flow. Full implementation after groups are built.
import { useParams } from 'react-router-dom'

export function JoinGroupPage() {
  const { token } = useParams()
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle px-4">
      <div className="card p-8 w-full max-w-sm text-center">
        <h1 className="font-semibold text-slate-800 mb-2">You've been invited!</h1>
        <p className="text-slate-500 text-sm">Sign in to join this trip group.</p>
        <p className="text-xs text-slate-300 mt-4 font-mono">{token}</p>
      </div>
    </div>
  )
}