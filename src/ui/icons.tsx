import type { SVGAttributes } from 'preact'

type P = SVGAttributes<SVGSVGElement>
const S = (d: string, fill = false) => (p: P) => (
  <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'}
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {...p}>
    <path d={d} />
  </svg>
)

export const IconChart = S('M4 20V10M10 20V4M16 20v-7M22 20H2')
export const IconBox = S('M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5')
export const IconPlus = S('M12 5v14M5 12h14')
export const IconTag = S('M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm5-5h.01')
export const IconMore = S('M5 12h.01M12 12h.01M19 12h.01M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0')
export const IconCamera = S('M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm8 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z')
export const IconPencil = S('M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4')
export const IconSearch = S('M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5')
export const IconCheck = S('M5 12.5 10 17 19 7')
export const IconWarn = S('M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z')
export const IconPhoto = S('M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 11 5-5 5 5m-2-2 3-3 5 5M15 9h.01')
export const IconShare = S('M12 3v12m-4-8 4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6')
export const IconDoc = S('M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Zm0 0v5h5M9 13h6m-6 4h6')
export const IconRestore = S('M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5')

export const Chevron = (p: P) => (
  <svg viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="row-chev" {...p}>
    <path d="m1 1 6 6-6 6" />
  </svg>
)
export const ChevronLeft = (p: P) => (
  <svg viewBox="0 0 12 20" width="12" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {...p}>
    <path d="M10 2 2 10l8 8" />
  </svg>
)
