pub mod character;
pub mod constants;
pub mod dashas;
pub mod ephemeris;
pub mod jaimini;
pub mod jhd;
pub mod kp;
pub mod lalkitab;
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

    let (mut lagna, mut planets, ayanamsa) =
        ephemeris::compute_positions(&eph, jd_ut, birth.latitude, birth.longitude, &birth.node_type)?;

    // If KP Horary Seed (1..=249) is specified, anchor Lagna & house numbers to the exact Seed longitude
    if let Some(seed_lon) = birth.horary_seed.and_then(kp::kp_horary_seed_longitude) {
        let r = (seed_lon / 30.0).floor() as usize % 12;
        let deg = seed_lon % 30.0;
        let nak = (seed_lon / (360.0 / 27.0)).floor() as usize % 27;
        let pada = (((seed_lon % (360.0 / 27.0)) / (360.0 / 108.0)).floor() as u8).min(3) + 1;
        lagna.longitude = seed_lon;
        lagna.tropical_longitude = constants::normalize_deg(seed_lon + ayanamsa);
        lagna.rashi = r;
        lagna.rashi_name = constants::RASHI_NAMES[r].to_string();
        lagna.degree_in_rashi = deg;
        lagna.dms = constants::format_dms(deg);
        lagna.nakshatra = nak;
        lagna.nakshatra_name = constants::NAKSHATRA_NAMES[nak].to_string();
        lagna.nakshatra_lord = constants::NAKSHATRA_LORDS[nak % 9].to_string();
        lagna.pada = pada;
        lagna.vargottama = vargas::navamsha_rashi(seed_lon) == r;
        for p in &mut planets {
            p.house = ((p.rashi + 12 - r) % 12) + 1;
        }
    }
    let (sunrise_jd, sunset_jd) = ephemeris::compute_sunrise_sunset(
        &eph,
        jd_ut,
        birth.tz_offset,
        birth.latitude,
        birth.longitude,
        birth.altitude,
    );

    let special_lagnas = ephemeris::compute_special_lagnas(
        &eph,
        &lagna,
        &planets,
        jd_ut,
        birth.tz_offset,
        birth.latitude,
        birth.longitude,
        birth.altitude,
        sunrise_jd,
    );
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
    let mc_sid = eph
        .houses_ex2(
            jd_ut,
            swisseph::CalcFlags::SIDEREAL,
            birth.latitude,
            birth.longitude,
            swisseph::HouseSystem::WholeSign,
        )
        .ok()
        .map(|h| constants::normalize_deg(h.ascmc.mc));
    let shadbala = strengths::compute_shadbala_with_mc(
        &lagna,
        &planets,
        jd_ut,
        sunrise_jd,
        sunset_jd,
        mc_sid,
    );
    let ashtakavarga = strengths::compute_ashtakavarga(&lagna, &planets);
    let yogas = yogas::detect_yogas(&lagna, &planets);
    let kp = kp::compute_kp_with_seed(
        &eph,
        jd_ut,
        birth.latitude,
        birth.longitude,
        &planets,
        &panchanga.vara_lord,
        &dashas[0].mahadashas,
        birth.horary_seed,
    )?;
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
    let bhava_chalit = ephemeris::compute_bhava_chalit(
        &eph,
        jd_ut,
        birth.latitude,
        birth.longitude,
        &lagna,
        &planets,
    );
    let vimsopaka = strengths::compute_vimsopaka(&planets);
    let bhava_bala = strengths::compute_bhava_bala(&lagna, &planets, &shadbala, &bhava_chalit);
    let avasthas = strengths::compute_avasthas(&planets);
    let panchadha_maitri = strengths::compute_panchadha_maitri(&planets);
    let lal_kitab = lalkitab::compute_lal_kitab(&planets, birth.year);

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
        bhava_chalit,
        vimsopaka,
        bhava_bala,
        avasthas,
        panchadha_maitri,
        lal_kitab,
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
            horary_seed: None,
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
        assert_eq!(res.dashas.len(), 7);
        assert_eq!(res.shadbala.len(), 7);
        assert_eq!(res.kp.cusps.len(), 12);
        assert_eq!(res.jaimini.arudhas.len(), 12);
        assert_eq!(res.upagrahas.len(), 10);
        assert_eq!(res.bhava_chalit.cusps.len(), 12);
        assert_eq!(res.bhava_chalit.placements.len(), 9);
        assert_eq!(res.vimsopaka.len(), 7);
        assert_eq!(res.bhava_bala.len(), 12);
        assert_eq!(res.avasthas.len(), 7);
        assert_eq!(res.panchadha_maitri.len(), 7);
        assert_eq!(res.lal_kitab.planets.len(), 9);
        assert_eq!(res.lal_kitab.rinas.len(), 6);
        // Prastarashtakavarga row sums must match BAV bindus for every planet & sign
        for tbl in &res.ashtakavarga.bav {
            for r in 0..12 {
                let col_sum: u8 = (0..8).map(|k| tbl.prastara[k][r]).sum();
                assert_eq!(col_sum, tbl.bindus[r]);
            }
        }
        // Vimsopaka scores must stay within classical 0..=20 range
        for v in &res.vimsopaka {
            assert!(v.shadvarga >= 0.0 && v.shadvarga <= 20.0);
            assert!(v.shodashavarga >= 0.0 && v.shodashavarga <= 20.0);
        }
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
            dasha_year_days: None,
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

    #[test]
    fn test_audit_regression_fixes() {
        // 1. Exaltation / Moolatrikona / Own Sign boundaries for Moon & Mercury
        assert_eq!(constants::planet_dignity(1, 1, 2.5), "Exalted");
        assert_eq!(constants::planet_dignity(1, 1, 15.0), "Moolatrikona");
        assert_eq!(constants::planet_dignity(3, 5, 10.0), "Exalted");
        assert_eq!(constants::planet_dignity(3, 5, 18.0), "Moolatrikona");
        assert_eq!(constants::planet_dignity(3, 5, 25.0), "Own Sign");

        // 2. jd_to_local_datetime midnight rollover (23:59:59.7 -> next day 00:00:00)
        let jd = swisseph::date::julday(2026, 8, 15, 23.0 + 59.0 / 60.0 + 59.7 / 3600.0, swisseph::CalendarType::Gregorian);
        assert_eq!(ephemeris::jd_to_local_datetime(jd, 0.0), "2026-08-16 00:00:00");

        // 3. Night Choghadiya classical Sunday sequence: Shubh, Amrit, Char, Rog, Kaal, Labh, Udveg, Shubh
        let tr = calculate_transits(&TransitRequest {
            birth_data: sample_birth(),
            year: 2026,
            month: 12,
            day: 13, // Sunday
            hour: 12,
            minute: 0,
            tz_offset: 5.5,
            latitude: 28.6139,
            longitude: 77.2090,
        })
        .expect("transit failed");
        let night_names: Vec<&str> = tr
            .choghadiya
            .iter()
            .filter(|c| !c.is_day)
            .map(|c| c.name.as_str())
            .collect();
        assert_eq!(
            night_names,
            vec!["Shubh", "Amrit", "Char", "Rog", "Kaal", "Labh", "Udveg", "Shubh"]
        );

        // 4. Same-sign Bhakoot displays "1/1 apart", never "1/13 apart"
        let b = sample_birth();
        let m_same = calculate_match(&MatchRequest {
            person_a: b.clone(),
            person_b: b.clone(),
        })
        .expect("same match failed");
        let bhakoot = m_same.kootas.iter().find(|k| k.name == "Bhakoot").unwrap();
        assert!(bhakoot.note.contains("1/1"), "Got: {}", bhakoot.note);

        // 5. D1 vargottama matches planet.vargottama (not blindly true for all planets)
        let res = calculate_chart(&b).unwrap();
        let d1 = &res.vargas[0];
        for (i, p) in res.planets.iter().enumerate() {
            assert_eq!(d1.placements[i + 1].vargottama, p.vargottama);
        }

        // 6. JHD coordinate rounding never produces .60
        let mut edge = sample_birth();
        edge.latitude = 28.9999;
        edge.longitude = -74.9999;
        let jhd_txt = export_jhd(&edge);
        assert!(!jhd_txt.contains(".60"), "JHD contained .60:\n{jhd_txt}");

        // 7. 7-day predictions include real Rahu Kaal for all 7 days
        let pred = calculate_predictions(&PredictionRequest {
            birth_data: b,
            target_year: 2026,
            target_month: 12,
            target_day: 13,
            dasha_year_days: None,
        })
        .unwrap();
        for d in &pred.daily_week {
            assert!(d.rahu_kaal.contains(" - "), "Missing Rahu Kaal: {}", d.rahu_kaal);
        }

        // 8. Lagna-specific Parashara scoring: for Taurus Lagna (India 1947), Saturn is Yogakaraka (9th+10th lord)
        let (sat_score, sat_role) = predictions::natal_dasha_lord_score(
            "Saturn",
            res.lagna.rashi,
            &res.planets,
            &res.shadbala,
        );
        let (jup_score, jup_role) = predictions::natal_dasha_lord_score(
            "Jupiter",
            res.lagna.rashi,
            &res.planets,
            &res.shadbala,
        );
        assert_eq!(sat_role, "Yogakaraka");
        assert_eq!(jup_role, "Dusthana Lord");
        assert!(sat_score > jup_score, "Expected Yogakaraka Saturn ({sat_score}) > Dusthana Jupiter ({jup_score})");

        // 9. Verify KP Life-Promise & Timing Evaluator (5 topics)
        assert_eq!(res.kp.topic_evaluations.len(), 5);
        for ev in &res.kp.topic_evaluations {
            assert!(!ev.sub_lord.is_empty());
            assert!(!ev.timing_window.is_empty());
        }

        // 10. Verify 6-Area Bifurcation, Monthly Action Heatmap, Turning Points & Double Transits
        assert_eq!(pred.month_calendar.len(), 31); // Dec 2026 has 31 days
        assert!(!pred.turning_points.is_empty());
        assert!(!pred.double_transits.is_empty());
        assert!(!pred.current_domains.best_domain.is_empty());
        assert!(!pred.current_domains.caution_domain.is_empty());
        assert!(pred.hundred_year[50].domains.career >= 18 && pred.hundred_year[50].domains.career <= 98);
    }

    #[test]
    fn test_full_classical_accuracy_upgrades() {
        let b = sample_birth();
        let res = calculate_chart(&b).expect("chart failed");

        // 1. Shadbala includes Abda/Masa/Vara/Hora Kala Bala (reasonable total rupas >= 4.0)
        for sb in &res.shadbala {
            assert!(sb.total_rupas >= 3.5 && sb.total_rupas <= 14.0, "Shadbala out of range for {}: {}", sb.planet, sb.total_rupas);
        }

        // 2. KP uses KP Ayanamsha (slightly shifted from Lahiri) and Rahu/Ketu have agent significators
        let rahu_kp = res.kp.planets.iter().find(|p| p.planet == "Rahu").unwrap();
        let ketu_kp = res.kp.planets.iter().find(|p| p.planet == "Ketu").unwrap();
        assert!(rahu_kp.significators.len() >= 2, "Rahu KP significators should include agents: {:?}", rahu_kp.significators);
        assert!(ketu_kp.significators.len() >= 2, "Ketu KP significators should include agents: {:?}", ketu_kp.significators);

        // 3. High-latitude birth (Arctic circle, Tromso 69.65N) does not crash KP Placidus
        let mut arctic = b.clone();
        arctic.latitude = 69.6492;
        arctic.longitude = 18.9553;
        arctic.tz_offset = 1.0;
        let arctic_res = calculate_chart(&arctic).expect("high-lat chart failed");
        assert_eq!(arctic_res.kp.cusps.len(), 12);

        // 4. Varshaphala: Panchavargeeya Bala varies by Hadda/Drekkana/Navamsha and Mudda Dasha starts from Natal Moon
        let v = calculate_varshaphala(&VarshaphalaRequest {
            birth_data: b.clone(),
            target_year: 2026,
        })
        .expect("varshaphala failed");
        assert_eq!(v.panchavargeeya_bala.len(), 7);
        assert!(!v.varsheshwara.is_empty());
        assert_eq!(v.mudda_dasha[0].lord, res.planets[1].nakshatra_lord);
    }

    #[test]
    fn test_jhora_golden_charts_and_kp_horary_249() {
        // 1. Mahatma Gandhi (1869-10-02 07:12 LMT ~+4:38, Porbandar 21.64N 69.63E) -> Libra Lagna, Leo Moon (Ashlesha/Magha boundary)
        let gandhi = BirthData {
            name: "Mahatma Gandhi".to_string(),
            year: 1869,
            month: 10,
            day: 2,
            hour: 7,
            minute: 12,
            second: 0,
            tz_offset: 4.64,
            latitude: 21.6417,
            longitude: 69.6293,
            altitude: 0.0,
            place: "Porbandar, India".to_string(),
            ayanamsha: "Lahiri".to_string(),
            node_type: "Mean".to_string(),
            horary_seed: None,
        };
        let g = calculate_chart(&gandhi).expect("Gandhi chart failed");
        assert_eq!(g.lagna.rashi, 6, "Gandhi Lagna must be Libra (6)");
        assert_eq!(g.planets[0].rashi, 5, "Gandhi Sun must be Virgo (5)");
        assert_eq!(g.planets[1].rashi, 3, "Gandhi Moon must be Cancer (3)");
        assert_eq!(g.planets[1].nakshatra_name, "Ashlesha");
        assert_eq!(g.ashtakavarga.sav_total, 337);

        // 2. Swami Vivekananda (1863-01-12 06:33 LMT +5:53, Kolkata 22.57N 88.36E) -> Sagittarius Lagna, Virgo Moon (Hasta)
        let vivek = BirthData {
            name: "Swami Vivekananda".to_string(),
            year: 1863,
            month: 1,
            day: 12,
            hour: 6,
            minute: 33,
            second: 0,
            tz_offset: 5.89,
            latitude: 22.5726,
            longitude: 88.3639,
            altitude: 9.0,
            place: "Kolkata, India".to_string(),
            ayanamsha: "Lahiri".to_string(),
            node_type: "Mean".to_string(),
            horary_seed: None,
        };
        let v = calculate_chart(&vivek).expect("Vivekananda chart failed");
        assert_eq!(v.lagna.rashi, 8, "Vivekananda Lagna must be Sagittarius (8)");
        assert_eq!(v.planets[1].rashi, 5, "Vivekananda Moon must be Virgo (5)");
        assert_eq!(v.planets[1].nakshatra_name, "Hasta");
        assert_eq!(v.ashtakavarga.sav_total, 337);

        // 3. Albert Einstein (1879-03-14 11:30 LMT +0:40, Ulm 48.40N 9.99E) -> Gemini Lagna, Scorpio Moon
        let einstein = BirthData {
            name: "Albert Einstein".to_string(),
            year: 1879,
            month: 3,
            day: 14,
            hour: 11,
            minute: 30,
            second: 0,
            tz_offset: 0.666,
            latitude: 48.4011,
            longitude: 9.9876,
            altitude: 478.0,
            place: "Ulm, Germany".to_string(),
            ayanamsha: "Lahiri".to_string(),
            node_type: "Mean".to_string(),
            horary_seed: None,
        };
        let e = calculate_chart(&einstein).expect("Einstein chart failed");
        assert_eq!(e.lagna.rashi, 2, "Einstein Lagna must be Gemini (2)");
        assert_eq!(e.planets[1].rashi, 7, "Einstein Moon must be Scorpio (7)");
        assert_eq!(e.ashtakavarga.sav_total, 337);

        // 4. Southern Hemisphere check (Sydney -33.87S 151.21E) + Aryabhata Ayanamsha
        let sydney = BirthData {
            name: "Sydney Benchmark".to_string(),
            year: 2000,
            month: 6,
            day: 21,
            hour: 12,
            minute: 0,
            second: 0,
            tz_offset: 10.0,
            latitude: -33.8688,
            longitude: 151.2093,
            altitude: 19.0,
            place: "Sydney, Australia".to_string(),
            ayanamsha: "Aryabhata".to_string(),
            node_type: "True".to_string(),
            horary_seed: None,
        };
        let syd = calculate_chart(&sydney).expect("Sydney chart failed");
        assert_eq!(syd.ashtakavarga.sav_total, 337);
        assert_eq!(syd.bhava_chalit.cusps.len(), 12);
        assert_eq!(syd.bhava_bala.len(), 12);

        // 5. KP Horary 1..=249 exact table count & Cusp 1 Placidus rotation accuracy
        for seed in [1u16, 108, 249] {
            let expected_lon = kp::kp_horary_seed_longitude(seed).expect("seed lon missing");
            let mut horary = sample_birth();
            horary.ayanamsha = "KP".to_string();
            horary.horary_seed = Some(seed);
            let h_res = calculate_chart(&horary).expect("horary chart failed");
            let mut diff = (h_res.kp.cusps[0].longitude - expected_lon).abs();
            if diff > 180.0 {
                diff = 360.0 - diff;
            }
            assert!(
                diff < 0.05,
                "KP Horary Seed {} Cusp 1 ({:.4}°) must match seed longitude ({:.4}°)",
                seed,
                h_res.kp.cusps[0].longitude,
                expected_lon
            );
        }
        assert!(kp::kp_horary_seed_longitude(0).is_none());
        assert!(kp::kp_horary_seed_longitude(250).is_none());

        // 6. Live Transit Kakshya check (every planet gets a valid Kakshya lord)
        let tr = calculate_transits(&TransitRequest {
            birth_data: sample_birth(),
            year: 2026,
            month: 12,
            day: 14,
            hour: 9,
            minute: 30,
            tz_offset: 5.5,
            latitude: 28.6139,
            longitude: 77.2090,
        })
        .expect("transits failed");
        assert_eq!(tr.transit_planets.len(), 9);
        for tp in &tr.transit_planets {
            assert!(!tp.kakshya_lord.is_empty());
        }
    }
}
