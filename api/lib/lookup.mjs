const BISMARCK = { lat: 46.8083, lon: -100.7837 }
const SERVICE_BOX = { minLat: 46.68, maxLat: 46.96, minLon: -100.98, maxLon: -100.58 }

const BISMARCK_BUILDINGS =
  'https://bisgis.bismarcknd.gov/server/rest/services/TRAKiT/MapServer/11/query'
const BISMARCK_OPEN_FOOTPRINTS =
  'https://services1.arcgis.com/XxHmL09eFqJWI0gE/arcgis/rest/services/Building_Footprints/FeatureServer/0/query'
const BURLEIGH_FOOTPRINTS =
  'https://services2.arcgis.com/8r0lsT7QHelkANsD/ArcGIS/rest/services/Building_Footprints_Burleigh_County_ND/FeatureServer/0/query'
const BISMARCK_ADDRESSES =
  'https://bisgis.bismarcknd.gov/server/rest/services/TRAKiT/MapServer/0/query'

function inServiceArea(lat, lon) {
  return lat >= SERVICE_BOX.minLat && lat <= SERVICE_BOX.maxLat && lon >= SERVICE_BOX.minLon && lon <= SERVICE_BOX.maxLon
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 9000)
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DeckDudesBuilder/1.0 (local SWA)',
        ...(options.headers || {}),
      },
    })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

function mapsKey() {
  return process.env.AZURE_MAPS_KEY || process.env.MAPS_KEY || ''
}

async function geocodeAzure(query) {
  const key = mapsKey()
  if (!key) return null
  const url = new URL('https://atlas.microsoft.com/search/address/json')
  url.searchParams.set('api-version', '1.0')
  url.searchParams.set('subscription-key', key)
  url.searchParams.set('query', query)
  url.searchParams.set('countrySet', 'US')
  url.searchParams.set('lat', String(BISMARCK.lat))
  url.searchParams.set('lon', String(BISMARCK.lon))
  url.searchParams.set('limit', '5')
  const data = await fetchJson(url)
  const hit = (data.results || []).find((item) => item.position)
  if (!hit) return null
  return {
    lat: hit.position.lat,
    lon: hit.position.lon,
    label: hit.address?.freeformAddress || query,
    source: 'azure-maps',
  }
}

async function geocodeCensus(query) {
  const url = new URL('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress')
  url.searchParams.set('address', query)
  url.searchParams.set('benchmark', 'Public_AR_Current')
  url.searchParams.set('format', 'json')
  const data = await fetchJson(url)
  const hit = data.result?.addressMatches?.[0]
  if (!hit) return null
  return {
    lat: hit.coordinates.y,
    lon: hit.coordinates.x,
    label: hit.matchedAddress || query,
    source: 'census',
  }
}

async function geocodeBismarckAddresses(query) {
  const match = query.match(/^\s*(\d+)\s+(.+?)(?:,|$)/)
  if (!match) return null
  const number = match[1]
  const street = match[2].replace(/\b(st|street|ave|avenue|rd|road|dr|drive|blvd|ln|lane|ct|court)\b/gi, '').trim()
  if (!street) return null
  const url = new URL(BISMARCK_ADDRESSES)
  url.searchParams.set('where', `Add_Number=${Number(number)} AND UPPER(St_Name) LIKE '%${street.replace(/'/g, "''").toUpperCase()}%'`)
  url.searchParams.set('outFields', 'Add_Number,St_Name,St_PosTyp,City_Code')
  url.searchParams.set('returnGeometry', 'true')
  url.searchParams.set('outSR', '4326')
  url.searchParams.set('f', 'json')
  const data = await fetchJson(url)
  const feature = data.features?.[0]
  if (!feature?.geometry) return null
  return {
    lat: feature.geometry.y,
    lon: feature.geometry.x,
    label: `${feature.attributes.Add_Number} ${feature.attributes.St_Name}`.trim(),
    source: 'bismarck-addresses',
  }
}

async function geocodeNominatim(query) {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', query)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', '1')
  url.searchParams.set('countrycodes', 'us')
  const data = await fetchJson(url, { timeoutMs: 8000 })
  const hit = data?.[0]
  if (!hit) return null
  return {
    lat: Number(hit.lat),
    lon: Number(hit.lon),
    label: hit.display_name || query,
    source: 'nominatim',
  }
}

export async function geocodeAddress(query) {
  const q = String(query || '').trim()
  if (q.length < 4) {
    return { ok: false, error: 'Enter a street address in Bismarck, Mandan, or Lincoln.' }
  }
  const attempts = [geocodeAzure, geocodeCensus, geocodeBismarckAddresses, geocodeNominatim]
  let lastError = null
  for (const attempt of attempts) {
    try {
      const hit = await attempt(q)
      if (hit) {
        return {
          ok: true,
          ...hit,
          inServiceArea: inServiceArea(hit.lat, hit.lon),
        }
      }
    } catch (error) {
      lastError = error
    }
  }
  return {
    ok: false,
    error: lastError ? 'Address lookup is unavailable right now. Pick a house type instead.' : 'No match for that address. Pick a house type or try a nearby street.',
  }
}

function ringFromGeometry(geometry) {
  if (!geometry) return null
  if (geometry.type === 'Polygon') return geometry.coordinates?.[0] || null
  if (geometry.type === 'MultiPolygon') return geometry.coordinates?.[0]?.[0] || null
  if (geometry.rings?.[0]) return geometry.rings[0]
  return null
}

function centroid(ring) {
  let x = 0
  let y = 0
  for (const [lon, lat] of ring) {
    x += lon
    y += lat
  }
  return { lon: x / ring.length, lat: y / ring.length }
}

function distanceMeters(a, b) {
  const mx = (a.lon - b.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180)
  const my = (a.lat - b.lat) * 110540
  return Math.hypot(mx, my)
}

function ringAreaM2(ring) {
  const lat0 = ring.reduce((sum, pt) => sum + pt[1], 0) / ring.length
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const my = 110540
  let sum = 0
  for (let i = 0; i < ring.length; i += 1) {
    const [lon1, lat1] = ring[i]
    const [lon2, lat2] = ring[(i + 1) % ring.length]
    sum += lon1 * mx * lat2 * my - lon2 * mx * lat1 * my
  }
  return Math.abs(sum / 2)
}

function pickFeature(features, lat, lon) {
  if (!features?.length) return null
  const origin = { lat, lon }
  let best = null
  let bestScore = Infinity
  for (const feature of features) {
    const ring = ringFromGeometry(feature.geometry)
    if (!ring?.length) continue
    const area = ringAreaM2(ring)
    if (area < 70) continue
    const c = centroid(ring)
    const distance = distanceMeters(origin, c)
    const score = distance - Math.min(area, 400) / 18
    if (score < bestScore) {
      bestScore = score
      best = { feature, ring, score: distance }
    }
  }
  return best
}

async function queryArcGis(endpoint, lat, lon, outFields) {
  const url = new URL(endpoint)
  url.searchParams.set('geometry', JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }))
  url.searchParams.set('geometryType', 'esriGeometryPoint')
  url.searchParams.set('inSR', '4326')
  url.searchParams.set('spatialRel', 'esriSpatialRelIntersects')
  url.searchParams.set('distance', '80')
  url.searchParams.set('units', 'esriSRUnit_Meter')
  url.searchParams.set('outFields', outFields)
  url.searchParams.set('returnGeometry', 'true')
  url.searchParams.set('outSR', '4326')
  url.searchParams.set('f', 'geojson')
  const data = await fetchJson(url)
  return data.features || []
}

function heightMeters(value) {
  if (value == null || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return null
  if (n <= 4) return n * 3.05
  if (n > 80) return n * 0.3048
  return n * 0.3048
}

async function queryOverpass(lat, lon) {
  const query = `[out:json][timeout:12];way["building"](around:70,${lat},${lon});out geom;`
  const data = await fetchJson('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
    timeoutMs: 12000,
  })
  return (data.elements || [])
    .filter((el) => el.type === 'way' && el.geometry?.length)
    .map((el) => ({
      geometry: {
        type: 'Polygon',
        coordinates: [el.geometry.map((pt) => [pt.lon, pt.lat])],
      },
      properties: { height: el.tags?.height, levels: el.tags?.['building:levels'] },
    }))
}

export async function lookupFootprint(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { ok: false, error: 'Latitude and longitude are required.' }
  }

  const sources = [
    {
      name: 'bismarck-trakit',
      load: () => queryArcGis(BISMARCK_BUILDINGS, lat, lon, 'BLDG_HEIGHT,NAME,BUILDINGCLASS'),
      height: (props) => heightMeters(props?.BLDG_HEIGHT),
    },
    {
      name: 'bismarck-open-data',
      load: () => queryArcGis(BISMARCK_OPEN_FOOTPRINTS, lat, lon, 'BldgHeight,NAME,ThreeStory'),
      height: (props) => heightMeters(props?.BldgHeight) || (props?.ThreeStory === '1' ? 9.1 : null),
    },
    {
      name: 'burleigh-county',
      load: () => queryArcGis(BURLEIGH_FOOTPRINTS, lat, lon, 'NAME,TYPE,Address'),
      height: () => null,
    },
    {
      name: 'osm-nd',
      load: () => queryOverpass(lat, lon),
      height: (props) => heightMeters(props?.height) || (props?.levels ? Number(props.levels) * 3.05 : null),
    },
  ]

  for (const source of sources) {
    try {
      const features = await source.load()
      const picked = pickFeature(features, lat, lon)
      if (picked) {
        return {
          ok: true,
          source: source.name,
          ring: picked.ring,
          heightM: source.height(picked.feature.properties),
          distanceM: picked.score,
        }
      }
    } catch {
      // Try the next public footprint source.
    }
  }

  return { ok: false, error: 'No building outline found. Choose a house type to continue.' }
}
