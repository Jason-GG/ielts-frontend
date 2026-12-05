interface CircularAccuracyRingProps {
  accuracy: number | null | undefined
  targetAccuracy: number
  size?: number
  strokeWidth?: number
  compact?: boolean
}

export function CircularAccuracyRing({
  accuracy,
  targetAccuracy,
  size = 76,
  strokeWidth = 6,
  compact = false,
}: CircularAccuracyRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const hasValue = accuracy !== null && accuracy !== undefined
  const clamped = hasValue ? Math.min(100, Math.max(0, accuracy)) : 0
  const dashOffset = circumference * (1 - clamped / 100)
  const passed = hasValue && clamped >= targetAccuracy

  const strokeColor = !hasValue
    ? '#d2d2d7'
    : passed
      ? '#1a7f37'
      : clamped >= targetAccuracy - 15
        ? '#b45309'
        : '#d93025'

  return (
    <div className="relative inline-flex shrink-0 flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e8e8ed"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
          <span
            className={`font-semibold ${compact ? 'text-xs' : 'text-sm'} ${
              !hasValue
                ? 'text-ink-400'
                : passed
                  ? 'text-emerald-700'
                  : clamped >= targetAccuracy - 15
                    ? 'text-amber-700'
                    : 'text-rose-600'
            }`}
          >
            {hasValue ? `${clamped}%` : '暂无'}
          </span>
          {!compact && <span className="text-[10px] text-ink-400">正确率</span>}
        </div>
      </div>
      {!compact && (
        <span className="mt-1 text-[11px] text-ink-400">
          目标 <strong className="text-ink-700">{targetAccuracy}%</strong>
        </span>
      )}
    </div>
  )
}
