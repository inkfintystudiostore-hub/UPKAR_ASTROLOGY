use swisseph::{CalcFlags, Ephemeris, HouseSystem};

use crate::constants::*;
use crate::models::{DashaPeriod, KpCuspEntry, KpPlanetEntry, KpResult, KpTopicEvaluation, PlanetPosition};

const VIM_ORDER: [(&str, f64); 9] = [
    ("Ketu", 7.0),
    ("Venus", 20.0),
    ("Sun", 6.0),
    ("Moon", 10.0),
    ("Mars", 7.0),
    ("Rahu", 18.0),
    ("Jupiter", 16.0),
    ("Saturn", 19.0),
    ("Mercury", 17.0),
];

/// Compute (Sign Lord, Star Lord, Sub Lord, Sub-Sub Lord) for any sidereal longitude 0..360
pub fn kp_lords(lon: f64) -> (String, String, String, String) {
    let lon = normalize_deg(lon);
    let rashi = (lon / 30.0).floor() as usize % 12;
    let sign_lord = PLANET_NAMES[RASHI_LORD_IDX[rashi]].to_string();

    let nak_span = 360.0 / 27.0; // 13.333333°
    let nak_idx = (lon / nak_span).floor() as usize % 27;
    let star_idx = nak_idx % 9;
    let star_lord = VIM_ORDER[star_idx].0.to_string();

    // Sub-lord divides nak_span proportionally by Vimshottari years / 120 starting from star_idx
    let offset_in_nak = lon % nak_span;
    let mut acc = 0.0;
    let mut sub_idx = star_idx;
    let mut sub_start = 0.0;
    let mut sub_span = nak_span;

    for step in 0..9 {
        let idx = (star_idx + step) % 9;
        let span = nak_span * (VIM_ORDER[idx].1 / 120.0);
        if offset_in_nak < acc + span || step == 8 {
            sub_idx = idx;
            sub_start = acc;
            sub_span = span;
            break;
        }
        acc += span;
    }
    let sub_lord = VIM_ORDER[sub_idx].0.to_string();

    // Sub-sub-lord divides sub_span proportionally starting from sub_idx
    let offset_in_sub = (offset_in_nak - sub_start).max(0.0);
    let mut acc2 = 0.0;
    let mut sub_sub_idx = sub_idx;
    for step in 0..9 {
        let idx = (sub_idx + step) % 9;
        let span = sub_span * (VIM_ORDER[idx].1 / 120.0);
        if offset_in_sub < acc2 + span || step == 8 {
            sub_sub_idx = idx;
            break;
        }
        acc2 += span;
    }
    let sub_sub_lord = VIM_ORDER[sub_sub_idx].0.to_string();

    (sign_lord, star_lord, sub_lord, sub_sub_lord)
}

fn find_placidus_house(lon: f64, cusps: &[f64; 12]) -> usize {
    let lon = normalize_deg(lon);
    for h in 0..12 {
        let start = cusps[h];
        let end = cusps[(h + 1) % 12];
        if start <= end {
            if lon >= start && lon < end {
                return h + 1;
            }
        } else if lon >= start || lon < end {
            return h + 1;
        }
    }
    1
}

/// Exact 249-division KP Horary table: returns starting sidereal longitude (0..360) for seed 1..=249
pub fn kp_horary_seed_longitude(seed: u16) -> Option<f64> {
    if !(1..=249).contains(&seed) {
        return None;
    }
    let nak_span = 360.0 / 27.0;
    let eps = 1e-6;
    let mut idx: u16 = 0;

    for nak in 0..27usize {
        let nak_start = (nak as f64) * nak_span;
        let star_idx = nak % 9;
        let mut cur = nak_start;
        for step in 0..9usize {
            let sub_idx = (star_idx + step) % 9;
            let span = nak_span * (VIM_ORDER[sub_idx].1 / 120.0);
            let seg_start = cur;
            let seg_end = cur + span;
            cur = seg_end;

            let start_sign = ((seg_start + eps) / 30.0).floor() as usize % 12;
            let end_sign = ((seg_end - eps) / 30.0).floor() as usize % 12;

            if start_sign != end_sign {
                let boundary = (((start_sign + 1) % 12) as f64) * 30.0;
                idx += 1;
                if idx == seed {
                    return Some(normalize_deg(seg_start + 0.0005));
                }
                idx += 1;
                if idx == seed {
                    return Some(normalize_deg(boundary + 0.0005));
                }
            } else {
                idx += 1;
                if idx == seed {
                    return Some(normalize_deg(seg_start + 0.0005));
                }
            }
        }
    }
    None
}

/// Find the exact Julian Day within one sidereal day where `houses_ex2` produces `ascendant == target_asc_sid`.
/// This yields textbook latitude-accurate Placidus Cusps 1..12 for KP Horary seeds 1..249.
fn solve_jd_for_ascendant(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    house_sys: HouseSystem,
    target_asc_sid: f64,
) -> Option<f64> {
    let asc_at = |jd: f64| -> Option<f64> {
        eph.houses_ex2(jd, CalcFlags::SIDEREAL, lat, lon, house_sys)
            .ok()
            .map(|h| normalize_deg(h.ascmc.ascendant))
    };
    let signed_diff = |a: f64, target: f64| -> f64 {
        let mut d = normalize_deg(a - target);
        if d > 180.0 {
            d -= 360.0;
        }
        d
    };

    const SIDEREAL_DAY: f64 = 0.99726957;
    const STEPS: usize = 36;
    let step_dt = SIDEREAL_DAY / (STEPS as f64);

    let mut prev_t = jd_ut;
    let mut prev_d = signed_diff(asc_at(prev_t)?, target_asc_sid);
    for k in 1..=STEPS {
        let cur_t = jd_ut + (k as f64) * step_dt;
        let cur_d = signed_diff(asc_at(cur_t)?, target_asc_sid);
        // Crossing from negative to positive (ascendant moves forward through target)
        if prev_d <= 0.0 && cur_d >= 0.0 && (cur_d - prev_d) < 90.0 {
            let mut lo = prev_t;
            let mut hi = cur_t;
            for _ in 0..32 {
                let mid = 0.5 * (lo + hi);
                let md = signed_diff(asc_at(mid)?, target_asc_sid);
                if md < 0.0 {
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            return Some(0.5 * (lo + hi));
        }
        prev_t = cur_t;
        prev_d = cur_d;
    }
    None
}

pub fn compute_kp(
    _eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    planets: &[PlanetPosition],
    vara_lord: &str,
    vim_mahas: &[DashaPeriod],
) -> Result<KpResult, String> {
    compute_kp_with_seed(_eph, jd_ut, lat, lon, planets, vara_lord, vim_mahas, None)
}

pub fn compute_kp_with_seed(
    _eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    planets: &[PlanetPosition],
    vara_lord: &str,
    vim_mahas: &[DashaPeriod],
    horary_seed: Option<u16>,
) -> Result<KpResult, String> {
    // Authentic KP always uses Krishnamurti Ayanamsha regardless of chart's Lahiri/other display mode
    let kp_eph = crate::ephemeris::make_ephemeris_for_jd("KP", jd_ut)?;
    let kp_ayanamsa = kp_eph
        .get_ayanamsa_ut(jd_ut, CalcFlags::empty())
        .map_err(|e| format!("KP ayanamsha error: {e:?}"))?;

    // Placidus fails above Arctic/Antarctic circles (~66.5°); fallback to Porphyry cleanly
    let house_sys = if lat.abs() >= 66.0 {
        HouseSystem::Porphyry
    } else {
        HouseSystem::Placidus
    };

    // If KP Horary Seed (1..=249) is provided, rotate Placidus cusps so Cusp 1 = exact Seed longitude
    let cusp_jd = horary_seed
        .and_then(kp_horary_seed_longitude)
        .and_then(|seed_lon| solve_jd_for_ascendant(&kp_eph, jd_ut, lat, lon, house_sys, seed_lon))
        .unwrap_or(jd_ut);

    let houses = kp_eph
        .houses_ex2(cusp_jd, CalcFlags::SIDEREAL, lat, lon, house_sys)
        .or_else(|_| kp_eph.houses_ex2(cusp_jd, CalcFlags::SIDEREAL, lat, lon, HouseSystem::Porphyry))
        .map_err(|e| format!("KP Placidus houses error: {e:?}"))?;

    let mut cusp_lons = [0.0f64; 12];
    for h in 0..12 {
        cusp_lons[h] = normalize_deg(houses.cusps[h + 1]);
    }

    let mut cusps = Vec::with_capacity(12);
    for h in 0..12 {
        let cl = cusp_lons[h];
        let rashi = (cl / 30.0).floor() as usize % 12;
        let deg = cl % 30.0;
        let (sign_lord, star_lord, sub_lord, sub_sub_lord) = kp_lords(cl);
        cusps.push(KpCuspEntry {
            house: h + 1,
            longitude: cl,
            rashi_name: RASHI_NAMES[rashi].to_string(),
            dms: format_dms(deg),
            sign_lord,
            star_lord,
            sub_lord,
            sub_sub_lord,
        });
    }

    // Ownership of Placidus cusps by planet name
    let mut owns: std::collections::HashMap<String, Vec<usize>> = std::collections::HashMap::new();
    for c in &cusps {
        owns.entry(c.sign_lord.clone()).or_default().push(c.house);
    }

    // Re-project planets onto KP Ayanamsha longitudes
    let kp_lons: Vec<f64> = planets
        .iter()
        .map(|p| normalize_deg(p.tropical_longitude - kp_ayanamsa))
        .collect();
    let kp_rashis: Vec<usize> = kp_lons
        .iter()
        .map(|&l| (l / 30.0).floor() as usize % 12)
        .collect();

    // Planet occupants in Placidus houses
    let mut planet_house: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    for (idx, p) in planets.iter().enumerate() {
        let h = find_placidus_house(kp_lons[idx], &cusp_lons);
        planet_house.insert(p.name.clone(), h);
    }

    let push_unique = |vec: &mut Vec<usize>, h: usize| {
        if !vec.contains(&h) {
            vec.push(h);
        }
    };

    let mut kp_planets = Vec::with_capacity(planets.len());
    for (idx, p) in planets.iter().enumerate() {
        let p_lon = kp_lons[idx];
        let p_rashi = kp_rashis[idx];
        let p_deg = p_lon % 30.0;
        let (sign_lord, star_lord, sub_lord, sub_sub_lord) = kp_lords(p_lon);
        let bhava = *planet_house.get(&p.name).unwrap_or(&p.house);

        // KP Significators (Levels A..D):
        // A: Houses occupied by Star Lord
        // B: Houses occupied by planet itself
        // C: Houses owned by Star Lord
        // D: Houses owned by planet itself
        let mut sigs = Vec::new();
        if let Some(&sl_h) = planet_house.get(&star_lord) {
            push_unique(&mut sigs, sl_h);
        }
        push_unique(&mut sigs, bhava);
        if let Some(sl_owns) = owns.get(&star_lord) {
            for &oh in sl_owns {
                push_unique(&mut sigs, oh);
            }
        }
        if let Some(p_owns) = owns.get(&p.name) {
            for &oh in p_owns {
                push_unique(&mut sigs, oh);
            }
        }

        // Classical KP Node Rule: Rahu & Ketu act as agents of conjunct planets, aspecting planets, and sign lord
        if idx >= 7 {
            // 1. Conjunct planets in same sign
            for j in 0..7 {
                if kp_rashis[j] == p_rashi {
                    if let Some(&jh) = planet_house.get(PLANET_NAMES[j]) {
                        push_unique(&mut sigs, jh);
                    }
                    if let Some(j_owns) = owns.get(PLANET_NAMES[j]) {
                        for &oh in j_owns {
                            push_unique(&mut sigs, oh);
                        }
                    }
                }
            }
            // 2. Aspecting planets (Parashara Graha Drishti onto node's sign)
            for j in 0..7 {
                if kp_rashis[j] == p_rashi {
                    continue;
                }
                let h_diff = ((p_rashi + 12 - kp_rashis[j]) % 12) + 1;
                let aspects = match j {
                    2 => matches!(h_diff, 4 | 7 | 8),
                    4 => matches!(h_diff, 5 | 7 | 9),
                    6 => matches!(h_diff, 3 | 7 | 10),
                    _ => h_diff == 7,
                };
                if aspects {
                    if let Some(&jh) = planet_house.get(PLANET_NAMES[j]) {
                        push_unique(&mut sigs, jh);
                    }
                }
            }
            // 3. Sign dispositor (occupied + owned houses)
            if let Some(&dh) = planet_house.get(&sign_lord) {
                push_unique(&mut sigs, dh);
            }
            if let Some(d_owns) = owns.get(&sign_lord) {
                for &oh in d_owns {
                    push_unique(&mut sigs, oh);
                }
            }
        }

        kp_planets.push(KpPlanetEntry {
            planet: p.name.clone(),
            rashi_name: RASHI_NAMES[p_rashi].to_string(),
            dms: format_dms(p_deg),
            bhava,
            sign_lord,
            star_lord,
            sub_lord,
            sub_sub_lord,
            significators: sigs,
        });
    }

    // Ruling Planets (RP): Day Lord, Lagna Sign/Star/Sub, Moon Sign/Star/Sub (on KP Ayanamsha)
    let (asc_sign, asc_star, asc_sub, _) = kp_lords(cusp_lons[0]);
    let (mo_sign, mo_star, mo_sub, _) = kp_lords(kp_lons[1]);
    let ruling_planets = vec![
        format!("Day Lord: {vara_lord}"),
        format!("Lagna Sign: {asc_sign}"),
        format!("Lagna Star: {asc_star}"),
        format!("Lagna Sub: {asc_sub}"),
        format!("Moon Sign: {mo_sign}"),
        format!("Moon Star: {mo_star}"),
        format!("Moon Sub: {mo_sub}"),
    ];

    // KP Life-Promise & Timing Evaluator (5 Core Topics via Cusp Sub-Lord rules)
    let topic_specs: [(&str, usize, &[usize], &[usize]); 5] = [
        ("Career & Promotion", 10, &[2, 6, 10, 11], &[5, 8, 12]),
        ("Marriage & Partnership", 7, &[2, 7, 11], &[1, 6, 10]),
        ("Foreign Travel & Settlement", 12, &[3, 9, 12], &[2, 4, 11]),
        ("Property, Home & Vehicles", 4, &[4, 11, 12], &[3, 5, 8]),
        ("Health & Vitality", 1, &[1, 5, 11], &[6, 8, 12]),
    ];

    let sig_map: std::collections::HashMap<String, Vec<usize>> = kp_planets
        .iter()
        .map(|kp| (kp.planet.clone(), kp.significators.clone()))
        .collect();

    let mut topic_evaluations = Vec::with_capacity(5);
    for (topic, cusp_num, support, negate) in topic_specs {
        let sub_lord = cusps[cusp_num - 1].sub_lord.clone();
        let sigs = sig_map.get(&sub_lord).cloned().unwrap_or_default();

        let sup_hits = sigs.iter().filter(|h| support.contains(h)).count();
        let neg_hits = sigs.iter().filter(|h| negate.contains(h)).count();

        let promise = if sup_hits >= 2 && sup_hits > neg_hits {
            "Strong Promise"
        } else if sup_hits >= 1 && sup_hits >= neg_hits {
            "Moderate Promise"
        } else if sup_hits >= 1 {
            "Mixed / Delayed"
        } else {
            "Needs Effort / Delayed"
        };

        // Find current or next upcoming Vimshottari MD/AD period whose lord signifies supporting houses
        let mut timing_window = "Active across favorable Antardashas".to_string();
        let mut seen_current = false;
        'outer: for md in vim_mahas {
            if md.is_current {
                seen_current = true;
            }
            if !seen_current && !vim_mahas.iter().all(|m| !m.is_current) {
                continue;
            }
            let md_sigs = sig_map.get(&md.lord);
            let md_supports = md_sigs.is_some_and(|s| s.iter().any(|h| support.contains(h)));
            for ad in &md.sub_periods {
                if md.is_current && !ad.is_current {
                    // Skip past Antardashas inside current MD
                    if let Some(cur_ad) = md.sub_periods.iter().find(|a| a.is_current) {
                        if ad.end_jd < cur_ad.start_jd {
                            continue;
                        }
                    }
                }
                let ad_supports = sig_map
                    .get(&ad.lord)
                    .is_some_and(|s| s.iter().any(|h| support.contains(h)));
                if (md_supports && ad_supports) || (ad_supports && sup_hits >= 1) {
                    timing_window = format!(
                        "{}–{} ({} → {})",
                        md.lord, ad.lord, ad.start_date, ad.end_date
                    );
                    break 'outer;
                }
            }
        }

        let sig_str = sigs
            .iter()
            .map(|h| format!("H{h}"))
            .collect::<Vec<_>>()
            .join(", ");
        let summary = format!(
            "H{cusp_num} Cusp Sub-Lord is {sub_lord}, signifying [{sig_str}]. {promise} for {} — key window: {timing_window}.",
            topic.to_lowercase()
        );

        topic_evaluations.push(KpTopicEvaluation {
            topic: topic.to_string(),
            primary_cusp: cusp_num,
            sub_lord,
            supporting_houses: support.to_vec(),
            signified_houses: sigs,
            promise: promise.to_string(),
            timing_window,
            summary,
        });
    }

    Ok(KpResult {
        cusps,
        planets: kp_planets,
        ruling_planets,
        topic_evaluations,
    })
}
