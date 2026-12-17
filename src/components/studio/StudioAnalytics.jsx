
import { useMemo, useState } from 'react'
import {
  BarChart3,
  Eye,
  Heart,
  Users,
  TrendingUp,
  TrendingDown,
  Clock,
  Video,
  Music2,
  BookOpen,
  RefreshCw,
  Activity,
} from 'lucide-react'

export default function StudioAnalytics({
  analytics = {},
  loading = false,
  onRefresh,
  onPeriodChange,
}) {
  const [period, setPeriod] = useState('28d')

  const metrics = analytics.metrics || {}

  const handlePeriodChange = (value) => {
    setPeriod(value)
    onPeriodChange?.(value)
  }

  const contentPerformance = useMemo(() => {
    return analytics.contentPerformance || [
      {
        label: 'Videos',
        views: metrics.videoViews || 0,
        icon: Video,
      },
      {
        label: 'Shorts',
        views: metrics.shortViews || 0,
        icon: Activity,
      },
      {
        label: 'Manga',
        views: metrics.mangaViews || 0,
        icon: BookOpen,
      },
      {
        label: 'Music',
        views: metrics.musicViews || 0,
        icon: Music2,
      },
    ]
  }, [analytics.contentPerformance, metrics])

  const maxViews = Math.max(
    ...contentPerformance.map((item) => Number(item.views || 0)),
    1
  )

  const stats = [
    {
      label: 'Total Views',
      value: metrics.views ?? 0,
      change: metrics.viewsChange,
      icon: Eye,
    },
    {
      label: 'Subscribers',
      value: metrics.subscribers ?? 0,
      change: metrics.subscribersChange,
      icon: Users,
    },
    {
      label: 'Likes',
      value: metrics.likes ?? 0,
      change: metrics.likesChange,
      icon: Heart,
    },
    {
      label: 'Watch Time',
      value: metrics.watchTime ?? '0 hrs',
      change: metrics.watchTimeChange,
      icon: Clock,
    },
  ]

  return (
    <div className="space-y-8 text-white">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-orange-400">
            <BarChart3 size={20} />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">
              Creator Studio
            </span>
          </div>

          <h1 className="text-3xl font-black sm:text-4xl">
            Analytics
          </h1>

          <p className="mt-2 text-sm text-white/50">
            Understand your audience and track your content performance.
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

      <div className="flex flex-wrap gap-2">
        {[
          { label: '7 days', value: '7d' },
          { label: '28 days', value: '28d' },
          { label: '90 days', value: '90d' },
          { label: 'All time', value: 'all' },
        ].map((item) => (
          <button
            key={item.value}
            onClick={() => handlePeriodChange(item.value)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              period === item.value
                ? 'bg-orange-500 text-black'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <RefreshCw size={30} className="animate-spin text-orange-400" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon
              const change = Number(stat.change || 0)
              const positive = change >= 0

              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      {stat.label}
                    </span>

                    <span className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
                      <Icon size={20} />
                    </span>
                  </div>

                  <p className="text-3xl font-black">
                    {typeof stat.value === 'number'
                      ? stat.value.toLocaleString()
                      : stat.value}
                  </p>

                  {stat.change !== undefined && (
                    <div
                      className={`mt-3 flex items-center gap-1 text-xs ${
                        positive ? 'text-green-400' : 'text-red-400'
                      }`}
                    >
                      {positive ? (
                        <TrendingUp size={14} />
                      ) : (
                        <TrendingDown size={14} />
                      )}

                      {Math.abs(change)}% compared with previous period
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-6">
                <h2 className="text-lg font-bold">Content Performance</h2>
                <p className="mt-1 text-sm text-white/45">
                  Views across your content categories
                </p>
              </div>

              <div className="space-y-6">
                {contentPerformance.map((item) => {
                  const Icon = item.icon || Activity
                  const views = Number(item.views || 0)
                  const percentage = (views / maxViews) * 100

                  return (
                    <div key={item.label}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sm text-white/70">
                          <Icon size={16} className="text-orange-400" />
                          {item.label}
                        </span>

                        <span className="text-sm font-bold">
                          {views.toLocaleString()}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-orange-600 to-orange-400 transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-6">
                <h2 className="text-lg font-bold">Audience Overview</h2>
                <p className="mt-1 text-sm text-white/45">
                  Your audience engagement summary
                </p>
              </div>

              <div className="space-y-4">
                <AudienceItem
                  label="Subscribers gained"
                  value={metrics.subscribersGained ?? 0}
                />

                <AudienceItem
                  label="Subscribers lost"
                  value={metrics.subscribersLost ?? 0}
                />

                <AudienceItem
                  label="Comments"
                  value={metrics.comments ?? 0}
                />

                <AudienceItem
                  label="Shares"
                  value={metrics.shares ?? 0}
                />

                <AudienceItem
                  label="Engagement rate"
                  value={`${metrics.engagementRate ?? 0}%`}
                />
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
                <TrendingUp size={22} />
              </div>

              <div>
                <h2 className="font-bold">Creator Insights</h2>
                <p className="text-sm text-white/45">
                  Helpful information about your channel
                </p>
              </div>
            </div>

            {analytics.insights?.length ? (
              <div className="space-y-3">
                {analytics.insights.map((insight, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-white/5 bg-black/20 p-4 text-sm leading-6 text-white/70"
                  >
                    {insight}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 p-6 text-center">
                <p className="text-sm text-white/50">
                  Insights will appear when your analytics service supplies
                  enough performance data.
                </p>
              </div>
            )}
          </section>
        </>
      )}

      <div className="rounded-2xl border border-orange-500/10 bg-gradient-to-r from-orange-500/10 to-transparent p-5">
        <p className="text-sm leading-6 text-white/55">
          Analytics currently displays data supplied through the
          <code className="mx-1 text-orange-300">analytics</code>
          prop. Connect your Supabase queries to show real channel
          performance instead of placeholder values.
        </p>
      </div>
    </div>
  )
}

function AudienceItem({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/5 bg-black/20 px-4 py-3">
      <span className="text-sm text-white/55">{label}</span>
      <span className="font-bold">{typeof value === 'number' ? value.toLocaleString() : value}</span>
    </div>
  )
}
