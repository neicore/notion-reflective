import React, { useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { MoodPoint } from '@reflective/shared'

interface MoodChartProps {
  data: MoodPoint[]
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ payload: MoodPoint }>
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div
      className="text-xs rounded-lg p-2 shadow-lg"
      style={{ background: 'var(--surface)', color: 'var(--text-primary)', maxWidth: 160 }}
    >
      <div className="font-medium">{point.date}</div>
      <div style={{ color: 'var(--text-secondary)' }}>Mood: {point.score}/10</div>
      {point.tags.length > 0 && (
        <div style={{ color: 'var(--text-secondary)' }}>{point.tags.join(', ')}</div>
      )}
    </div>
  )
}

export function MoodChart({ data }: MoodChartProps) {
  if (!data || data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs"
        style={{ height: 80, color: 'var(--text-secondary)' }}
      >
        No mood history yet
      </div>
    )
  }

  // Determine gradient stop based on latest mood
  const latestScore = data[data.length - 1]?.score ?? 5
  const color = latestScore >= 6 ? '#E8A838' : '#4A8FD4'

  const chartData = data.map((p) => ({
    ...p,
    // Shorten date for X axis
    shortDate: p.date.slice(5), // "MM-DD"
  }))

  return (
    <div style={{ height: 80, padding: '4px 0' }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="shortDate"
            tick={{ fontSize: 9, fill: 'var(--text-secondary)' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis domain={[1, 10]} hide />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="score"
            stroke={color}
            strokeWidth={2}
            fill="url(#moodGradient)"
            dot={false}
            activeDot={{ r: 4, fill: color }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
