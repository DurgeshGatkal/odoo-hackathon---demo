import { motion, useReducedMotion } from 'motion/react'

const BUILDINGS = [
  [70, 70, 170, 90], [290, 50, 110, 150], [460, 80, 210, 80], [740, 60, 130, 130], [930, 90, 190, 90],
  [60, 290, 120, 160], [250, 300, 190, 100], [520, 270, 130, 130], [730, 300, 220, 90], [1010, 270, 120, 150],
  [90, 540, 210, 90], [370, 500, 120, 130], [560, 510, 180, 110], [820, 490, 130, 140], [1000, 530, 140, 90],
]
// Each pin is one complaint going through the real workflow colours
const PINS = [[155, 115], [565, 120], [805, 125], [120, 370], [585, 335], [840, 345], [430, 565], [885, 560], [1070, 575]]
const FLOW = ['var(--st-new)', 'var(--st-assigned)', 'var(--st-progress)', 'var(--st-resolved)']
// Hold each colour, then switch quickly, so no in-between colours show
const HELD = [...FLOW.flatMap((c) => [c, c]), FLOW[0]]
const TIMES = [0, 0.23, 0.25, 0.48, 0.5, 0.73, 0.75, 0.98, 1]

/** A campus plan where problems appear and get fixed. Decorative only. */
export function CampusBackdrop() {
  const still = useReducedMotion()
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="glow -left-32 -top-40 size-[32rem] bg-brand" />
      <div className="glow glow-2 -bottom-48 right-0 size-[28rem] bg-st-progress opacity-20" />
      <svg viewBox="0 0 1200 680" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <g fill="none" stroke="var(--line)" strokeWidth="1.5">
          {BUILDINGS.map(([x, y, w, h], i) => (
            <motion.g key={i} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05, duration: 0.6 }}>
              <rect x={x} y={y} width={w} height={h} rx="3" fill="var(--surface)" fillOpacity="0.55" />
              <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`} strokeOpacity="0.6" />
            </motion.g>
          ))}
        </g>
        <g fill="none" stroke="var(--brand)" strokeOpacity="0.35" strokeWidth="2">
          <path className="walk" d="M0 240H1200" />
          <path className="walk" d="M0 465H1200" />
          <path className="walk" d="M700 0V680" />
          <path className="walk" d="M215 0V680" />
        </g>
        {PINS.map(([cx, cy], i) => still
          ? <circle key={i} cx={cx} cy={cy} r="7" fill={FLOW[i % FLOW.length]} />
          : (
            <g key={i}>
              <motion.circle cx={cx} cy={cy} fill="none" strokeWidth="2" initial={{ r: 7, opacity: 0, stroke: FLOW[0] }}
                animate={{ r: [7, 26], opacity: [0.7, 0], stroke: HELD }}
                transition={{ r: { duration: 2.4, repeat: Infinity, delay: i * 0.5 }, opacity: { duration: 2.4, repeat: Infinity, delay: i * 0.5 }, stroke: { duration: 12, times: TIMES, repeat: Infinity, delay: i * 1.3 } }} />
              <motion.circle cx={cx} cy={cy} r="7" initial={{ fill: FLOW[0] }} animate={{ fill: HELD }}
                transition={{ duration: 12, times: TIMES, repeat: Infinity, delay: i * 1.3 }} />
            </g>
          ))}
      </svg>
    </div>
  )
}
