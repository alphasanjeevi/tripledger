import { useState } from 'react'
import { Link2, Copy, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function InviteLinkBox({ inviteToken, className }) {
  const [copied, setCopied] = useState(false)

  const inviteUrl = `${window.location.origin}/join/${inviteToken}`

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Fallback for browsers that don't support clipboard API
      const el = document.createElement('textarea')
      el.value = inviteUrl
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  return (
    <div className={cn('rounded-xl border border-slate-200 bg-slate-50 p-3', className)}>
      <div className="flex items-center gap-2 mb-2">
        <Link2 size={13} className="text-slate-400" />
        <span className="text-xs font-medium text-slate-600">Invite link</span>
      </div>

      <div className="flex items-center gap-2">
        <p className="text-xs text-slate-500 font-mono truncate flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
          {inviteUrl}
        </p>
        <button
          onClick={handleCopy}
          className={cn(
            'flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200',
            copied
              ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          )}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      <p className="text-[11px] text-slate-400 mt-2">
        Share this link with friends to invite them to this trip
      </p>
    </div>
  )
}