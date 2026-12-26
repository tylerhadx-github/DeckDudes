import type { HouseId, LonLat } from '../types'

export interface GeocodeResult {
  ok: boolean
  lat?: number
  lon?: number
  label?: string
  source?: string
  inServiceArea?: boolean
  error?: string
}

export type HouseTypeConfidence = 'high' | 'medium' | 'low'

export interface FootprintResult {
  ok: boolean
  source?: string
  ring?: number[][]
  heightM?: number | null
  distanceM?: number
  suggestedHouseType?: HouseId
  houseTypeConfidence?: HouseTypeConfidence
  houseTypeReason?: string
  error?: string
}

export async function geocodeAddress(query: string): Promise<GeocodeResult> {
  const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`)
  return (await response.json()) as GeocodeResult
}

export async function lookupFootprint(lat: number, lon: number): Promise<FootprintResult> {
  const response = await fetch(`/api/footprint?lat=${lat}&lon=${lon}`)
  return (await response.json()) as FootprintResult
}

export function ringToLonLat(ring: number[][]): LonLat[] {
  return ring.map(([lon, lat]) => ({ lon, lat }))
}
