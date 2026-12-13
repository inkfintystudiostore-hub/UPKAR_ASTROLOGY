pub mod character;
pub mod constants;
pub mod dashas;
pub mod ephemeris;
pub mod jaimini;
pub mod jhd;
pub mod kp;
pub mod matching;
pub mod models;
pub mod predictions;
pub mod storage;
pub mod strengths;
pub mod transits;
pub mod upagrahas;
pub mod vargas;
pub mod yogas;

use models::{
    BirthData, ChartCalculationResponse, DashaSublevelRequest, DashaSublevelResponse,
    MatchRequest, MatchResult, PredictionRequest, PredictionResponse, TransitAndMuhurtaResponse,
    TransitRequest, VarshaphalaRequest, VarshaphalaResponse,
};

pub fn calculate_chart(birth: &BirthData) -> Result<ChartCalculationResponse, String> {
    let eph = ephemeris::make_ephemeris(&birth.ayanamsha)?;
    let jd_ut = ephemeris::birth_to_jd_ut(birth);

    let (lagna, planets, ayanamsa) =
        ephemeris::compute_positions(&eph, jd_ut, birth.latitude, birth.longitude, &birth.node_type)?;
    let (sunrise_jd, sunset_jd) = ephemeris::compute_sunrise_sunset(
        &eph,
        jd_ut,
        birth.tz_offset,
        birth.latitude,
        birth.longitude,
        birth.altitude,
    );

    let special_lagnas = ephemeris::compute_special_lagnas(&lagna, &planets, jd_ut, sunrise_jd);
    let panchanga = ephemeris::compute_panchanga(
        jd_ut,
        birth.tz_offset,
        sunrise_jd,
        sunset_jd,
        planets[0].longitude,
        planets[1].longitude,
        ayanamsa,
        birth.year,
    );
    let vargas = vargas::build_all_vargas(&lagna, &planets);
    let dashas = dashas::compute_all_dashas(birth, &lagna, &planets);
    let shadbala = strengths::compute_shadbala(&lagna, &planets, jd_ut, sunrise_jd, sunset_jd);
    let ashtakavarga = strengths::compute_ashtakavarga(&lagna, &planets);
    let yogas = yogas::detect_yogas(&lagna, &planets);
    let kp = kp::compute_kp(&eph, jd_ut, birth.latitude, birth.longitude, &planets, &panchanga.vara_lord)?;
    let jaimini = jaimini::compute_jaimini(&lagna, &planets);
    let upagrahas = upagrahas::compute_upagrahas(
        &eph,
        jd_ut,
        birth.tz_offset,
        birth.latitude,
        birth.longitude,
        sunrise_jd,
        sunset_jd,
        &lagna,
        &planets,
    );

    let active_dasha_chain = dashas::compute_active_5_level_chain(
        &dashas[0].mahadashas,
        birth.tz_offset,
        &lagna,
        &planets,
        &shadbala,
    );
    let character = character::compute_character_profile(
        birth,
        &lagna,
        &planets,
        &panchanga,
        &shadbala,
        &jaimini,
    );

    Ok(ChartCalculationResponse {
        birth_data: birth.clone(),
        lagna,
        planets,
        special_lagnas,
        panchanga,
        vargas,
        dashas,
        shadbala,
        ashtakavarga,
        yogas,
        kp,
        jaimini,
        upagrahas,
        active_dasha_chain,
        character,
    })
}

pub fn calculate_dasha_sublevels(req: &DashaSublevelRequest) -> Result<DashaSublevelResponse, String> {
    dashas::compute_dasha_sublevels(req)
}

pub fn calculate_transits(req: &TransitRequest) -> Result<TransitAndMuhurtaResponse, String> {
    transits::compute_transit_and_muhurta(req)
}

pub fn calculate_varshaphala(req: &VarshaphalaRequest) -> Result<VarshaphalaResponse, String> {
    transits::compute_varshaphala(req)
}

pub fn calculate_match(req: &MatchRequest) -> Result<MatchResult, String> {
    matching::compute_match(&req.person_a, &req.person_b)
}

pub fn calculate_predictions(req: &PredictionRequest) -> Result<PredictionResponse, String> {
    predictions::compute_predictions(req)
}

pub fn import_jhd(content: &str, name: &str) -> Result<BirthData, String> {
    jhd::parse_jhd(content, name)
}

pub fn export_jhd(birth: &BirthData) -> String {
    jhd::export_jhd(birth)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_birth() -> BirthData {
        BirthData {
            name: "India Independence".to_string(),
            year: 1947,
            month: 8,
            day: 15,
            hour: 0,
            minute: 0,
            second: 0,
            tz_offset: 5.5,
            latitude: 28.6139,
            longitude: 77.2090,
            altitude: 216.0,
            place: "New Delhi, India".to_string(),
            ayanamsha: "Lahiri".to_string(),
            node_type: "Mean".to_string(),
        }
    }

    #[test]
    fn test_india_independence_chart() {
        let res = calculate_chart(&sample_birth()).expect("chart calc failed");
        assert_eq!(res.lagna.rashi, 1);
        assert_eq!(res.planets[0].rashi, 3);
        assert_eq!(res.planets[1].rashi, 3);
        assert_eq!(res.planets[1].nakshatra_name, "Pushya");
        assert_eq!(res.ashtakavarga.sav_total, 337);
        assert_eq!(res.vargas.len(), 20);
        assert_eq!(res.dashas.len(), 5);
        assert_eq!(res.shadbala.len(), 7);
        assert_eq!(res.kp.cusps.len(), 12);
        assert_eq!(res.jaimini.arudhas.len(), 12);
        assert_eq!(res.upagrahas.len(), 10);
    }

    #[test]
    fn test_jhd_roundtrip() {
        let b = sample_birth();
        let txt = export_jhd(&b);
        let parsed = import_jhd(&txt, "India Independence").expect("jhd parse failed");
        assert_eq!(parsed.year, 1947);
        assert_eq!(parsed.month, 8);
        assert_eq!(parsed.day, 15);
        assert!((parsed.tz_offset - 5.5).abs() < 0.02);
    }

    #[test]
    fn test_varshaphala_solar_return() {
        let req = VarshaphalaRequest {
            birth_data: sample_birth(),
            target_year: 2026,
        };
        let natal = calculate_chart(&req.birth_data).unwrap();
        let vp = calculate_varshaphala(&req).expect("varshaphala failed");
        let diff = (vp.planets[0].longitude - natal.planets[0].longitude).abs();
        let ang = if diff > 180.0 { 360.0 - diff } else { diff };
        assert!(ang < 0.001);
        assert_eq!(vp.age, 79);
    }

    #[test]
    fn test_ashtakoota_match() {
        let a = sample_birth();
        let mut b = sample_birth();
        b.name = "Partner B".to_string();
        b.year = 1950;
        b.month = 1;
        b.day = 26;
        let m = calculate_match(&MatchRequest { person_a: a, person_b: b }).expect("match failed");
        assert_eq!(m.kootas.len(), 8);
        assert!(m.total_score >= 0.0 && m.total_score <= 36.0);
    }

    #[test]
    fn test_predictions_100_year_chart() {
        let req = PredictionRequest {
            birth_data: sample_birth(),
            target_year: 2026,
            target_month: 12,
            target_day: 13,
        };
        let p = calculate_predictions(&req).expect("predictions failed");
        assert_eq!(p.hourly.len(), 24);
        assert_eq!(p.daily_week.len(), 7);
        assert_eq!(p.monthly.len(), 12);
        assert_eq!(p.hundred_year.len(), 101); // Age 0..100
        assert_eq!(p.hundred_year[0].age, 0);
        assert_eq!(p.hundred_year[100].age, 100);
    }

    #[test]
    fn test_5_level_dasha_precision_and_character() {
        let b = sample_birth();
        let res = calculate_chart(&b).expect("chart calc failed");
        // Verify 5-level active chain populated
        assert!(!res.active_dasha_chain.sookshma.is_empty());
        assert!(!res.active_dasha_chain.prana.is_empty());

        // Verify Level 4 (Sookshma) and Level 5 (Prana) sum exactly to PD duration
        let pd = &res.dashas[0].mahadashas[1].sub_periods[0].sub_periods[0];
        let sub = calculate_dasha_sublevels(&DashaSublevelRequest {
            system_name: "Vimshottari Dasha".to_string(),
            pd_lord: pd.lord.clone(),
            pd_start_jd: pd.start_jd,
            pd_end_jd: pd.end_jd,
            tz_offset: b.tz_offset,
            birth_data: Some(b.clone()),
            md_lord: Some(res.dashas[0].mahadashas[1].lord.clone()),
            ad_lord: Some(res.dashas[0].mahadashas[1].sub_periods[0].lord.clone()),
        })
        .expect("sublevel failed");

        assert_eq!(sub.sookshmas.len(), 9);
        let s_sum: f64 = sub.sookshmas.iter().map(|s| s.end_jd - s.start_jd).sum();
        assert!((s_sum - (pd.end_jd - pd.start_jd)).abs() < 1e-6);

        let first_s = &sub.sookshmas[0];
        assert_eq!(first_s.sub_periods.len(), 9);
        let p_sum: f64 = first_s.sub_periods.iter().map(|p| p.end_jd - p.start_jd).sum();
        assert!((p_sum - (first_s.end_jd - first_s.start_jd)).abs() < 1e-6);

        // Verify every single one of the 5 Dasha systems spans >= 100 years from birth
        for ds in &res.dashas {
            let span_days = ds.mahadashas.last().unwrap().end_jd - ds.mahadashas.first().unwrap().start_jd;
            assert!(
                span_days >= 100.0 * 365.2425 - 1.0,
                "{} only spanned {:.1} years",
                ds.system_name,
                span_days / 365.2425
            );
        }

        // Verify Character Profile element & modality totals == 100%
        let elem_sum: u8 = res.character.elements.iter().map(|e| e.percent).sum();
        let mod_sum: u8 = res.character.modalities.iter().map(|m| m.percent).sum();
        assert_eq!(elem_sum, 100);
        assert_eq!(mod_sum, 100);
        assert_eq!(res.character.sections.len(), 6);
    }
}
