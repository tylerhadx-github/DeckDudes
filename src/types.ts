export type HouseId =
  | 'ranch'
  | 'ranch_garage'
  | 'split_level'
  | 'bilevel'
  | 'walkout_ranch'
  | 'two_story'
  | 'cape_cod'
  | 'craftsman'
  | 'minimal_traditional'
  | 'colonial'

export type DeckShape = 'rect' | 'L' | 'wrap'
export type BoardDir = 'length' | 'width'
export type FlooringId =
  | 'pt_pine'
  | 'cedar'
  | 'saddle'
  | 'beach_dune'
  | 'clam_shell'
  | 'spiced_rum'
  | 'havana_gold'
  | 'island_mist'
  | 'lava_rock'
  | 'pvc_slate'
  | 'woodgrain'
export type CameraPreset = 'orbit' | 'backyard' | 'street' | 'top' | 'deck'
export type RailingId = 'none' | 'wood' | 'metal' | 'cable'
export type PostStyle = 'square' | 'turned'
export type StairRun = 'none' | 'short' | 'long'
export type StairTurn = 'straight' | 'corner'
export type StairSide = 'left' | 'center' | 'right'
export type GarageSide = 'left' | 'right'
export type PlantKind = 'tree' | 'shrub'
export type SceneMode = 'film' | 'builder'

export interface LonLat {
  lon: number
  lat: number
}

export interface Planting {
  id: string
  kind: PlantKind
  x: number
  z: number
  rot: number
  scale: number
}

export interface DeckDesign {
  shape: DeckShape
  widthFt: number
  depthFt: number
  heightFt: number
  boardDir: BoardDir
  flooring: FlooringId
  fascia: string
  railing: RailingId
  postStyle: PostStyle
  railHeightFt: number
  stairs: StairRun
  stairSide: StairSide
  stairTurn: StairTurn
  covered: boolean
  doorOffset: number
}

export interface SiteDesign {
  houseType: HouseId
  address: string
  lat: number | null
  lon: number | null
  footprint: LonLat[] | null
  footprintHeightM: number | null
  attachEdge: number
  garageSide: GarageSide
  useFootprint: boolean
  deck: DeckDesign
  vegetation: boolean
  plants: Planting[]
}

export interface HousePack {
  id: HouseId
  name: string
  summary: string
  widthM: number
  depthM: number
  wallHeightM: number
  firstFloorM: number
  walkout: boolean
  garage: boolean
}
