
import { useState } from 'react'
import {
  Settings,
  User,
  Globe,
  Bell,
  Shield,
  Save,
  RefreshCw,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react'

export default function StudioSettings({
  settings = {},
  loading = false,
  saving = false,
  onSave,
  onRefresh,
}) {
  const [form, setForm] = useState({
    channelName: settings.channelName || '',
    handle: settings.handle || '',
    description: settings.description || '',
    website: settings.website || '',
    visibility: settings.visibility || 'public',
    allowComments: settings.allowComments ?? true,
    notifyComments: settings.notifyComments ?? true,
    notifySubscribers: settings.notifySubscribers ?? true,
    notifyLikes: settings.notifyLikes ?? false,
    showAnalytics: settings.showAnalytics ?? true,
    showSubscriberCount: settings.showSubscriberCount ?? true,
  })

  const [saved, setSaved] = useState(false)

  const updateField = (key, value) => {
    setSaved(false)
    setForm((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const handleSave = async () => {
    if (!onSave) return

    try {
      await onSave(form)
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-orange-400">
        <RefreshCw size={30} className="animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8 text-white">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-orange-400">
            <Settings size={20} />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">
              Creator Studio
            </span>
          </div>

          <h1 className="text-3xl font-black sm:text-4xl">
            Studio Settings
          </h1>

          <p className="mt-2 text-sm text-white/50">
            Customize your creator profile and studio preferences.
          </p>
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold transition hover:bg-white/10"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        )}
      </div>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
            <User size={22} />
          </div>

          <div>
            <h2 className="font-bold">Creator Profile</h2>
            <p className="text-sm text-white/45">
              Manage how your creator channel appears.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <Field label="Channel Name">
            <input
              value={form.channelName}
              onChange={(e) => updateField('channelName', e.target.value)}
              placeholder="Your channel name"
              className={inputClass}
            />
          </Field>

          <Field label="Handle">
            <input
              value={form.handle}
              onChange={(e) => updateField('handle', e.target.value)}
              placeholder="@yourhandle"
              className={inputClass}
            />
          </Field>

          <Field label="Channel Description">
            <textarea
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Tell people about your channel..."
              rows={4}
              className={`${inputClass} resize-y`}
            />
          </Field>

          <Field label="Website">
            <div className="relative">
              <Globe
                size={17}
                className="absolute left-4 top-4 text-white/40"
              />

              <input
                value={form.website}
                onChange={(e) => updateField('website', e.target.value)}
                placeholder="https://yourwebsite.com"
                className={`${inputClass} pl-11`}
              />
            </div>
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
            <Shield size={22} />
          </div>

          <div>
            <h2 className="font-bold">Privacy & Visibility</h2>
            <p className="text-sm text-white/45">
              Choose what viewers can see.
            </p>
          </div>
        </div>

        <Field label="Channel Visibility">
          <select
            value={form.visibility}
            onChange={(e) => updateField('visibility', e.target.value)}
            className={inputClass}
          >
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </Field>

        <div className="mt-5 space-y-3">
          <Toggle
            label="Show subscriber count"
            description="Display your subscriber count on your channel."
            checked={form.showSubscriberCount}
            onChange={(value) => updateField('showSubscriberCount', value)}
          />

          <Toggle
            label="Show public analytics"
            description="Allow viewers to see selected public performance information."
            checked={form.showAnalytics}
            onChange={(value) => updateField('showAnalytics', value)}
          />

          <Toggle
            label="Allow comments"
            description="Allow viewers to comment on eligible content."
            checked={form.allowComments}
            onChange={(value) => updateField('allowComments', value)}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
            <Bell size={22} />
          </div>

          <div>
            <h2 className="font-bold">Notifications</h2>
            <p className="text-sm text-white/45">
              Choose which creator updates you want.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <Toggle
            label="New comments"
            description="Receive updates when viewers comment."
            checked={form.notifyComments}
            onChange={(value) => updateField('notifyComments', value)}
          />

          <Toggle
            label="New subscribers"
            description="Receive updates when people subscribe."
            checked={form.notifySubscribers}
            onChange={(value) => updateField('notifySubscribers', value)}
          />

          <Toggle
            label="Content likes"
            description="Receive updates about likes on your content."
            checked={form.notifyLikes}
            onChange={(value) => updateField('notifyLikes', value)}
          />
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-white/40">
          Changes only persist when connected to your settings service.
        </p>

        <button
          onClick={handleSave}
          disabled={!onSave || saving}
          className="flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <RefreshCw size={18} className="animate-spin" />
          ) : saved ? (
            <Check size={18} />
          ) : (
            <Save size={18} />
          )}

          {saving ? 'Saving...' : saved ? 'Saved' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-orange-500/60'

function Field({ label, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-white/70">{label}</span>
      {children}
    </label>
  )
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/5 bg-black/20 p-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-white/40">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? 'bg-orange-500' : 'bg-white/15'
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  )
}
