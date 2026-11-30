'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { ChevronDown, BarChart2, TrendingUp, Plus } from 'lucide-react'
import { useTestScoreStore, type TestScore } from '@/stores/useTestScoreStore'
import { useHabitStore } from '@/stores/useHabitStore'

export interface AnalyticsChartProps {
  onManageTests?: () => void
}

interface ChartPoint {
  id: number
  title: string
  percentile: number
  isFallbackPct: boolean
  scoreObtained: number
  totalScore: number
  rank?: number | null
  accuracyRate?: number | null
  examDate: string
  x: number
  y: number
}

interface ExamSeriesGroup {
  key: string
  name: string
  items: TestScore[]
  latestPercentile: number
  latestIsFallback: boolean
  bestPercentile: number
  avgAccuracy: number | null
  latestRank: number | null
}

const formatDecimal = (val: number): string => {
  const rounded = Math.round(val * 100) / 100
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2).replace(/0$/, '')
}

const getExamGroupMeta = (score: TestScore): { key: string; name: string } => {
  if (score.exam && typeof score.exam === 'object') {
    return {
      key: `exam-${score.exam.id}`,
      name: score.exam.title,
    }
  }
  if (typeof score.exam === 'number') {
    return {
      key: `exam-${score.exam}`,
      name: score.examName || score.subject || `Exam #${score.exam}`,
    }
  }
  const fallbackName = score.examName || score.subject || score.title || 'General'
  return {
    key: `legacy-${fallbackName.toLowerCase().replace(/\s+/g, '-')}`,
    name: fallbackName,
  }
}

export const AnalyticsChart: React.FC<AnalyticsChartProps> = ({ onManageTests }) => {
  const [activeTab, setActiveTab] = useState<'habits' | 'tests'>('habits')
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>('')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const { scores, exams, fetchScores, fetchExams } = useTestScoreStore()
  const { fetchHabits } = useHabitStore()

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      void fetchScores({ limit: 100 })
      void fetchExams()
      void fetchHabits()
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [fetchScores, fetchExams, fetchHabits])

  // Map examId -> title so even offline/depth=0 scores show proper Exam titles
  const examTitleMap = useMemo(() => {
    const map = new Map<number, string>()
    exams.forEach((ex) => map.set(ex.id, ex.title))
    return map
  }, [exams])

  // Group scores strictly by relational Exam FK (falling back cleanly to legacy examName/subject)
  const examGroups: ExamSeriesGroup[] = useMemo(() => {
    if (!scores || scores.length === 0) return []

    const grouped = new Map<string, { name: string; items: TestScore[] }>()
    scores.forEach((s) => {
      const meta = getExamGroupMeta(s)
      if (typeof s.exam === 'number' && examTitleMap.has(s.exam)) {
        meta.name = examTitleMap.get(s.exam)!
      }
      if (!grouped.has(meta.key)) {
        grouped.set(meta.key, { name: meta.name, items: [] })
      }
      grouped.get(meta.key)!.items.push(s)
    })

    const result: ExamSeriesGroup[] = []
    grouped.forEach(({ name, items }, key) => {
      // Sort chronologically ascending for time-series plotting
      const ordered = [...items].sort((a, b) => {
        const da = new Date(a.examDate || a.createdAt || 0).getTime()
        const db = new Date(b.examDate || b.createdAt || 0).getTime()
        return da - db
      })

      const latest = ordered[ordered.length - 1]
      const latestVal =
        latest?.percentile ??
        latest?.percentage ??
        (latest && latest.totalScore > 0
          ? Math.round((latest.scoreObtained / latest.totalScore) * 10000) / 100
          : 0)

      const bestVal = ordered.reduce((max, item) => {
        const v =
          item.percentile ??
          item.percentage ??
          (item.totalScore > 0 ? (item.scoreObtained / item.totalScore) * 100 : 0)
        return v > max ? v : max
      }, 0)

      const accItems = ordered.filter((it) => it.accuracyRate != null)
      const avgAcc =
        accItems.length > 0
          ? Math.round(
              (accItems.reduce((sum, it) => sum + Number(it.accuracyRate ?? 0), 0) /
                accItems.length) *
                100,
            ) / 100
          : null

      result.push({
        key,
        name,
        items: ordered,
        latestPercentile: latestVal,
        latestIsFallback: latest?.percentile == null,
        bestPercentile: bestVal,
        avgAccuracy: avgAcc,
        latestRank: latest?.rank ?? null,
      })
    })

    return result
  }, [scores, examTitleMap])

  const activeGroupKey =
    selectedGroupKey && examGroups.some((g) => g.key === selectedGroupKey)
      ? selectedGroupKey
      : examGroups[0]?.key || ''

  const currentGroup = examGroups.find((g) => g.key === activeGroupKey) || null

  // Compute SVG geometry for Y-axis = Percentile (0..100 decimal precision)
  const chartGeometry = useMemo(() => {
    if (!currentGroup || currentGroup.items.length === 0) return null

    const visibleItems = currentGroup.items.slice(-8)
    const leftPad = 36
    const rightPad = 14
    const topPad = 16
    const bottomPad = 24
    const svgWidth = 320
    const svgHeight = 140
    const plotWidth = svgWidth - leftPad - rightPad
    const plotHeight = svgHeight - topPad - bottomPad

    const points: ChartPoint[] = visibleItems.map((item, idx) => {
      const hasExplicitPercentile = item.percentile != null
      const rawValue = hasExplicitPercentile
        ? Number(item.percentile)
        : item.percentage != null
        ? Number(item.percentage)
        : item.totalScore > 0
        ? (item.scoreObtained / item.totalScore) * 100
        : 0

      const clamped = Math.min(100, Math.max(0, Number.isFinite(rawValue) ? rawValue : 0))
      const x =
        visibleItems.length === 1
          ? leftPad + plotWidth / 2
          : leftPad + (idx / (visibleItems.length - 1)) * plotWidth
      const y = topPad + plotHeight - (clamped / 100) * plotHeight

      return {
        id: item.id,
        title: item.title || item.examName || `Test ${idx + 1}`,
        percentile: clamped,
        isFallbackPct: !hasExplicitPercentile,
        scoreObtained: item.scoreObtained,
        totalScore: item.totalScore,
        rank: item.rank ?? null,
        accuracyRate: item.accuracyRate ?? null,
        examDate: item.examDate,
        x,
        y,
      }
    })

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ')

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(topPad + plotHeight).toFixed(1)} L ${points[0].x.toFixed(1)} ${(topPad + plotHeight).toFixed(1)} Z`
        : ''

    return {
      leftPad,
      topPad,
      plotWidth,
      plotHeight,
      svgWidth,
      svgHeight,
      points,
      linePath,
      areaPath,
    }
  }, [currentGroup])

  const activePoint =
    chartGeometry && hoveredIdx !== null
      ? chartGeometry.points[hoveredIdx]
      : chartGeometry?.points[chartGeometry.points.length - 1] ?? null

  return (
    <div className="hud-card corner-brackets p-4 sm:p-5">
      {/* Tab Toggle & Relational Exam Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-black/30 border border-slate-200 dark:border-[#00f0ff]/10">
          <button
            type="button"
            onClick={() => setActiveTab('habits')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-hud text-[9px] tracking-[1px] uppercase transition-all cursor-pointer ${
              activeTab === 'habits'
                ? 'bg-white text-sky-700 shadow-xs border border-sky-200 dark:border-transparent dark:bg-[#00f0ff]/10 dark:text-[#00f0ff] dark:shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-500 dark:hover:text-slate-300'
            }`}
          >
            <BarChart2 className="w-3 h-3" />
            OPS TEMPO
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tests')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-hud text-[9px] tracking-[1px] uppercase transition-all cursor-pointer ${
              activeTab === 'tests'
                ? 'bg-white text-sky-700 shadow-xs border border-sky-200 dark:border-transparent dark:bg-[#00f0ff]/10 dark:text-[#00f0ff] dark:shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-500 dark:hover:text-slate-300'
            }`}
          >
            <TrendingUp className="w-3 h-3" />
            SCORE INTEL
          </button>
        </div>

        {activeTab === 'tests' && examGroups.length > 0 && (
          <div className="relative">
            <select
              value={activeGroupKey}
              onChange={(e) => {
                setSelectedGroupKey(e.target.value)
                setHoveredIdx(null)
              }}
              aria-label="Filter test graph by Exam"
              className="hud-input appearance-none text-xs rounded-lg py-1.5 pl-3 pr-7 font-data cursor-pointer max-w-[180px] truncate"
            >
              {examGroups.map((group) => (
                <option key={group.key} value={group.key}>
                  {group.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-sky-700/60 dark:text-[#00f0ff]/40 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}
      </div>

      {/* Bar Chart View (OPS Tempo) */}
      {activeTab === 'habits' && (
        <div>
          <div className="relative h-44 sm:h-48 w-full flex items-end pt-4 pb-2">
            <div className="absolute inset-y-0 left-0 w-8 flex flex-col justify-between font-data text-[10px] text-slate-500 dark:text-[#00f0ff]/35 pointer-events-none select-none">
              <span>100</span>
              <span>75</span>
              <span>50</span>
              <span>25</span>
              <span>0</span>
            </div>
            <div className="absolute inset-y-0 left-9 right-0 flex flex-col justify-between pointer-events-none">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="border-b border-slate-200 dark:border-[#00f0ff]/5 w-full" />
              ))}
            </div>
            <div className="ml-10 w-full h-full flex justify-around items-end z-10 px-2 sm:px-6">
              <div className="flex items-end gap-1.5 sm:gap-2.5 h-full">
                {[65, 88, 70, 96].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className="w-4 sm:w-6 bg-gradient-to-t from-amber-600 via-amber-500 to-amber-300 dark:from-amber-700 dark:via-amber-500 dark:to-amber-300 rounded-t-sm shadow-xs dark:shadow-[0_0_12px_rgba(245,158,11,0.3)] transition-all hover:brightness-110"
                  />
                ))}
              </div>
              <div className="flex items-end gap-1.5 sm:gap-2.5 h-full">
                {[90, 98, 76, 100].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className="w-4 sm:w-6 bg-gradient-to-t from-purple-700 via-purple-500 to-fuchsia-400 dark:from-purple-800 dark:via-purple-500 dark:to-fuchsia-400 rounded-t-sm shadow-xs dark:shadow-[0_0_12px_rgba(168,85,247,0.3)] transition-all hover:brightness-110"
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="ml-10 flex justify-around font-hud text-[8px] tracking-[1px] uppercase pt-2 border-t border-slate-200 dark:border-[#00f0ff]/5">
            <span className="text-amber-700 dark:text-amber-400/80 font-bold">Time Ops</span>
            <span className="text-purple-700 dark:text-purple-400/80 font-bold">Habit Protocol</span>
          </div>
        </div>
      )}

      {/* Percentile Line Chart View (Y-Axis = Percentile with Decimals) */}
      {activeTab === 'tests' && (
        <div>
          {!currentGroup || !chartGeometry ? (
            <div className="h-44 flex flex-col items-center justify-center text-center gap-3">
              <p className="font-data text-xs text-slate-600 dark:text-slate-400">
                No test entries logged yet. Record a test to chart percentile progression.
              </p>
              <button
                type="button"
                onClick={onManageTests}
                className="hud-btn px-4 py-1.5 rounded-lg text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                ADD TEST
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div className="sm:col-span-2 relative h-44 w-full flex flex-col">
                <svg
                  viewBox={`0 0 ${chartGeometry.svgWidth} ${chartGeometry.svgHeight}`}
                  className="w-full h-full overflow-visible"
                  suppressHydrationWarning
                >
                  <defs>
                    <linearGradient id="cyanGlowHud" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--td-chart-line)" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="var(--td-chart-line)" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Y-axis Percentile Label */}
                  <text
                    x="4"
                    y="9"
                    fill="var(--td-chart-label)"
                    fontSize="7"
                    fontFamily="var(--font-share-tech-mono)"
                  >
                    %ILE
                  </text>

                  {/* Horizontal Grid & Y-Axis Ticks (100, 75, 50, 25, 0) */}
                  {[100, 75, 50, 25, 0].map((tick) => {
                    const y =
                      chartGeometry.topPad +
                      chartGeometry.plotHeight -
                      (tick / 100) * chartGeometry.plotHeight
                    return (
                      <g key={tick}>
                        <line
                          x1={chartGeometry.leftPad}
                          y1={y}
                          x2={chartGeometry.leftPad + chartGeometry.plotWidth}
                          y2={y}
                          stroke="var(--td-chart-grid)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={chartGeometry.leftPad - 6}
                          y={y + 3}
                          textAnchor="end"
                          fill="var(--td-chart-label)"
                          fontSize="7.5"
                          fontFamily="var(--font-share-tech-mono)"
                        >
                          {tick}
                        </text>
                      </g>
                    )
                  })}

                  {/* Gradient Area Under Curve */}
                  {chartGeometry.points.length > 1 && (
                    <path d={chartGeometry.areaPath} fill="url(#cyanGlowHud)" />
                  )}

                  {/* Percentile Trend Polyline */}
                  {chartGeometry.points.length > 1 && (
                    <path
                      d={chartGeometry.linePath}
                      fill="none"
                      stroke="var(--td-chart-line)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Interactive Data Nodes */}
                  {chartGeometry.points.map((pt, i) => {
                    const isActive =
                      hoveredIdx !== null
                        ? hoveredIdx === i
                        : i === chartGeometry.points.length - 1
                    return (
                      <g
                        key={pt.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isActive ? 5 : 3.5}
                          fill="var(--td-chart-node-fill)"
                          stroke={isActive ? 'var(--td-chart-emerald)' : 'var(--td-chart-line)'}
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y={Math.max(10, pt.y - 8)}
                          textAnchor="middle"
                          fill={isActive ? 'var(--td-chart-emerald)' : 'var(--td-chart-line)'}
                          fontSize="7.5"
                          fontWeight="600"
                          fontFamily="var(--font-share-tech-mono)"
                        >
                          {formatDecimal(pt.percentile)}
                        </text>
                        <text
                          x={pt.x}
                          y={chartGeometry.svgHeight - 6}
                          textAnchor="middle"
                          fill="var(--td-chart-label)"
                          fontSize="6.5"
                          fontFamily="var(--font-share-tech-mono)"
                        >
                          {pt.title.length > 9 ? `${pt.title.slice(0, 8)}…` : pt.title}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>

              {/* Right Telemetry Panel */}
              <div className="flex flex-col items-start sm:items-end justify-center gap-2.5 sm:border-l sm:border-slate-200 dark:sm:border-[#00f0ff]/10 sm:pl-4">
                <div className="w-full sm:text-right">
                  <span className="font-hud text-[8px] tracking-[2px] text-sky-700/80 dark:text-[#00f0ff]/50 uppercase block font-semibold">
                    {currentGroup.name} ({currentGroup.items.length})
                  </span>
                  {activePoint && (
                    <div className="mt-1 space-y-0.5">
                      <div className="font-data text-sm text-slate-900 dark:text-slate-200 truncate font-semibold" title={activePoint.title}>
                        {activePoint.title}
                      </div>
                      <div className="font-data text-xs text-slate-700 dark:text-slate-300">
                        Percentile:{' '}
                        <span className="text-sky-700 dark:text-[#00f0ff] font-bold">
                          {formatDecimal(activePoint.percentile)}
                          {activePoint.isFallbackPct ? '%' : '%ile'}
                        </span>
                      </div>
                      <div className="font-data text-[11px] text-slate-600 dark:text-slate-400">
                        Score: {activePoint.scoreObtained}/{activePoint.totalScore}
                        {activePoint.rank != null ? ` · Rank #${activePoint.rank}` : ''}
                      </div>
                      {activePoint.accuracyRate != null && (
                        <div className="font-data text-[11px] text-emerald-700 dark:text-emerald-400/90 font-medium">
                          Accuracy: {formatDecimal(activePoint.accuracyRate)}%
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onManageTests}
                  className="hud-btn px-3.5 py-1.5 rounded-lg text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add Test
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
