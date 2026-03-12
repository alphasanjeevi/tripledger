import { useState, useEffect } from 'react'
import { Download, X, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'

// ─── InstallPrompt ─────────────────────────────────────────────────────────────
// Shows a native-feeling banner to prompt users to install TripLedger as a PWA.
//
// HOW PWA install works:
//   Android Chrome fires the `beforeinstallprompt` event before showing the
//   native install prompt. We intercept it, store it, and show our own UI.
//   When the user taps Install, we call prompt.prompt() which triggers the
//   native dialog.
//
//   iOS Safari doesn't fire this event (Apple doesn't support the install API).
//   Instead we detect iOS and show manual instructions: "tap Share → Add to Home Screen"
//
// When to show:
//   - Only on mobile (no point on desktop for this app)
//   - Only if not already installed (standalone mode check)
//   - Only once per session (dismissed = gone for the day)

export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null)
  const [showIosHint,  setShowIosHint]  = useState(false)
  const [dismissed,    setDismissed]    = useState(false)
  const [installed,    setInstalled]    = useState(false)

  useEffect(() => {
    // Already running as installed PWA — don't show banner
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true)
      return
    }

    // Check iOS
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const isSafari = /safari/i.test(navigator.userAgent) && !/chrome/i.test(navigator.userAgent)

    if (isIos && isSafari) {
      // Show after a short delay so it doesn't appear immediately on load
      const t = setTimeout(() => setShowIosHint(true), 3000)
      return () => clearTimeout(t)
    }

    // Android / Chrome: capture the install event
    function handleBeforeInstall(e) {
      e.preventDefault()  // stop browser's default mini-infobar
      setInstallEvent(e)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)

    // Clean up
    window.addEventListener('appinstalled', () => {
      setInstalled(true)
      setInstallEvent(null)
    })

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
    }
  }, [])

  async function handleInstall() {
    if (!installEvent) return
    installEvent.prompt()
    const { outcome } = await installEvent.userChoice
    if (outcome === 'accepted') {
      setInstalled(true)
    }
    setInstallEvent(null)
  }

  // Don't render anything if: installed, dismissed, or no trigger
  if (installed || dismissed) return null
  if (!installEvent && !showIosHint) return null

  // ── iOS hint ─────────────────────────────────────────────────────────────
  if (showIosHint) {
    return (
      <div className={cn(
        'fixed bottom-4 left-4 right-4 z-50',
        'bg-slate-900 text-white rounded-2xl shadow-2xl p-4',
        'flex items-start gap-3 animate-fade-in'
      )}>
        <Smartphone size={20} className="text-sky-400 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">Install TripLedger</p>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            Tap <span className="text-white font-medium">Share</span> then{' '}
            <span className="text-white font-medium">Add to Home Screen</span> for the best experience.
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-slate-500 hover:text-slate-300 flex-shrink-0"
        >
          <X size={16} />
        </button>
      </div>
    )
  }

  // ── Android / Chrome banner ───────────────────────────────────────────────
  return (
    <div className={cn(
      'fixed bottom-4 left-4 right-4 z-50',
      'bg-white border border-slate-200 rounded-2xl shadow-2xl p-4',
      'flex items-center gap-3 animate-fade-in'
    )}>
      {/* App icon */}
      <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center flex-shrink-0">
        <span className="text-white text-lg">✈️</span>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800">Install TripLedger</p>
        <p className="text-xs text-slate-500">Add to home screen for quick access</p>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={() => setDismissed(true)}
          className="text-slate-400 hover:text-slate-600 p-1"
        >
          <X size={15} />
        </button>
        <button
          onClick={handleInstall}
          className="flex items-center gap-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-colors"
        >
          <Download size={13} />
          Install
        </button>
      </div>
    </div>
  )
}