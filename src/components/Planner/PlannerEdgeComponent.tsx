'use client'

import React from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type EdgeProps,
} from '@xyflow/react'

export const PlannerEdgeComponent: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
  selected,
}) => {
  const pathType = (data?.pathType as string) || 'smoothstep'
  const edgeColor =
    (data?.color as string) || (selected ? 'var(--td-emerald)' : 'var(--td-cyan)')
  const edgeLabel = (data?.label as string) || ''
  const isDashed = Boolean(data?.dashed)

  let edgePath = ''
  let labelX = 0
  let labelY = 0

  if (pathType === 'bezier') {
    const [path, lx, ly] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    })
    edgePath = path
    labelX = lx
    labelY = ly
  } else if (pathType === 'straight') {
    const [path, lx, ly] = getStraightPath({
      sourceX,
      sourceY,
      targetX,
      targetY,
    })
    edgePath = path
    labelX = lx
    labelY = ly
  } else {
    const [path, lx, ly] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: pathType === 'step' ? 0 : 12,
    })
    edgePath = path
    labelX = lx
    labelY = ly
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: edgeColor,
          strokeWidth: selected ? 2.5 : 1.75,
          strokeDasharray: isDashed ? '6 4' : undefined,
          filter: selected ? `drop-shadow(0 0 6px ${edgeColor})` : undefined,
        }}
      />
      {edgeLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`px-2 py-0.5 rounded-full text-[9px] font-data tracking-wider border backdrop-blur-md transition-all cursor-pointer shadow-sm dark:shadow-none ${selected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-400 dark:bg-[#061326] dark:text-[#00ff9d] dark:border-[#00ff9d]/60 dark:shadow-[0_0_10px_rgba(0,255,157,0.3)]'
                : 'bg-white/95 text-slate-700 border-slate-300 hover:border-sky-400 dark:bg-[#060e1a]/90 dark:text-slate-200 dark:border-white/15 dark:hover:border-[#00f0ff]/40'
              }`}
          >
            {edgeLabel}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
