export const SITE = {
  name: 'The Deck Dudes',
  tagline: 'Spaces Worth Coming Home To',
  area: 'Bismarck · Mandan · Lincoln',
  phone: '(701) 415-9378',
  phoneHref: 'tel:+17014159378',
  email: 'construction@thedeckdudesus.com',
  emailHref: 'mailto:construction@thedeckdudesus.com',
  social: [
    { label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=100089674950588' },
    { label: 'Pinterest', href: 'https://www.pinterest.com/thedeckdudes' },
    { label: 'Houzz', href: 'https://www.houzz.com/pro/kolbe-raiche56/__public' },
    { label: 'YouTube', href: 'https://www.youtube.com/channel/UCCiaskP97mVZWQNJt8B514A' },
  ],
}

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

export const PRICING = [
  {
    name: 'EntryWay Deck',
    range: 'Most spend $6,000–$10,000',
    body: 'Includes teardown and removal of the existing deck, new footings and framing, railing, and column wrapping. Also includes grip tape for slip protection.',
  },
  {
    name: 'Intimate Deck',
    range: 'Most spend $9,000–$25,000',
    body: 'Includes teardown of the existing deck, new footings and framing, a short staircase, railing, and fascia. Small backyard decks are up to 400 sq ft.',
  },
  {
    name: 'Large Backyard Deck',
    range: 'Most spend $20,000–$45,000',
    body: 'Includes teardown of the existing deck, new footings and framing, a long staircase, railing, and fascia. Large backyard decks are over 400 sq ft, depending on finishes.',
  },
  {
    name: "Sky's The Limit",
    range: 'Custom designed',
    body: 'Everything needed for a one-of-a-kind outdoor space. Top-of-the-line finishes are designed with you from the first sketch through the last board.',
  },
]

export const PROJECTS = [
  { src: '/projects/01.jpg', alt: 'Deck framing in progress' },
  { src: '/projects/02.jpg', alt: 'Finished backyard deck' },
  { src: '/projects/03.jpg', alt: 'Composite deck and railing' },
  { src: '/projects/04.jpg', alt: 'Cabin balcony deck' },
  { src: '/projects/05.jpg', alt: 'Custom backyard deck' },
  { src: '/projects/06.jpg', alt: 'Raised deck with stairs' },
  { src: '/projects/07.jpg', alt: 'Deck overlooking the yard' },
  { src: '/projects/08.jpg', alt: 'Outdoor living deck' },
  { src: '/projects/09.jpg', alt: 'Completed residential deck' },
  { src: '/projects/10.png', alt: 'Deck project photo' },
  { src: '/projects/11.jpg', alt: 'Finished deck and yard' },
  { src: '/projects/12.jpg', alt: 'Deck with railing detail' },
]

export const CHAPTERS = [
  { id: 'home', num: '01', label: 'Home', title: 'Spaces Worth Coming Home To' },
  { id: 'see', num: '02', label: 'See it first', title: 'Love Your Deck Before You Spend A Dime' },
  { id: 'materials', num: '03', label: 'Materials', title: 'Boards, Rail, Stairs, Door' },
  { id: 'built', num: '04', label: 'Built right', title: 'Footings First. Then The View.' },
  { id: 'estimate', num: '05', label: 'Estimate', title: 'Come See The Backyard' },
] as const
