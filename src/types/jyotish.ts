export type ChartStyle = "north" | "south" | "east" | "western";
export type ReaderMode = "reader" | "astrologer";
export type UiView = "upkar" | "aryabhatt";

export type AyanamshaType =
  | "Lahiri"
  | "TrueChitra"
  | "Raman"
  | "KP"
  | "Yukteswar"
  | "FaganBradley"
  | "PushyaPaksha"
  | "Aryabhata"
  | "SuryaSiddhanta"
  | "Sayan";

export type SunriseMode = "CenterRefraction" | "UpperLimbRefraction" | "CenterNoRefraction";
export type NodeDignityMode = "Neutral" | "Classical";
export type DashaYearMode = "Calendar360" | "Solar365" | "Savana360";
export type MasaMode = "Purnimanta" | "Amanta";

export interface BirthData {
  name: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Timezone offset in hours east of UTC (e.g. +5.5 for IST) */
  tz_offset: number;
  /** Latitude in decimal degrees (+North, -South) */
  latitude: number;
  /** Longitude in decimal degrees (+East, -West) */
  longitude: number;
  /** Altitude in meters */
  altitude?: number;
  place: string;
  ayanamsha: AyanamshaType;
  node_type: "Mean" | "True";
  horary_seed?: number;
  sunrise_mode?: SunriseMode;
  dasha_year_days?: number;
  dasha_year_mode?: DashaYearMode;
  masa_mode?: MasaMode;
  sav_include_lagna?: boolean;
  node_dignity_mode?: NodeDignityMode;
}

export interface PlanetPosition {
  id: string;
  name: string;
  abbr: string;
  longitude: number; // Sidereal 0..360
  tropical_longitude: number;
  latitude: number;
  speed: number;
  retrograde: boolean;
  combust: boolean;
  rashi: number; // 0..11 (Aries=0 .. Pisces=11)
  rashi_name: string;
  degree_in_rashi: number; // 0..30
  dms: string;
  nakshatra: number; // 0..26
  nakshatra_name: string;
  nakshatra_lord: string;
  pada: number; // 1..4
  house: number; // 1..12 from Lagna
  dignity: string; // Exalted, Moolatrikona, Own, Great Friend, Friend, Neutral, Enemy, Great Enemy, Debilitated
  karaka: string; // AK, AmK, BK, MK, PK, GK, DK or ""
  vargottama: boolean;
}

export interface SpecialLagna {
  name: string;
  abbr: string;
  longitude: number;
  rashi: number;
  rashi_name: string;
  degree_in_rashi: number;
  dms: string;
}

export interface DivisionalPlacement {
  id: string;
  abbr: string;
  rashi: number; // 0..11
  degree_in_rashi: number;
  retrograde: boolean;
  combust: boolean;
  dignity: string;
  vargottama: boolean;
}

export interface DivisionalChart {
  code: string; // "D1", "D2", ..., "D60"
  name: string;
  sanskrit_name: string;
  signification: string;
  lagna_rashi: number;
  placements: DivisionalPlacement[];
}

export interface PanchangaInfo {
  vara: string;
  vara_lord: string;
  tithi_number: number;
  tithi_name: string;
  paksha: string;
  tithi_percent_left: number;
  nakshatra_name: string;
  nakshatra_lord: string;
  nakshatra_pada: number;
  nakshatra_percent_left: number;
  yoga_name: string;
  karana_name: string;
  sunrise: string;
  sunset: string;
  day_duration: string;
  hora_lord: string;
  rahu_kaal: string;
  yamaganda: string;
  gulika_kaal: string;
  abhijit_muhurta: string;
  samvatsara: string;
  masa: string;
  ayanamsha_value: number;
  ayanamsha_dms: string;
  julian_day: number;
}

export interface DashaPeriod {
  lord: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  start_datetime?: string; // YYYY-MM-DD HH:MM
  end_datetime?: string;
  start_jd?: number;
  end_jd?: number;
  duration_years: number;
  raw_start_yr?: number;
  raw_end_yr?: number;
  balance_hms?: string;
  is_current: boolean;
  sub_periods: DashaPeriod[];
}

export interface DashaSublevelResponse {
  sookshmas: DashaPeriod[];
  reading: string;
}

export interface ActiveDashaChain {
  system_name: string;
  mahadasha: string;
  antardasha: string;
  pratyantardasha: string;
  sookshma: string;
  prana: string;
  prana_window: string;
  reading: string;
}

export interface CharacterSection {
  title: string;
  basis: string;
  summary: string;
  traits: string[];
}

export interface BalanceItem {
  label: string;
  percent: number;
  count: number;
}

export interface CharacterProfile {
  person_name: string;
  headline_archetype: string;
  core_essence: string;
  gana: string;
  nadi: string;
  yoni: string;
  nakshatra_deity: string;
  dominant_planet: string;
  elements: BalanceItem[];
  modalities: BalanceItem[];
  sections: CharacterSection[];
  strengths: string[];
  career_inclinations: string[];
  relationship_style: string;
  growth_advice: string[];
}

export interface DashaSystemResult {
  system_name: string;
  description: string;
  total_years: number;
  mahadashas: DashaPeriod[];
}

export interface ShadbalaEntry {
  planet: string;
  sthana_bala: number;
  dig_bala: number;
  kala_bala: number;
  chesta_bala: number;
  naisargika_bala: number;
  drik_bala: number;
  total_virupas: number;
  total_rupas: number;
  required_rupas: number;
  ratio: number;
  ishta_phala: number;
  kashta_phala: number;
  strength_label: string;
}

export interface AshtakavargaTable {
  planet: string;
  bindus: number[]; // 12 rashis (Aries..Pisces)
  total: number;
  trikona_reduced: number[];
  ekadhipatya_reduced: number[];
  prastara?: number[][]; // 8 contributors (Sun..Sat, Lagna) x 12 rashis
}

export interface BhavaCusp {
  house: number;
  madhya_lon: number;
  madhya_rashi: number;
  madhya_rashi_name: string;
  madhya_dms: string;
  sandhi_start_lon: number;
  sandhi_start_dms: string;
  sandhi_end_lon: number;
  sandhi_end_dms: string;
  planets: string[];
}

export interface BhavaChalitPlacement {
  id: string;
  name: string;
  abbr: string;
  rashi_house: number;
  chalit_house: number;
  shifted: boolean;
}

export interface BhavaChalitResult {
  system: string;
  cusps: BhavaCusp[];
  placements: BhavaChalitPlacement[];
  chart: DivisionalChart;
}

export interface VimsopakaEntry {
  planet: string;
  shadvarga: number;
  saptavarga: number;
  dashavarga: number;
  shodashavarga: number;
  label: string;
}

export interface BhavaBalaEntry {
  house: number;
  rashi_name: string;
  lord: string;
  bhavadhipati_bala: number;
  bhava_dig_bala: number;
  bhava_drishti_bala: number;
  total_virupas: number;
  total_rupas: number;
  rank: number;
}

export interface PlanetAvasthaEntry {
  planet: string;
  baladi: string;
  baladi_effect: string;
  jagradadi: string;
  deeptadi: string;
  lajjitadi?: string;
  shayanadi?: string;
}

export interface AvakahadaChakra {
  lagna_lord: string;
  rashi_lord: string;
  nakshatra_pada: string;
  nakshatra_lord: string;
  gana: string;
  yoni: string;
  nadi: string;
  varna: string;
  vashya: string;
  tatva: string;
  paya_rashi: string;
  paya_nakshatra: string;
  namakshar: string;
  bhayat: string;
  bhabhog: string;
}

export interface GhatakChakra {
  rashi: string;
  masa: string;
  tithi: string;
  vara: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  prahara: string;
  lagna: string;
}

export interface TaraChakraRow {
  tara_number: number;
  tara_name: string;
  favorable: boolean;
  nakshatras: string[];
}

export interface ClassicalChakras {
  avakahada: AvakahadaChakra;
  ghatak: GhatakChakra;
  tara: TaraChakraRow[];
}

export interface MaitriRow {
  planet: string;
  relations: string[];
}

export interface LalKitabPlanet {
  id: string;
  name: string;
  abbr: string;
  natal_house: number;
  varshphal_house: number;
  pakka_ghar: number;
  nature: string;
  note: string;
  upaya: string;
}

export interface LalKitabRina {
  name: string;
  present: boolean;
  trigger: string;
  effect: string;
  remedy: string;
}

export interface LalKitabResult {
  age: number;
  chart: DivisionalChart;
  planets: LalKitabPlanet[];
  rinas: LalKitabRina[];
}

export interface AshtakavargaResult {
  bav: AshtakavargaTable[];
  sav: number[]; // 12 rashis
  sav_total: number;
  lagna_bav?: number[];
}

export interface YogaItem {
  name: string;
  category: "Rajayoga" | "Dhana" | "Mahapurusha" | "Chandra" | "Surya" | "Dosha" | "Special";
  present: boolean;
  strength: "Strong" | "Moderate" | "Mild" | "Afflicted";
  planets: string[];
  description: string;
}

export interface KpCuspEntry {
  house: number;
  longitude: number;
  rashi_name: string;
  dms: string;
  sign_lord: string;
  star_lord: string;
  sub_lord: string;
  sub_sub_lord: string;
}

export interface KpPlanetEntry {
  planet: string;
  rashi_name: string;
  dms: string;
  bhava: number;
  sign_lord: string;
  star_lord: string;
  sub_lord: string;
  sub_sub_lord: string;
  significators: number[];
}

export interface KpTopicEvaluation {
  topic: string;
  primary_cusp: number;
  sub_lord: string;
  supporting_houses: number[];
  signified_houses: number[];
  promise: string;
  timing_window: string;
  summary: string;
}

export interface KpResult {
  cusps: KpCuspEntry[];
  planets: KpPlanetEntry[];
  ruling_planets: string[];
  topic_evaluations: KpTopicEvaluation[];
}

export interface ArudhaEntry {
  code: string;
  house_num: number;
  rashi: number;
  rashi_name: string;
  house_from_lagna: number;
}

export interface ArgalaEntry {
  argala_type: string;
  argala_planets: string[];
  virodha_planets: string[];
  status: string;
}

export interface JaiminiResult {
  atmakaraka: string;
  karakamsa_rashi: number;
  karakamsa_rashi_name: string;
  karakamsa_planets: string[];
  arudhas: ArudhaEntry[];
  argalas: ArgalaEntry[];
  lagna_rashi_drishti: string[];
}

export interface UpagrahaEntry {
  name: string;
  abbr: string;
  longitude: number;
  rashi: number;
  rashi_name: string;
  dms: string;
  house: number;
  note: string;
}

export interface KootaScore {
  name: string;
  obtained: number;
  max: number;
  note: string;
}

export interface ManglikReport {
  from_lagna: boolean;
  from_moon: boolean;
  from_venus: boolean;
  mars_house_lagna: number;
  mars_house_moon: number;
  mars_house_venus: number;
  severity: string;
  cancelled: boolean;
  cancellation_reasons: string[];
}

export interface DoshaCheck {
  name: string;
  present: boolean;
  cancelled: boolean;
  detail: string;
}

export interface SynastryInsight {
  category: string;
  status: string;
  detail: string;
}

export interface MatchResult {
  person_a: ChartCalculationResponse;
  person_b: ChartCalculationResponse;
  kootas: KootaScore[];
  total_score: number;
  max_score: number;
  verdict: string;
  manglik_a: boolean;
  manglik_b: boolean;
  manglik_note: string;
  manglik_report_a?: ManglikReport;
  manglik_report_b?: ManglikReport;
  dosha_checks?: DoshaCheck[];
  synastry_insights?: SynastryInsight[];
  synastry_score?: number;
}

export interface ChartCalculationResponse {
  birth_data: BirthData;
  lagna: PlanetPosition;
  planets: PlanetPosition[];
  special_lagnas: SpecialLagna[];
  panchanga: PanchangaInfo;
  vargas: DivisionalChart[];
  dashas: DashaSystemResult[];
  shadbala: ShadbalaEntry[];
  ashtakavarga: AshtakavargaResult;
  yogas: YogaItem[];
  kp: KpResult;
  jaimini: JaiminiResult;
  upagrahas: UpagrahaEntry[];
  active_dasha_chain: ActiveDashaChain;
  character: CharacterProfile;
  bhava_chalit?: BhavaChalitResult;
  vimsopaka?: VimsopakaEntry[];
  bhava_bala?: BhavaBalaEntry[];
  avasthas?: PlanetAvasthaEntry[];
  panchadha_maitri?: MaitriRow[];
  lal_kitab?: LalKitabResult;
  classical_chakras?: ClassicalChakras;
}

export interface TransitPlanet {
  id: string;
  name: string;
  abbr: string;
  rashi: number;
  rashi_name: string;
  degree_in_rashi: number;
  dms: string;
  nakshatra_name: string;
  retrograde: boolean;
  house_from_lagna: number;
  house_from_moon: number;
  bav_bindus: number;
  sav_bindus: number;
  favorable: boolean;
  vedha_blocked: boolean;
  vedha_by: string | null;
  note: string;
  kakshya_lord?: string;
  kakshya_bindu?: boolean;
}

export interface ChoghadiyaSlot {
  name: string;
  ruler: string;
  quality: "Amrit" | "Shubh" | "Labh" | "Char" | "Rog" | "Kaal" | "Udveg";
  auspicious: boolean;
  start: string;
  end: string;
  is_day: boolean;
}

export interface HoraSlot {
  hour_index: number;
  lord: string;
  start: string;
  end: string;
  is_day: boolean;
}

export interface TransitAndMuhurtaResponse {
  transit_datetime: string;
  panchanga: PanchangaInfo;
  transit_lagna_rashi: number;
  transit_planets: TransitPlanet[];
  sade_sati_status: string;
  chandrashtama: boolean;
  tara_bala_name: string;
  tara_bala_favorable: boolean;
  chandra_bala_house: number;
  chandra_bala_favorable: boolean;
  muhurta_score: number;
  choghadiya: ChoghadiyaSlot[];
  horas: HoraSlot[];
}

export interface SahamEntry {
  name: string;
  sanskrit: string;
  rashi: number;
  rashi_name: string;
  degree_in_rashi: number;
  dms: string;
}

export interface VarshaphalaResponse {
  target_year: number;
  age: number;
  solar_return_datetime: string;
  lagna: PlanetPosition;
  planets: PlanetPosition[];
  muntha_rashi: number;
  muntha_rashi_name: string;
  muntha_house: number;
  muntha_lord: string;
  varsheshwara: string;
  panchavargeeya_bala: { planet: string; score: number }[];
  mudda_dasha: DashaPeriod[];
  sahams: SahamEntry[];
  varga_d1: DivisionalChart;
}

export interface CityEntry {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
  tz: number;
  iana?: string;
}

export interface HourlyPrediction {
  hour_num: number;
  time_window: string;
  is_day: boolean;
  hora_lord: string;
  choghadiya: string;
  score: number;
  rating: string;
  prediction: string;
}

export interface DailyPrediction {
  date: string;
  weekday: string;
  tithi: string;
  moon_nakshatra: string;
  moon_rashi: string;
  moon_house: number;
  sav_bindus: number;
  active_dasha: string;
  score: number;
  summary: string;
  career: string;
  relationships: string;
  health: string;
  rahu_kaal: string;
}

export interface DomainScores {
  career: number;
  wealth: number;
  love: number;
  health: number;
  home: number;
  spiritual: number;
  best_domain: string;
  caution_domain: string;
}

export interface TurningPoint {
  date: string;
  category: string;
  title: string;
  impact: string;
  before_score: number;
  after_score: number;
  detail: string;
}

export interface DoubleTransitWindow {
  year: number;
  houses_activated: number[];
  theme: string;
  jupiter_rashi: string;
  saturn_rashi: string;
}

export interface CalendarDayScore {
  date: string;
  day: number;
  weekday: string;
  score: number;
  tier: string;
  moon_house: number;
  tara_name: string;
  chandrashtama: boolean;
  tithi: string;
  best_for: string;
}

export interface MonthlyPrediction {
  month: number;
  month_name: string;
  active_dasha: string;
  sun_house: number;
  jupiter_house: number;
  saturn_house: number;
  score: number;
  rating: string;
  outlook: string;
  domains: DomainScores;
}

export interface ScoreBreakdown {
  base: number;
  dasha: number;
  transits: number;
  ashtakavarga: number;
  varshaphala: number;
  yogas_confluence: number;
}

export interface YearlyLifeEntry {
  age: number;
  year: number;
  mahadasha: string;
  antardasha: string;
  jupiter_rashi: string;
  jupiter_house: number;
  saturn_rashi: string;
  saturn_house: number;
  muntha_rashi: string;
  sade_sati: boolean;
  milestones: string[];
  score: number;
  phase_label: string;
  summary: string;
  domains: DomainScores;
  score_min?: number;
  score_max?: number;
  breakdown?: ScoreBreakdown;
  antardashas?: string[];
  rahu_rashi?: string;
  rahu_house?: number;
  varsha_lagna?: string;
  muntha_house?: number;
  muntha_lord?: string;
  dhaiya?: boolean;
  double_transit_houses?: number[];
  vedha_notes?: string[];
  yogini_dasha?: string;
  chara_dasha?: string;
  confluence_score?: number;
}

export interface PredictionResponse {
  person_name: string;
  focus_date: string;
  active_dasha: string;
  panchanga: PanchangaInfo;
  current_domains: DomainScores;
  hourly: HourlyPrediction[];
  daily_week: DailyPrediction[];
  monthly: MonthlyPrediction[];
  hundred_year: YearlyLifeEntry[];
  month_calendar: CalendarDayScore[];
  turning_points: TurningPoint[];
  double_transits: DoubleTransitWindow[];
}
