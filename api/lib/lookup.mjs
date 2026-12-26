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
    label: `${feature.attributes.Add_Number} ${feature.attributes.St_Name}, Bismarck, ND`.replace(/\s+,/, ',').trim(),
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
  const attempts = [geocodeAzure, geocodeBismarckAddresses, geocodeCensus, geocodeNominatim]
  let lastError = null
  let outsideHit = null
  for (const attempt of attempts) {
    try {
      const hit = await attempt(q)
      if (!hit) continue
      if (inServiceArea(hit.lat, hit.lon)) {
        return {
          ok: true,
          ...hit,
          inServiceArea: true,
        }
      }
      outsideHit = hit
    } catch (error) {
      lastError = error
    }
  }
  if (outsideHit) {
    return {
      ok: false,
      error: 'That address matched outside Bismarck, Mandan, and Lincoln. Add the city and try again, or pick a house type.',
      inServiceArea: false,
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
      properties: {
        height: el.tags?.height,
        levels: el.tags?.['building:levels'],
        building: el.tags?.building,
      },
    }))
}

const HOUSE_LABELS = {
  ranch: 'Ranch / rambler',
  ranch_garage: 'Ranch with garage',
  split_level: 'Split-level',
  bilevel: 'Bi-level / split-entry',
  walkout_ranch: 'Walkout ranch',
  two_story: 'Two-story',
  cape_cod: 'Cape Cod / 1.5 story',
  craftsman: 'Craftsman / bungalow',
  minimal_traditional: 'Minimal Traditional',
  colonial: 'Two-story Colonial',
}

function yesFlag(value) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
  return text === '1' || text === 'yes' || text === 'y' || text === 'true'
}

function yearBuilt(value) {
  const year = Number(value)
  if (!Number.isFinite(year) || year < 1800 || year > 2035) return null
  return Math.round(year)
}

function osmLevels(value) {
  const levels = Number(value)
  if (!Number.isFinite(levels) || levels <= 0) return null
  return levels
}

function footprintShape(ring) {
  const areaM2 = ringAreaM2(ring)
  const lat0 = ring.reduce((sum, pt) => sum + pt[1], 0) / ring.length
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const my = 110540
  const pts = ring.map(([lon, lat]) => [lon * mx, lat * my])
  if (pts.length > 2) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) pts.pop()
  }
  let best = { area: Infinity, widthM: 0, depthM: 0 }
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const cos = Math.cos(-angle)
    const sin = Math.sin(-angle)
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const [x, y] of pts) {
      const rx = x * cos - y * sin
      const ry = x * sin + y * cos
      minX = Math.min(minX, rx)
      maxX = Math.max(maxX, rx)
      minY = Math.min(minY, ry)
      maxY = Math.max(maxY, ry)
    }
    const widthM = maxX - minX
    const depthM = maxY - minY
    const boxArea = widthM * depthM
    if (boxArea < best.area) {
      best = { area: boxArea, widthM: Math.max(widthM, depthM), depthM: Math.min(widthM, depthM) }
    }
  }
  const aspect = best.depthM > 0.5 ? best.widthM / best.depthM : 1
  return {
    areaM2,
    widthM: best.widthM,
    depthM: best.depthM,
    aspect,
  }
}

function hillsideLot(lat) {
  return lat <= 46.798
}

function storyBand({ heightM, levels, threeStory }) {
  if (threeStory || (levels != null && levels >= 2.75) || (heightM != null && heightM >= 9.4)) return 'three'
  if ((levels != null && levels >= 1.75) || (heightM != null && heightM >= 7.1)) return 'two'
  if ((levels != null && levels >= 1.35) || (heightM != null && heightM >= 5.35)) return 'oneHalf'
  if ((levels != null && levels > 0) || (heightM != null && heightM > 0)) return 'one'
  return 'unknown'
}

function pickGuess(id, confidence, reason) {
  return {
    suggestedHouseType: id,
    houseTypeConfidence: confidence,
    houseTypeReason: reason,
  }
}

function residentialBuilding(value) {
  if (value == null || value === '') return true
  const numeric = Number(value)
  if (Number.isFinite(numeric)) return numeric === 1
  const text = String(value).trim().toUpperCase()
  return text === 'GENERAL' || text === 'RESIDENTIAL' || text === 'HOUSE'
}

function withClassNote(guess, buildingClass) {
  if (residentialBuilding(buildingClass)) return guess
  return {
    ...guess,
    houseTypeConfidence: 'low',
    houseTypeReason: `${guess.houseTypeReason} The map class is not a typical house, so treat this as a guess.`,
  }
}

function labeled(id) {
  return HOUSE_LABELS[id] || id
}

export function suggestHouseType(evidence) {
  const year = evidence.yearBuilt
  const area = evidence.areaM2 || 0
  const aspect = evidence.aspect || 1
  const stories = evidence.stories
  const hillside = evidence.hillside
  const garageLikely = area >= 155 || aspect >= 1.45
  const compact = area > 0 && area < 125
  const large = area >= 240
  const yearText = year ? `built in ${year}` : 'with no build year on the public map'
  const sizeText = area ? `about ${Math.round(area * 10.7639).toLocaleString()} sq ft` : 'an unknown size'
  const weakTail = ' This is a guess from the public map, so please confirm the house style.'

  if (evidence.mobileHome) {
    return pickGuess(
      'ranch',
      'low',
      `The map marks a mobile home. The closest Deck Dudes pack is ${labeled('ranch')}.${weakTail}`,
    )
  }

  if (stories === 'three' || stories === 'two') {
    if (year && year < 1945 && compact) {
      return pickGuess(
        'colonial',
        stories === 'two' ? 'medium' : 'low',
        `This older, compact ${sizeText} outline looks like a ${labeled('colonial')} (${yearText}). Please confirm the style.`,
      )
    }
    if (year && year < 1940) {
      return pickGuess(
        'colonial',
        'medium',
        `A taller older house ${yearText} is most often a ${labeled('colonial')} in Bismarck. Please confirm the style.`,
      )
    }
    return pickGuess(
      'two_story',
      stories === 'two' && year ? 'high' : 'medium',
      `The building height or story count points to a ${labeled('two_story')} house (${yearText}, ${sizeText}). Please confirm the style.`,
    )
  }

  if (stories === 'oneHalf') {
    if (year && year >= 1962 && year <= 1992) {
      const id = hillside ? 'split_level' : 'bilevel'
      return pickGuess(
        id,
        'medium',
        `A mid-height ${year} house is often a ${labeled(id)} in this part of Bismarck. Please confirm the style.`,
      )
    }
    if (year && year < 1960 && compact) {
      return pickGuess(
        year < 1942 ? 'craftsman' : year < 1952 ? 'cape_cod' : 'minimal_traditional',
        'medium',
        `A 1.5-story outline ${yearText} matches ${labeled(year < 1942 ? 'craftsman' : year < 1952 ? 'cape_cod' : 'minimal_traditional')}. Please confirm the style.`,
      )
    }
    if (hillside && (!year || year >= 1970)) {
      return pickGuess(
        'walkout_ranch',
        'medium',
        `This mid-height house sits on a Bismarck hillside, so ${labeled('walkout_ranch')} is the best match (${yearText}). Please confirm the style.`,
      )
    }
    return pickGuess(
      year && year < 1965 ? 'cape_cod' : 'bilevel',
      'low',
      `The height looks like 1.5 stories. ${labeled(year && year < 1965 ? 'cape_cod' : 'bilevel')} is a guess for that outline.${weakTail}`,
    )
  }

  if (stories === 'one') {
    if (hillside && (!year || year >= 1968) && area >= 120) {
      return pickGuess(
        'walkout_ranch',
        year ? 'medium' : 'low',
        `A one-story hillside house is often a ${labeled('walkout_ranch')} (${yearText}, ${sizeText}). Please confirm the style.`,
      )
    }
    if (year && year < 1940) {
      return pickGuess(
        compact ? 'craftsman' : 'ranch',
        'medium',
        `A low older house ${yearText} looks like a ${labeled(compact ? 'craftsman' : 'ranch')}. Please confirm the style.`,
      )
    }
    if (year && year < 1960 && compact) {
      const id = year < 1950 ? 'minimal_traditional' : 'ranch'
      return pickGuess(
        id,
        'medium',
        `A small one-story house ${yearText} matches ${labeled(id)}. Please confirm the style.`,
      )
    }
    const id = garageLikely ? 'ranch_garage' : 'ranch'
    return pickGuess(
      id,
      year ? 'high' : 'medium',
      `A one-story ${sizeText} outline ${yearText} matches ${labeled(id)}. Please confirm the style.`,
    )
  }

  // Height and levels are usually blank on the public Bismarck layers, so year and outline do most of the work.
  if (year && year < 1935) {
    const id = large ? 'colonial' : compact ? 'craftsman' : 'colonial'
    return pickGuess(
      id,
      compact || large ? 'medium' : 'low',
      `This ${year} house in the older Bismarck stock is a best match for ${labeled(id)} (${sizeText}). Please confirm the style.`,
    )
  }

  if (year && year < 1950) {
    const id = compact ? (year < 1942 ? 'craftsman' : 'minimal_traditional') : area >= 180 ? 'colonial' : 'cape_cod'
    return pickGuess(
      id,
      compact ? 'medium' : 'low',
      `A ${year} house with an outline of ${sizeText} is a best match for ${labeled(id)}. Please confirm the style.`,
    )
  }

  if (year && year < 1965) {
    const id = compact ? 'ranch' : garageLikely ? 'ranch_garage' : 'ranch'
    return pickGuess(
      id,
      'medium',
      `Postwar Bismarck houses ${yearText} are often ${labeled(id)} (${sizeText}). Please confirm the style.`,
    )
  }

  if (year && year < 1988) {
    if (hillside && area >= 130) {
      return pickGuess(
        year < 1980 ? 'split_level' : 'walkout_ranch',
        'medium',
        `A ${year} house on a Bismarck hillside is often a ${labeled(year < 1980 ? 'split_level' : 'walkout_ranch')} (${sizeText}). Please confirm the style.`,
      )
    }
    if (year >= 1968 && year <= 1984 && area < 200) {
      return pickGuess(
        'bilevel',
        'low',
        `A ${year} suburban house of this size is often a ${labeled('bilevel')}.${weakTail}`,
      )
    }
    const id = garageLikely ? 'ranch_garage' : 'ranch'
    return pickGuess(
      id,
      'medium',
      `A ${year} house with an outline of ${sizeText} is a best match for ${labeled(id)}. Please confirm the style.`,
    )
  }

  if (year && year >= 1988) {
    if (hillside && aspect >= 1.28) {
      return pickGuess(
        'walkout_ranch',
        'low',
        `A newer hillside house with a longer outline may be a ${labeled('walkout_ranch')} (${yearText}).${weakTail}`,
      )
    }
    if (large && aspect < 1.28) {
      return pickGuess(
        'two_story',
        'medium',
        `A newer, large, nearly square outline (${sizeText}, ${yearText}) is often a ${labeled('two_story')} house with a garage. Please confirm the style.`,
      )
    }
    const id = garageLikely || area >= 140 ? 'ranch_garage' : 'ranch'
    return pickGuess(
      id,
      'medium',
      `A ${year} house with an outline of ${sizeText} is a best match for ${labeled(id)}. Please confirm the style.`,
    )
  }

  if (hillside && area >= 130) {
    return pickGuess(
      'walkout_ranch',
      'low',
      `No height or year was listed, but this hillside outline is a guess for ${labeled('walkout_ranch')}.${weakTail}`,
    )
  }
  if (compact) {
    return pickGuess(
      'ranch',
      'low',
      `No height or year was listed. A compact ${sizeText} outline is a guess for ${labeled('ranch')}.${weakTail}`,
    )
  }
  const fallback = garageLikely ? 'ranch_garage' : 'ranch'
  return pickGuess(
    fallback,
    'low',
    `No height or year was listed. The ${sizeText} outline is a guess for ${labeled(fallback)}.${weakTail}`,
  )
}

function mergeProps(primary, extra) {
  return { ...(extra || {}), ...(primary || {}) }
}

function nearestProperties(features, ring) {
  if (!features?.length || !ring?.length) return null
  const origin = centroid(ring)
  let best = null
  let bestDist = 22
  for (const feature of features) {
    const other = ringFromGeometry(feature.geometry)
    if (!other?.length) continue
    const dist = distanceMeters(origin, centroid(other))
    if (dist < bestDist) {
      bestDist = dist
      best = feature.properties || feature.attributes || null
    }
  }
  return best
}

async function enrichHouseEvidence(lat, lon, ring, sourceName, properties) {
  let props = { ...(properties || {}) }
  if (sourceName !== 'bismarck-open-data') {
    try {
      const features = await queryArcGis(
        BISMARCK_OPEN_FOOTPRINTS,
        lat,
        lon,
        'BldgHeight,NAME,ThreeStory,Year_Built,Type,MobileHome',
      )
      props = mergeProps(props, nearestProperties(features, ring))
    } catch {
      // Keep whatever attributes the footprint source already returned.
    }
  }
  return props
}

function evidenceFromLookup({ lat, ring, heightM, properties }) {
  const shape = footprintShape(ring)
  const props = properties || {}
  const threeStory = yesFlag(props.ThreeStory ?? props.THREE_STORY)
  const levels = osmLevels(props.levels)
  const height =
    heightM ||
    heightMeters(props.BLDG_HEIGHT ?? props.BldgHeight ?? props.height) ||
    (threeStory ? 9.1 : null) ||
    (levels ? levels * 3.05 : null)
  return {
    yearBuilt: yearBuilt(props.Year_Built),
    heightM: height,
    levels,
    threeStory,
    stories: storyBand({ heightM: height, levels, threeStory }),
    mobileHome: yesFlag(props.MobileHome ?? props.MOBILE_HOME),
    buildingClass: props.BUILDINGCLASS ?? props.Type ?? props.TYPE ?? null,
    areaM2: shape.areaM2,
    aspect: shape.aspect,
    widthM: shape.widthM,
    depthM: shape.depthM,
    hillside: hillsideLot(lat),
  }
}

export async function lookupFootprint(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { ok: false, error: 'Latitude and longitude are required.' }
  }

  const sources = [
    {
      name: 'bismarck-trakit',
      load: () =>
        queryArcGis(BISMARCK_BUILDINGS, lat, lon, 'BLDG_HEIGHT,NAME,BUILDINGCLASS,THREE_STORY,MOBILE_HOME,TAG'),
      height: (props) => heightMeters(props?.BLDG_HEIGHT),
    },
    {
      name: 'bismarck-open-data',
      load: () =>
        queryArcGis(BISMARCK_OPEN_FOOTPRINTS, lat, lon, 'BldgHeight,NAME,ThreeStory,Year_Built,Type,MobileHome'),
      height: (props) => heightMeters(props?.BldgHeight) || (props?.ThreeStory === '1' ? 9.1 : null),
    },
    {
      name: 'burleigh-county',
      load: () => queryArcGis(BURLEIGH_FOOTPRINTS, lat, lon, 'NAME,TYPE,SUBTYPE,Address,PrimaryBuilding'),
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
        const heightM = source.height(picked.feature.properties)
        const properties = await enrichHouseEvidence(
          lat,
          lon,
          picked.ring,
          source.name,
          picked.feature.properties,
        )
        const evidence = evidenceFromLookup({ lat, ring: picked.ring, heightM, properties })
        const suggestion = withClassNote(suggestHouseType(evidence), evidence.buildingClass)
        return {
          ok: true,
          source: source.name,
          ring: picked.ring,
          heightM,
          distanceM: picked.score,
          ...suggestion,
        }
      }
    } catch {
      // Try the next public footprint source.
    }
  }

  return { ok: false, error: 'No building outline found. Choose a house type to continue.' }
}
