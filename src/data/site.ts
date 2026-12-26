export { PAGES, PRICING, PROJECTS, SITE } from '../lib/content'

export const STATS = [
  { value: '70+', label: 'Projects built' },
  { value: '5', label: 'Year workmanship guarantee' },
  { value: '4', label: 'Days average installation' },
]

export const PROCESS = [
  {
    title: '3D Rendering',
    body: 'Know exactly what your deck will look like when it is done. Never be surprised by last minute changes or extra costs.',
  },
  {
    title: 'Complete Plan Documents',
    body: 'We’ll verify all dimensions and details before nailing the first board up. Also includes all the info needed to get permitting and zoning approval.',
  },
  {
    title: 'Finished Project',
    body: 'Enjoy the view! Start spending more time outside in the beautiful North Dakota summers. We guarantee all new residential projects for 5 years.',
  },
]

export const CHAPTERS = [
  { id: 'decking', num: '01', label: 'Decking', title: 'Start With The Boards' },
  { id: 'railing', num: '02', label: 'Railing', title: 'Then The Rail You Live With' },
  { id: 'layout', num: '03', label: 'Layout', title: 'Covered, Open, Straight, Or Turned' },
  { id: 'built', num: '04', label: 'Built right', title: 'Footings First. Then The View.' },
  { id: 'estimate', num: '05', label: 'Estimate', title: 'Come See The Backyard' },
] as const
