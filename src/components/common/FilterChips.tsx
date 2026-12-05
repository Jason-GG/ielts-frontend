interface FilterChipsProps {
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
}

export function FilterChips({ label, options, value, onChange }: FilterChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 py-2.5">
      <span className="w-16 shrink-0 text-[13px] font-medium text-ink-500 sm:w-20">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option === value
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={
                active
                  ? 'rounded-full bg-brand-600 px-3.5 py-1 text-[12px] font-medium text-white shadow-xs transition-colors'
                  : 'rounded-full bg-surface-alt px-3.5 py-1 text-[12px] font-normal text-ink-700 transition-colors hover:bg-[#e8e8ed] hover:text-ink-900'
              }
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}
