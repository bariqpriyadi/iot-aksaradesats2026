import { useEffect, useState, type ReactNode } from 'react'
import { api, ApiError } from '../api/client'
import type { NotifyConfig, NotifyPatch } from '../api/types'
import { useSecurity } from '../security'
import { IS_MOCK } from '../config'
import { Card, Label, Portal, Toggle } from './ui'

/*
 * Settings → Notifikasi HP. The device sends the messages itself through a
 * Telegram bot (docs/API.md, "Notifikasi Telegram"). Viewing is free; every
 * change goes through the PIN like the rest of Settings.
 */

const outline = 'rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50'
const input =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

const REMINDERS = [
  { value: 0, label: 'Tidak diulang' },
  { value: 30, label: 'Tiap 30 menit' },
  { value: 60, label: 'Tiap 1 jam' },
  { value: 180, label: 'Tiap 3 jam' },
]

const errorText = (e: unknown) =>
  e instanceof ApiError ? (e.message ?? e.code) : 'Alat tidak menjawab. Periksa koneksi lalu coba lagi.'

function Row({ title, desc, children }: { title: ReactNode; desc: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-hairline py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

export default function NotifySettings({ onSaved }: { onSaved: (msg: string) => void }) {
  const sec = useSecurity()
  const [cfg, setCfg] = useState<NotifyConfig | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    api.notify().then(setCfg, () => setLoadError(true))
  }, [])

  const configured = !!cfg && cfg.hasToken && cfg.chatId !== ''

  const toggle = (on: boolean) =>
    sec.requirePin(on ? 'menyalakan notifikasi HP' : 'mematikan notifikasi HP', () => {
      if (on && !configured) return setEditing(true)
      setBusy(true)
      api
        .updateNotify({ enabled: on })
        .then((c) => {
          setCfg(c)
          onSaved(on ? 'Notifikasi HP dinyalakan.' : 'Notifikasi HP dimatikan.')
        })
        .catch((e) => setNote({ ok: false, text: errorText(e) }))
        .finally(() => setBusy(false))
    })

  const test = () =>
    sec.requirePin('mengirim pesan uji', () => {
      setBusy(true)
      setNote(null)
      api
        .testNotify()
        .then((r) =>
          setNote(r.ok
            ? {
                ok: true,
                // The simulator never calls Telegram, so do not tell people to check their phone.
                text: IS_MOCK
                  ? 'Simulasi berhasil. Di alat asli, pesan uji akan masuk ke Telegram di HP.'
                  : 'Pesan uji terkirim. Cek Telegram di HP.',
              } : { ok: false, text: `Gagal: ${r.message}` }),
        )
        .catch((e) => setNote({ ok: false, text: errorText(e) }))
        .finally(() => setBusy(false))
    })

  const summary = !cfg
    ? loadError
      ? 'Pengaturan tidak bisa dimuat dari alat.'
      : 'Memuat…'
    : !configured
      ? 'Belum diatur. Hubungkan bot Telegram agar peringatan masuk ke HP.'
      : cfg.enabled
        ? `Aktif · ${[cfg.levels.alert && 'Bahaya', cfg.levels.warning && 'Perhatian'].filter(Boolean).join(' & ') || 'tidak ada level'} dikirim ke chat ${cfg.chatId}`
        : `Mati · tersambung ke chat ${cfg.chatId}`

  return (
    <Card className="p-6">
      <Label>Notifikasi HP</Label>
      <div className="mt-2">
        <Row
          title={
            <span className="inline-flex items-center gap-2">
              <TelegramMark /> Telegram
            </span>
          }
          desc={summary}
        >
          <Toggle on={!!cfg?.enabled} onChange={toggle} />
        </Row>
        <Row
          title="Atur bot & aturan kirim"
          desc="Token bot, chat tujuan, level yang dikirim, pengingat, dan jam tenang."
        >
          <button className={outline} disabled={!cfg} onClick={() => sec.requirePin('mengatur notifikasi HP', () => setEditing(true))}>
            {configured ? 'Ubah' : 'Atur sekarang'}
          </button>
        </Row>
        {configured && (
          <Row title="Kirim pesan uji" desc="Memastikan bot bisa mengirim ke chat tujuan.">
            <button className={outline} disabled={busy} onClick={test}>
              {busy ? 'Mengirim…' : 'Kirim uji'}
            </button>
          </Row>
        )}
        {note && (
          <p
            role="status"
            className={`mt-3 rounded-lg px-3 py-2 text-sm ${note.ok ? 'bg-normal/10 text-foreground' : 'bg-alert/10 text-alert'}`}
          >
            {note.text}
          </p>
        )}
      </div>

      {editing && cfg && (
        <NotifyModal
          cfg={cfg}
          onClose={() => setEditing(false)}
          onSaved={(c) => {
            setCfg(c)
            setEditing(false)
            setNote(null)
            onSaved('Pengaturan notifikasi HP disimpan.')
          }}
        />
      )}
    </Card>
  )
}

function NotifyModal({
  cfg,
  onClose,
  onSaved,
}: {
  cfg: NotifyConfig
  onClose: () => void
  onSaved: (c: NotifyConfig) => void
}) {
  const [token, setToken] = useState('')
  const [clearToken, setClearToken] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [chatId, setChatId] = useState(cfg.chatId)
  const [levels, setLevels] = useState(cfg.levels)
  const [recovery, setRecovery] = useState(cfg.recovery)
  const [reminder, setReminder] = useState(cfg.reminderMinutes)
  const [quiet, setQuiet] = useState(cfg.quiet)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const willHaveToken = token.trim() !== '' || (cfg.hasToken && !clearToken)
  const ready = willHaveToken && chatId.trim() !== ''
  const wasConfigured = cfg.hasToken && cfg.chatId !== ''

  const save = () => {
    const patch: NotifyPatch = {
      chatId: chatId.trim(),
      levels,
      recovery,
      reminderMinutes: reminder,
      quiet,
      // Saving a complete setup switches notifications on; removing the token switches them off.
      enabled: ready ? (wasConfigured ? cfg.enabled : true) : false,
    }
    if (token.trim() !== '') patch.botToken = token.trim()
    else if (clearToken) patch.botToken = ''
    setSaving(true)
    setError(null)
    api
      .updateNotify(patch)
      .then(onSaved)
      .catch((e) => setError(errorText(e)))
      .finally(() => setSaving(false))
  }

  const check = (label: string, on: boolean, set: (v: boolean) => void, hint?: string) => (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" />
      <span className="text-sm">
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 backdrop-blur-sm sm:items-center sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notify-title"
      >
        <div
          className="bfk-rise flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="flex items-center gap-3 border-b border-border px-6 py-4">
            <TelegramMark className="h-7 w-7" />
            <h2 id="notify-title" className="flex-1 font-display text-2xl">
              Notifikasi Telegram
            </h2>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="grid h-9 w-9 place-items-center rounded-full text-xl text-muted-foreground hover:bg-foreground/5"
            >
              ×
            </button>
          </header>

          <div className="space-y-6 overflow-y-auto px-6 py-5">
            <details className="rounded-xl bg-muted/60 px-4 py-3 text-sm" open={!cfg.hasToken}>
              <summary className="cursor-pointer font-medium">Cara membuat bot (5 menit)</summary>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  Di Telegram, buka <b className="text-foreground">@BotFather</b>, kirim <code>/newbot</code>, beri nama. Salin
                  token yang diberikan.
                </li>
                <li>
                  Untuk banyak orang: buat grup, tambahkan bot ke grup. Untuk satu orang: buka bot lalu tekan{' '}
                  <b className="text-foreground">Start</b>.
                </li>
                <li>Kirim pesan apa saja di grup atau ke bot.</li>
                <li>
                  Tempel token di bawah, lalu tekan <b className="text-foreground">Cek chat ID</b>. Cari angka setelah{' '}
                  <code>"chat":{'{'}"id":</code> dan salin ke kolom Chat ID. ID grup diawali tanda minus.
                </li>
              </ol>
            </details>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="nt-token">
                Token bot
              </label>
              <div className="flex gap-2">
                <input
                  id="nt-token"
                  className={input}
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value)
                    setClearToken(false)
                  }}
                  placeholder={cfg.hasToken && !clearToken ? 'Tersimpan di alat · isi untuk mengganti' : '123456789:AA…'}
                />
                <button type="button" className={outline} onClick={() => setShowToken((s) => !s)}>
                  {showToken ? 'Sembunyi' : 'Lihat'}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {token.trim() !== '' ? (
                  <a
                    className="font-medium text-primary hover:underline"
                    href={`https://api.telegram.org/bot${encodeURIComponent(token.trim())}/getUpdates`}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Cek chat ID ↗
                  </a>
                ) : (
                  <span className="text-muted-foreground">Token disimpan di alat dan tidak pernah ditampilkan lagi.</span>
                )}
                {cfg.hasToken && !clearToken && token === '' && (
                  <button type="button" className="text-alert hover:underline" onClick={() => setClearToken(true)}>
                    Hapus token
                  </button>
                )}
                {clearToken && <span className="text-alert">Token akan dihapus saat disimpan.</span>}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="nt-chat">
                Chat ID
              </label>
              <input
                id="nt-chat"
                className={input}
                inputMode="numeric"
                value={chatId}
                onChange={(e) => setChatId(e.target.value.replace(/[^\d-]/g, ''))}
                placeholder="contoh: -1001234567890"
              />
            </div>

            <div>
              <div className="text-sm font-medium">Yang dikirim</div>
              {check('Bahaya', levels.alert, (v) => setLevels({ ...levels, alert: v }), 'Selalu dikirim, juga saat jam tenang.')}
              {check('Perhatian', levels.warning, (v) => setLevels({ ...levels, warning: v }))}
              {check('Kabari saat sudah normal kembali', recovery, setRecovery)}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="nt-rem">
                Pengingat jika belum selesai
              </label>
              <select id="nt-rem" className={input} value={reminder} onChange={(e) => setReminder(Number(e.target.value))}>
                {REMINDERS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">Jam tenang</div>
                  <div className="text-xs text-muted-foreground">Hanya Bahaya yang dikirim di jam ini.</div>
                </div>
                <Toggle on={quiet.enabled} onChange={(v) => setQuiet({ ...quiet, enabled: v })} />
              </div>
              {quiet.enabled && (
                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    aria-label="Mulai jam tenang"
                    className={input}
                    value={quiet.start}
                    onChange={(e) => setQuiet({ ...quiet, start: e.target.value })}
                  />
                  <span className="text-sm text-muted-foreground">sampai</span>
                  <input
                    type="time"
                    aria-label="Selesai jam tenang"
                    className={input}
                    value={quiet.end}
                    onChange={(e) => setQuiet({ ...quiet, end: e.target.value })}
                  />
                </div>
              )}
            </div>

            {error && <p className="rounded-lg bg-alert/10 px-3 py-2 text-sm text-alert">{error}</p>}
          </div>

          <footer className="flex gap-3 border-t border-border px-6 py-4">
            <button onClick={onClose} className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted">
              Batal
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </footer>
        </div>
      </div>
    </Portal>
  )
}

/** Paper-plane mark in Telegram blue, drawn here so no logo file is shipped to the ESP32. */
function TelegramMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#29a9eb" />
      <path d="M5.4 11.8l11.3-4.4c.5-.2 1 .1.8.9l-1.9 9c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.3-.1L8.4 13.6l-2.8-.9c-.6-.2-.6-.6.1-.9z" fill="#fff" />
    </svg>
  )
}
