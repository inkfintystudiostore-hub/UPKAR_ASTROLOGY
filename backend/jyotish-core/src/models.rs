use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BirthData {
    pub name: String,
    pub year: i32,
    pub month: u32,
    pub day: u32,
    pub hour: u32,
    pub minute: u32,
    pub second: u32,
    pub tz_offset: f64,
    pub latitude: f64,
    pub longitude: f64,
    #[serde(default)]
    pub altitude: f64,
    pub place: String,
    #[serde(default = "default_ayanamsha")]
    pub ayanamsha: String,
    #[serde(default = "default_node_type")]
    pub node_type: String,
    /// Optional KP Horary seed number (1..=249) for Prashna cusp rotation
    #[serde(default)]
    pub horary_seed: Option<u16>,
    /// Sunrise/sunset limb/refraction mode: "CenterNoRefraction" (Aryabhatt default)
    #[serde(default = "default_sunrise_mode")]
    pub sunrise_mode: String,
    /// Dasha year length in days (360.0 Aryabhatt default)
    #[serde(default = "default_dasha_year_days")]
    pub dasha_year_days: f64,
    /// Dasha year calculation mode: "Calendar360" (Aryabhatt default), "Solar365", or "Savana360"
    #[serde(default = "default_dasha_year_mode")]
    pub dasha_year_mode: String,
    /// Lunar month (Masa) convention: "Purnimanta" (North Indian / Aryabhatt default) or "Amanta"
    #[serde(default = "default_masa_mode")]
    pub masa_mode: String,
    /// Whether to include Lagna BAV (+49) in Sarvashtakavarga (386 Aryabhatt default vs 337)
    #[serde(default = "default_sav_include_lagna")]
    pub sav_include_lagna: bool,
    /// Rahu/Ketu dignity mode: "Classical" (Aryabhatt default) or "Neutral"
    #[serde(default = "default_node_dignity_mode")]
    pub node_dignity_mode: String,
}

fn default_ayanamsha() -> String {
    "Lahiri".to_string()
}

fn default_node_type() -> String {
    "Mean".to_string()
}

fn default_sunrise_mode() -> String {
    "CenterNoRefraction".to_string()
}

fn default_dasha_year_days() -> f64 {
    360.0
}

fn default_dasha_year_mode() -> String {
    "Calendar360".to_string()
}

fn default_masa_mode() -> String {
    "Purnimanta".to_string()
}

fn default_sav_include_lagna() -> bool {
    true
}

fn default_node_dignity_mode() -> String {
    "Classical".to_string()
}

impl BirthData {
    pub fn effective_dasha_year_mode(&self) -> &str {
        match self.dasha_year_mode.as_str() {
            "Solar365" | "Savana360" | "Calendar360" => self.dasha_year_mode.as_str(),
            _ => "Calendar360",
        }
    }
}

impl Default for BirthData {
    fn default() -> Self {
        Self {
            name: String::new(),
            year: 2000,
            month: 1,
            day: 1,
            hour: 12,
            minute: 0,
            second: 0,
            tz_offset: 5.5,
            latitude: 23.6739,
            longitude: 86.9524,
            altitude: 0.0,
            place: String::new(),
            ayanamsha: default_ayanamsha(),
            node_type: default_node_type(),
            horary_seed: None,
            sunrise_mode: default_sunrise_mode(),
            dasha_year_days: default_dasha_year_days(),
            dasha_year_mode: default_dasha_year_mode(),
            masa_mode: default_masa_mode(),
            sav_include_lagna: default_sav_include_lagna(),
            node_dignity_mode: default_node_dignity_mode(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlanetPosition {
    pub id: String,
    pub name: String,
    pub abbr: String,
    pub longitude: f64,
    pub tropical_longitude: f64,
    pub latitude: f64,
    pub speed: f64,
    pub retrograde: bool,
    pub combust: bool,
    pub rashi: usize,
    pub rashi_name: String,
    pub degree_in_rashi: f64,
    pub dms: String,
    pub nakshatra: usize,
    pub nakshatra_name: String,
    pub nakshatra_lord: String,
    pub pada: u8,
    pub house: usize,
    pub dignity: String,
    pub karaka: String,
    pub vargottama: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpecialLagna {
    pub name: String,
    pub abbr: String,
    pub longitude: f64,
    pub rashi: usize,
    pub rashi_name: String,
    pub degree_in_rashi: f64,
    pub dms: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DivisionalPlacement {
    pub id: String,
    pub abbr: String,
    pub rashi: usize,
    pub degree_in_rashi: f64,
    pub retrograde: bool,
    pub combust: bool,
    pub dignity: String,
    pub vargottama: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DivisionalChart {
    pub code: String,
    pub name: String,
    pub sanskrit_name: String,
    pub signification: String,
    pub lagna_rashi: usize,
    pub placements: Vec<DivisionalPlacement>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PanchangaInfo {
    pub vara: String,
    pub vara_lord: String,
    pub tithi_number: u8,
    pub tithi_name: String,
    pub paksha: String,
    pub tithi_percent_left: f64,
    pub nakshatra_name: String,
    pub nakshatra_lord: String,
    pub nakshatra_pada: u8,
    pub nakshatra_percent_left: f64,
    pub yoga_name: String,
    pub karana_name: String,
    pub sunrise: String,
    pub sunset: String,
    pub day_duration: String,
    pub hora_lord: String,
    pub rahu_kaal: String,
    pub yamaganda: String,
    pub gulika_kaal: String,
    pub abhijit_muhurta: String,
    pub samvatsara: String,
    pub masa: String,
    pub ayanamsha_value: f64,
    pub ayanamsha_dms: String,
    pub julian_day: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashaPeriod {
    pub lord: String,
    pub start_date: String,
    pub end_date: String,
    #[serde(default)]
    pub start_datetime: String,
    #[serde(default)]
    pub end_datetime: String,
    #[serde(default)]
    pub start_jd: f64,
    #[serde(default)]
    pub end_jd: f64,
    pub duration_years: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub raw_start_yr: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub raw_end_yr: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub balance_hms: Option<String>,
    pub is_current: bool,
    pub sub_periods: Vec<DashaPeriod>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashaSublevelRequest {
    pub system_name: String,
    pub pd_lord: String,
    pub pd_start_jd: f64,
    pub pd_end_jd: f64,
    pub tz_offset: f64,
    pub birth_data: Option<BirthData>,
    pub md_lord: Option<String>,
    pub ad_lord: Option<String>,
    #[serde(default)]
    pub pd_raw_start_yr: Option<f64>,
    #[serde(default)]
    pub pd_raw_end_yr: Option<f64>,
    #[serde(default)]
    pub dasha_year_mode: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashaSublevelResponse {
    pub sookshmas: Vec<DashaPeriod>,
    pub reading: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveDashaChain {
    pub system_name: String,
    pub mahadasha: String,
    pub antardasha: String,
    pub pratyantardasha: String,
    pub sookshma: String,
    pub prana: String,
    pub prana_window: String,
    pub reading: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterSection {
    pub title: String,
    pub basis: String,
    pub summary: String,
    pub traits: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BalanceItem {
    pub label: String,
    pub percent: u8,
    pub count: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterProfile {
    pub person_name: String,
    pub headline_archetype: String,
    pub core_essence: String,
    pub gana: String,
    pub nadi: String,
    pub yoni: String,
    pub nakshatra_deity: String,
    pub dominant_planet: String,
    pub elements: Vec<BalanceItem>,
    pub modalities: Vec<BalanceItem>,
    pub sections: Vec<CharacterSection>,
    pub strengths: Vec<String>,
    pub career_inclinations: Vec<String>,
    pub relationship_style: String,
    pub growth_advice: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashaSystemResult {
    pub system_name: String,
    pub description: String,
    pub total_years: f64,
    pub mahadashas: Vec<DashaPeriod>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShadbalaEntry {
    pub planet: String,
    pub sthana_bala: f64,
    pub dig_bala: f64,
    pub kala_bala: f64,
    pub chesta_bala: f64,
    pub naisargika_bala: f64,
    pub drik_bala: f64,
    pub total_virupas: f64,
    pub total_rupas: f64,
    pub required_rupas: f64,
    pub ratio: f64,
    pub ishta_phala: f64,
    pub kashta_phala: f64,
    pub strength_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AshtakavargaTable {
    pub planet: String,
    pub bindus: [u8; 12],
    pub total: u16,
    pub trikona_reduced: [u8; 12],
    pub ekadhipatya_reduced: [u8; 12],
    /// Prastarashtakavarga (PAV): 8 contributors (Sun, Moon, Mars, Merc, Jup, Ven, Sat, Lagna) x 12 rashis
    #[serde(default)]
    pub prastara: [[u8; 12]; 8],
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BhavaCusp {
    pub house: usize,
    pub madhya_lon: f64,
    pub madhya_rashi: usize,
    pub madhya_rashi_name: String,
    pub madhya_dms: String,
    pub sandhi_start_lon: f64,
    pub sandhi_start_dms: String,
    pub sandhi_end_lon: f64,
    pub sandhi_end_dms: String,
    pub planets: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BhavaChalitPlacement {
    pub id: String,
    pub name: String,
    pub abbr: String,
    pub rashi_house: usize,
    pub chalit_house: usize,
    pub shifted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BhavaChalitResult {
    pub system: String,
    pub cusps: Vec<BhavaCusp>,
    pub placements: Vec<BhavaChalitPlacement>,
    pub chart: DivisionalChart,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct VimsopakaEntry {
    pub planet: String,
    pub shadvarga: f64,
    pub saptavarga: f64,
    pub dashavarga: f64,
    pub shodashavarga: f64,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BhavaBalaEntry {
    pub house: usize,
    pub rashi_name: String,
    pub lord: String,
    pub bhavadhipati_bala: f64,
    pub bhava_dig_bala: f64,
    pub bhava_drishti_bala: f64,
    pub total_virupas: f64,
    pub total_rupas: f64,
    pub rank: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PlanetAvasthaEntry {
    pub planet: String,
    pub baladi: String,
    pub baladi_effect: String,
    pub jagradadi: String,
    pub deeptadi: String,
    #[serde(default)]
    pub lajjitadi: String,
    #[serde(default)]
    pub shayanadi: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AvakahadaChakra {
    pub lagna_lord: String,
    pub rashi_lord: String,
    pub nakshatra_pada: String,
    pub nakshatra_lord: String,
    pub gana: String,
    pub yoni: String,
    pub nadi: String,
    pub varna: String,
    pub vashya: String,
    pub tatva: String,
    pub paya_rashi: String,
    pub paya_nakshatra: String,
    pub namakshar: String,
    pub bhayat: String,
    pub bhabhog: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct GhatakChakra {
    pub rashi: String,
    pub masa: String,
    pub tithi: String,
    pub vara: String,
    pub nakshatra: String,
    pub yoga: String,
    pub karana: String,
    pub prahara: String,
    pub lagna: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct TaraChakraRow {
    pub tara_number: u8,
    pub tara_name: String,
    pub favorable: bool,
    pub nakshatras: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ClassicalChakras {
    pub avakahada: AvakahadaChakra,
    pub ghatak: GhatakChakra,
    pub tara: Vec<TaraChakraRow>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct MaitriRow {
    pub planet: String,
    pub relations: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LalKitabPlanet {
    pub id: String,
    pub name: String,
    pub abbr: String,
    pub natal_house: usize,
    pub varshphal_house: usize,
    pub pakka_ghar: usize,
    pub nature: String,
    pub note: String,
    pub upaya: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LalKitabRina {
    pub name: String,
    pub present: bool,
    pub trigger: String,
    pub effect: String,
    pub remedy: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LalKitabResult {
    pub age: usize,
    pub chart: DivisionalChart,
    pub planets: Vec<LalKitabPlanet>,
    pub rinas: Vec<LalKitabRina>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AshtakavargaResult {
    pub bav: Vec<AshtakavargaTable>,
    pub sav: [u16; 12],
    pub sav_total: u16,
    #[serde(default)]
    pub lagna_bav: Option<[u8; 12]>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YogaItem {
    pub name: String,
    pub category: String,
    pub present: bool,
    pub strength: String,
    pub planets: Vec<String>,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KpCuspEntry {
    pub house: usize,
    pub longitude: f64,
    pub rashi_name: String,
    pub dms: String,
    pub sign_lord: String,
    pub star_lord: String,
    pub sub_lord: String,
    pub sub_sub_lord: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KpPlanetEntry {
    pub planet: String,
    pub rashi_name: String,
    pub dms: String,
    pub bhava: usize,
    pub sign_lord: String,
    pub star_lord: String,
    pub sub_lord: String,
    pub sub_sub_lord: String,
    pub significators: Vec<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KpTopicEvaluation {
    pub topic: String,
    pub primary_cusp: usize,
    pub sub_lord: String,
    pub supporting_houses: Vec<usize>,
    pub signified_houses: Vec<usize>,
    pub promise: String,
    pub timing_window: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KpResult {
    pub cusps: Vec<KpCuspEntry>,
    pub planets: Vec<KpPlanetEntry>,
    pub ruling_planets: Vec<String>,
    #[serde(default)]
    pub topic_evaluations: Vec<KpTopicEvaluation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArudhaEntry {
    pub code: String,
    pub house_num: usize,
    pub rashi: usize,
    pub rashi_name: String,
    pub house_from_lagna: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArgalaEntry {
    pub argala_type: String,
    pub argala_planets: Vec<String>,
    pub virodha_planets: Vec<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JaiminiResult {
    pub atmakaraka: String,
    pub karakamsa_rashi: usize,
    pub karakamsa_rashi_name: String,
    pub karakamsa_planets: Vec<String>,
    pub arudhas: Vec<ArudhaEntry>,
    pub argalas: Vec<ArgalaEntry>,
    pub lagna_rashi_drishti: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpagrahaEntry {
    pub name: String,
    pub abbr: String,
    pub longitude: f64,
    pub rashi: usize,
    pub rashi_name: String,
    pub dms: String,
    pub house: usize,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KootaScore {
    pub name: String,
    pub obtained: f64,
    pub max: f64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchRequest {
    pub person_a: BirthData,
    pub person_b: BirthData,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ManglikReport {
    pub from_lagna: bool,
    pub from_moon: bool,
    pub from_venus: bool,
    pub mars_house_lagna: usize,
    pub mars_house_moon: usize,
    pub mars_house_venus: usize,
    pub severity: String,
    pub cancelled: bool,
    pub cancellation_reasons: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DoshaCheck {
    pub name: String,
    pub present: bool,
    pub cancelled: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SynastryInsight {
    pub category: String,
    pub status: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchResult {
    pub person_a: ChartCalculationResponse,
    pub person_b: ChartCalculationResponse,
    pub kootas: Vec<KootaScore>,
    pub total_score: f64,
    pub max_score: f64,
    pub verdict: String,
    pub manglik_a: bool,
    pub manglik_b: bool,
    pub manglik_note: String,
    #[serde(default)]
    pub manglik_report_a: ManglikReport,
    #[serde(default)]
    pub manglik_report_b: ManglikReport,
    #[serde(default)]
    pub dosha_checks: Vec<DoshaCheck>,
    #[serde(default)]
    pub synastry_insights: Vec<SynastryInsight>,
    #[serde(default)]
    pub synastry_score: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChartCalculationResponse {
    pub birth_data: BirthData,
    pub lagna: PlanetPosition,
    pub planets: Vec<PlanetPosition>,
    pub special_lagnas: Vec<SpecialLagna>,
    pub panchanga: PanchangaInfo,
    pub vargas: Vec<DivisionalChart>,
    pub dashas: Vec<DashaSystemResult>,
    pub shadbala: Vec<ShadbalaEntry>,
    pub ashtakavarga: AshtakavargaResult,
    pub yogas: Vec<YogaItem>,
    pub kp: KpResult,
    pub jaimini: JaiminiResult,
    pub upagrahas: Vec<UpagrahaEntry>,
    pub active_dasha_chain: ActiveDashaChain,
    pub character: CharacterProfile,
    #[serde(default)]
    pub bhava_chalit: BhavaChalitResult,
    #[serde(default)]
    pub vimsopaka: Vec<VimsopakaEntry>,
    #[serde(default)]
    pub bhava_bala: Vec<BhavaBalaEntry>,
    #[serde(default)]
    pub avasthas: Vec<PlanetAvasthaEntry>,
    #[serde(default)]
    pub panchadha_maitri: Vec<MaitriRow>,
    #[serde(default)]
    pub lal_kitab: LalKitabResult,
    #[serde(default)]
    pub classical_chakras: ClassicalChakras,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransitRequest {
    pub birth_data: BirthData,
    pub year: i32,
    pub month: u32,
    pub day: u32,
    pub hour: u32,
    pub minute: u32,
    pub tz_offset: f64,
    pub latitude: f64,
    pub longitude: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransitPlanet {
    pub id: String,
    pub name: String,
    pub abbr: String,
    pub rashi: usize,
    pub rashi_name: String,
    pub degree_in_rashi: f64,
    pub dms: String,
    pub nakshatra_name: String,
    pub retrograde: bool,
    pub house_from_lagna: usize,
    pub house_from_moon: usize,
    pub bav_bindus: u8,
    pub sav_bindus: u16,
    pub favorable: bool,
    pub vedha_blocked: bool,
    pub vedha_by: Option<String>,
    pub note: String,
    #[serde(default)]
    pub kakshya_lord: String,
    #[serde(default)]
    pub kakshya_bindu: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChoghadiyaSlot {
    pub name: String,
    pub ruler: String,
    pub quality: String,
    pub auspicious: bool,
    pub start: String,
    pub end: String,
    pub is_day: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HoraSlot {
    pub hour_index: u8,
    pub lord: String,
    pub start: String,
    pub end: String,
    pub is_day: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransitAndMuhurtaResponse {
    pub transit_datetime: String,
    pub panchanga: PanchangaInfo,
    pub transit_lagna_rashi: usize,
    pub transit_planets: Vec<TransitPlanet>,
    pub sade_sati_status: String,
    pub chandrashtama: bool,
    pub tara_bala_name: String,
    pub tara_bala_favorable: bool,
    pub chandra_bala_house: usize,
    pub chandra_bala_favorable: bool,
    pub muhurta_score: u8,
    pub choghadiya: Vec<ChoghadiyaSlot>,
    pub horas: Vec<HoraSlot>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VarshaphalaRequest {
    pub birth_data: BirthData,
    pub target_year: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SahamEntry {
    pub name: String,
    pub sanskrit: String,
    pub rashi: usize,
    pub rashi_name: String,
    pub degree_in_rashi: f64,
    pub dms: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PanchavargeeyaEntry {
    pub planet: String,
    pub score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VarshaphalaResponse {
    pub target_year: i32,
    pub age: i32,
    pub solar_return_datetime: String,
    pub lagna: PlanetPosition,
    pub planets: Vec<PlanetPosition>,
    pub muntha_rashi: usize,
    pub muntha_rashi_name: String,
    pub muntha_house: usize,
    pub muntha_lord: String,
    pub varsheshwara: String,
    pub panchavargeeya_bala: Vec<PanchavargeeyaEntry>,
    pub mudda_dasha: Vec<DashaPeriod>,
    pub sahams: Vec<SahamEntry>,
    pub varga_d1: DivisionalChart,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PredictionRequest {
    pub birth_data: BirthData,
    pub target_year: i32,
    pub target_month: u32,
    pub target_day: u32,
    /// Optional dasha year length in days: 365.2425 (Gregorian), 365.25636 (Sidereal), or 360.0 (Savana)
    #[serde(default)]
    pub dasha_year_days: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HourlyPrediction {
    pub hour_num: u8,
    pub time_window: String,
    pub is_day: bool,
    pub hora_lord: String,
    pub choghadiya: String,
    pub score: u8,
    pub rating: String,
    pub prediction: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyPrediction {
    pub date: String,
    pub weekday: String,
    pub tithi: String,
    pub moon_nakshatra: String,
    pub moon_rashi: String,
    pub moon_house: usize,
    pub sav_bindus: u16,
    pub active_dasha: String,
    pub score: u8,
    pub summary: String,
    pub career: String,
    pub relationships: String,
    pub health: String,
    pub rahu_kaal: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DomainScores {
    pub career: u8,
    pub wealth: u8,
    pub love: u8,
    pub health: u8,
    pub home: u8,
    pub spiritual: u8,
    pub best_domain: String,
    pub caution_domain: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TurningPoint {
    pub date: String,
    pub category: String,
    pub title: String,
    pub impact: String,
    pub before_score: u8,
    pub after_score: u8,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DoubleTransitWindow {
    pub year: i32,
    pub houses_activated: Vec<usize>,
    pub theme: String,
    pub jupiter_rashi: String,
    pub saturn_rashi: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalendarDayScore {
    pub date: String,
    pub day: u32,
    pub weekday: String,
    pub score: u8,
    pub tier: String,
    pub moon_house: usize,
    pub tara_name: String,
    pub chandrashtama: bool,
    pub tithi: String,
    pub best_for: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyPrediction {
    pub month: u32,
    pub month_name: String,
    pub active_dasha: String,
    pub sun_house: usize,
    pub jupiter_house: usize,
    pub saturn_house: usize,
    pub score: u8,
    pub rating: String,
    pub outlook: String,
    pub domains: DomainScores,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScoreBreakdown {
    pub base: i32,
    pub dasha: i32,
    pub transits: i32,
    pub ashtakavarga: i32,
    pub varshaphala: i32,
    pub yogas_confluence: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YearlyLifeEntry {
    pub age: i32,
    pub year: i32,
    pub mahadasha: String,
    pub antardasha: String,
    pub jupiter_rashi: String,
    pub jupiter_house: usize,
    pub saturn_rashi: String,
    pub saturn_house: usize,
    pub muntha_rashi: String,
    pub sade_sati: bool,
    pub milestones: Vec<String>,
    pub score: u8,
    pub phase_label: String,
    pub summary: String,
    pub domains: DomainScores,
    #[serde(default)]
    pub score_min: u8,
    #[serde(default)]
    pub score_max: u8,
    #[serde(default)]
    pub breakdown: ScoreBreakdown,
    #[serde(default)]
    pub antardashas: Vec<String>,
    #[serde(default)]
    pub rahu_rashi: String,
    #[serde(default)]
    pub rahu_house: usize,
    #[serde(default)]
    pub varsha_lagna: String,
    #[serde(default)]
    pub muntha_house: usize,
    #[serde(default)]
    pub muntha_lord: String,
    #[serde(default)]
    pub dhaiya: bool,
    #[serde(default)]
    pub double_transit_houses: Vec<usize>,
    #[serde(default)]
    pub vedha_notes: Vec<String>,
    #[serde(default)]
    pub yogini_dasha: String,
    #[serde(default)]
    pub chara_dasha: String,
    #[serde(default)]
    pub confluence_score: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PredictionResponse {
    pub person_name: String,
    pub focus_date: String,
    pub active_dasha: String,
    pub panchanga: PanchangaInfo,
    pub current_domains: DomainScores,
    pub hourly: Vec<HourlyPrediction>,
    pub daily_week: Vec<DailyPrediction>,
    pub monthly: Vec<MonthlyPrediction>,
    pub hundred_year: Vec<YearlyLifeEntry>,
    pub month_calendar: Vec<CalendarDayScore>,
    pub turning_points: Vec<TurningPoint>,
    pub double_transits: Vec<DoubleTransitWindow>,
}
