import type { Planting, SiteDesign } from '../types'

export const FLOORING = [
  { id: 'saddle', name: 'Saddle', color: '#8a5a32' },
  { id: 'beach_dune', name: 'Beach Dune', color: '#cbb892' },
  { id: 'clam_shell', name: 'Clam Shell', color: '#d9d3c5' },
  { id: 'island_mist', name: 'Island Mist', color: '#8f9188' },
  { id: 'woodgrain', name: 'Wood grain', color: '#a56b3c' },
] as const

export const FASCIA = [
  { id: 'white', name: 'White PVC', color: '#f4f1ea' },
  { id: 'brown', name: 'Brown', color: '#6b4423' },
  { id: 'black', name: 'Black', color: '#2b2b2b' },
] as const

export const DEFAULT_PLANTS: Planting[] = [
  { id: 't1', kind: 'tree', x: -11.5, z: 10.5, rot: 0.2, scale: 1.15 },
  { id: 't2', kind: 'tree', x: 12.4, z: 12.2, rot: 1.1, scale: 1.35 },
  { id: 't3', kind: 'tree', x: -13.2, z: -3.4, rot: 0.4, scale: 1.05 },
  { id: 's1', kind: 'shrub', x: -4.6, z: 5.6, rot: 0, scale: 1 },
  { id: 's2', kind: 'shrub', x: 4.8, z: 5.8, rot: 0.6, scale: 0.9 },
  { id: 's3', kind: 'shrub', x: -2.2, z: -6.4, rot: 0.3, scale: 0.85 },
  { id: 's4', kind: 'shrub', x: 3.4, z: -6.2, rot: 1.2, scale: 0.8 },
]

export function defaultDesign(): SiteDesign {
  return {
    houseType: 'walkout_ranch',
    address: '',
    lat: null,
    lon: null,
    footprint: null,
    footprintHeightM: null,
    attachEdge: 0,
    garageSide: 'right',
    useFootprint: false,
    deck: {
      shape: 'rect',
      widthFt: 16,
      depthFt: 12,
      heightFt: 8,
      boardDir: 'width',
      flooring: 'saddle',
      fascia: '#f4f1ea',
      railing: 'metal',
      postStyle: 'square',
      railHeightFt: 3,
      stairs: 'long',
      stairSide: 'center',
      doorOffset: 0.5,
    },
    vegetation: true,
    plants: DEFAULT_PLANTS.map((plant) => ({ ...plant })),
  }
}
