import { MONTHS_NOMINATIVE, toDateKey } from '../../../shared/dates'
import { ChevronLeft, ChevronRight } from './icons'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

type Props = {
  month: string
  selected: string
  today: string
  entryDates: string[]
  onSelect: (date: string) => void
  onMonth: (month: string) => void
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  return toDateKey(new Date(y, m - 1 + delta, 1)).slice(0, 7)
}

export function Calendar({ month, selected, today, entryDates, onSelect, onMonth }: Props) {
  const [y, m] = month.split('-').map(Number)
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const total = new Date(y, m, 0).getDate()
  const days = Array.from({ length: total }, (_, i) => toDateKey(new Date(y, m - 1, i + 1)))

  return (
    <>
      <div className="cal-head">
        <button
          type="button"
          className="icon-btn"
          aria-label="Попередній місяць"
          onClick={() => onMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft />
        </button>
        <h2>
          {MONTHS_NOMINATIVE[m - 1]} {y}
        </h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Наступний місяць"
          disabled={shiftMonth(month, 1) > today.slice(0, 7)}
          onClick={() => onMonth(shiftMonth(month, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="cal">
        {WEEKDAYS.map((d) => (
          <div key={d} className="dow">
            {d}
          </div>
        ))}
        {days.map((date, i) => {
          const classes = ['day']
          if (entryDates.includes(date)) classes.push('has')
          if (date === today) classes.push('today')
          if (date === selected) classes.push('sel')
          return (
            <button
              key={date}
              type="button"
              className={classes.join(' ')}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              disabled={date > today}
              aria-current={date === selected ? 'date' : undefined}
              onClick={() => onSelect(date)}
            >
              {Number(date.slice(8))}
            </button>
          )
        })}
      </div>
    </>
  )
}
