import { useMemo } from 'react'
import { loadData, getTotals, getDaysLeft, TARGETS } from '../utils/storage'
import './Progress.css'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function metTargets(entry) {
  return !!entry && entry.quantDone >= 10 && entry.varcDone >= 5 && entry.lrdiDone >= 5
}

function calcStreak(data) {
  const d = new Date()
  // If today's entry hasn't met targets (or doesn't exist), start from yesterday
  if (!metTargets(data[dateKey(d)])) {
    d.setDate(d.getDate() - 1)
  }
  let streak = 0
  while (metTargets(data[dateKey(d)])) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

function getLastNDates(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return dateKey(d)
  })
}

function parseDateStr(ds) {
  const [y, m, d] = ds.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export default function Progress() {
  const data = useMemo(() => loadData(), [])
  const totals = getTotals(data)
  const daysLeft = getDaysLeft()
  const streak = useMemo(() => calcStreak(data), [data])
  const last7 = useMemo(() => getLastNDates(7), [])
  const last30 = useMemo(() => getLastNDates(30), [])

  const totalDays = Object.keys(data).length
  const totalHours = Object.values(data).reduce(
    (sum, d) => sum + (d.afternoonHrs ?? 0) + (d.eveningHrs ?? 0),
    0
  )

  const subjects = [
    { key: 'quant', label: 'Quant',     done: totals.quantDone, target: TARGETS.quant },
    { key: 'varc',  label: 'VARC',      done: totals.varcDone,  target: TARGETS.varc  },
    { key: 'lrdi',  label: 'LRDI',      done: totals.lrdiDone,  target: TARGETS.lrdi  },
  ]
  const totalCompleted = subjects.reduce((sum, s) => sum + s.done, 0)
  const totalTarget = subjects.reduce((sum, s) => sum + s.target, 0)
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalCompleted / totalTarget) * 100)) : 0
  const effortSeries = last30.map(ds => {
    const entry = data[ds]
    const quant = Math.min((entry?.quantDone ?? 0) / 10, 1)
    const varc = Math.min((entry?.varcDone ?? 0) / 5, 1)
    const lrdi = Math.min((entry?.lrdiDone ?? 0) / 5, 1)
    return {
      date: ds,
      score: Math.round(((quant + varc + lrdi) / 3) * 100),
      logged: !!entry,
    }
  })
  const avg = values => values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0
  const previous7Avg = avg(effortSeries.slice(16, 23).map(point => point.score))
  const last7Avg = avg(effortSeries.slice(23).map(point => point.score))
  const isTrendingUp = last7Avg > previous7Avg
  const avg30 = Math.round(avg(effortSeries.map(point => point.score)))
  const best30 = Math.max(0, ...effortSeries.map(point => point.score))
  const logged30 = effortSeries.filter(point => point.logged).length
  const chartW = 320
  const chartH = 112
  const chartPoints = effortSeries.map((point, index) => ({
    x: (index / Math.max(effortSeries.length - 1, 1)) * chartW,
    y: chartH - (point.score / 100) * chartH,
  }))
  const chartLine = chartPoints.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
  ).join(' ')
  const chartArea = chartPoints.length
    ? `${chartLine} L ${chartW} ${chartH} L 0 ${chartH} Z`
    : ''
  const formatAxisLabel = ds => {
    const d = parseDateStr(ds)
    return `${d.getDate()}/${d.getMonth() + 1}`
  }

  return (
    <div className="progress-page">
      <header className="progress-mobile-header" hidden>
        <div>
          <h1>Scoreboard</h1>
          <p>CAT 2026 target</p>
        </div>
        <span>{daysLeft} days</span>
      </header>

      <h1 className="scoreboard-title">SCOREBOARD</h1>

      <section className="pg-card progress-mobile-effort-card" hidden>
        <div className="mobile-effort-head">
          <span>Overall completion</span>
          <strong>{overallPct}<small>%</small></strong>
        </div>
        <div className="mobile-effort-track">
          <div className="mobile-effort-fill" style={{ width: `${overallPct}%` }} />
        </div>
        <div className="mobile-effort-meta">
          <span>{streak} day{streak !== 1 ? 's' : ''} streak</span>
          <span>{totalCompleted.toLocaleString()} problems done</span>
        </div>
      </section>

      <section className="pg-card progress-mobile-chart-card" hidden>
        <div className="mobile-chart-head">
          <div>
            <h2>Effort Score</h2>
            <p>Last 30 days</p>
          </div>
          <span>{isTrendingUp ? 'trending up' : 'steady'}</span>
        </div>
        <svg className="mobile-effort-chart" viewBox={`0 0 ${chartW} ${chartH}`} preserveAspectRatio="none" aria-label="Effort score last 30 days">
          <defs>
            <linearGradient id="progressEffortArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[25, 50, 75].map(value => {
            const y = chartH - (value / 100) * chartH
            return <line key={value} x1="0" y1={y} x2={chartW} y2={y} />
          })}
          <path className="mobile-effort-chart-area" d={chartArea} />
          <path className="mobile-effort-chart-line" d={chartLine} />
        </svg>
        <div className="mobile-chart-axis">
          <span>{formatAxisLabel(last30[0])}</span>
          <span>{formatAxisLabel(last30[Math.floor(last30.length / 2)])}</span>
          <span>Today</span>
        </div>
      </section>

      <section className="pg-card progress-mobile-journey-card" hidden>
        <div>
          <span>Journey Score</span>
          <strong>{avg30}<small>/100 avg</small></strong>
        </div>
        <div>
          <span>Best</span>
          <strong>{best30}<small>/100</small></strong>
        </div>
        <div>
          <span>Logged</span>
          <strong>{logged30}<small>/30</small></strong>
        </div>
      </section>

      {/* Progress bars */}
      <section className="pg-card progress-score-card">
        {subjects.map(({ key, label, done, target }) => {
          const pct = Math.min(100, Math.round((done / target) * 100))
          const remaining = Math.max(0, target - done)
          const perDay = daysLeft > 0 ? Math.ceil(remaining / daysLeft) : null
          return (
            <div key={key} className="progress-block">
              <div className="progress-header">
                <span className="progress-label">{label}</span>
                <span className="progress-fraction">
                  {done.toLocaleString()} / {target.toLocaleString()}
                </span>
                <span className="progress-pct">{pct}%</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <p className="progress-note">
                {remaining === 0
                  ? 'Target reached!'
                  : perDay !== null
                  ? `${remaining.toLocaleString()} remaining — need ${perDay}/day to finish on time`
                  : `${remaining.toLocaleString()} remaining`}
              </p>
            </div>
          )
        })}
      </section>

      {/* Streak */}
      <section className="pg-card streak-card">
        <h2 className="pg-section-title">STREAK</h2>
        <div className="streak-block">
          <span className="streak-number">{streak}</span>
          <span className="streak-unit">day{streak !== 1 ? 's' : ''}</span>
        </div>
        <p className="streak-sub">consecutive days hitting all daily targets</p>
      </section>

      {/* This week */}
      <section className="pg-card week-card">
        <h2 className="pg-section-title">THIS WEEK</h2>
        <div className="week-row">
          {last7.map(ds => {
            const entry = data[ds]
            const status = entry === undefined ? 'none' : metTargets(entry) ? 'met' : 'missed'
            const d = parseDateStr(ds)
            return (
              <div key={ds} className="week-day">
                <div className={`week-circle week-circle--${status}`} />
                <span className="week-label">{DAY_LABELS[d.getDay()]}</span>
                <span className="week-date">{d.getDate()}</span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Stats */}
      <section className="pg-card stats-card">
        <div className="stat-item">
          <span className="stat-value">{totalDays}</span>
          <span className="stat-label">Days Tracked</span>
        </div>
        <div className="stat-divider" />
        <div className="stat-item">
          <span className="stat-value">{totalHours % 1 === 0 ? totalHours : totalHours.toFixed(1)}</span>
          <span className="stat-label">Study Hours</span>
        </div>
      </section>
    </div>
  )
}
