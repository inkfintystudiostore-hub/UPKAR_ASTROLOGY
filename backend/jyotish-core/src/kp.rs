use swisseph::{CalcFlags, Ephemeris, HouseSystem};

use crate::constants::*;
use crate::models::{KpCuspEntry, KpPlanetEntry, KpResult, PlanetPosition};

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

pub fn compute_kp(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    planets: &[PlanetPosition],
    vara_lord: &str,
) -> Result<KpResult, String> {
    let houses = eph
        .houses_ex2(jd_ut, CalcFlags::SIDEREAL, lat, lon, HouseSystem::Placidus)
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

    // Planet occupants in Placidus houses
    let mut planet_house: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    for p in planets {
        let h = find_placidus_house(p.longitude, &cusp_lons);
        planet_house.insert(p.name.clone(), h);
    }

    let mut kp_planets = Vec::with_capacity(planets.len());
    for p in planets {
        let (sign_lord, star_lord, sub_lord, sub_sub_lord) = kp_lords(p.longitude);
        let bhava = *planet_house.get(&p.name).unwrap_or(&p.house);

        // KP Significators (Levels A..D):
        // A: Houses occupied by Star Lord
        // B: Houses occupied by planet itself
        // C: Houses owned by Star Lord
        // D: Houses owned by planet itself
        let mut sigs = Vec::new();
        if let Some(&sl_h) = planet_house.get(&star_lord) {
            if !sigs.contains(&sl_h) {
                sigs.push(sl_h);
            }
        }
        if !sigs.contains(&bhava) {
            sigs.push(bhava);
        }
        if let Some(sl_owns) = owns.get(&star_lord) {
            for &oh in sl_owns {
                if !sigs.contains(&oh) {
                    sigs.push(oh);
                }
            }
        }
        if let Some(p_owns) = owns.get(&p.name) {
            for &oh in p_owns {
                if !sigs.contains(&oh) {
                    sigs.push(oh);
                }
            }
        }

        kp_planets.push(KpPlanetEntry {
            planet: p.name.clone(),
            rashi_name: p.rashi_name.clone(),
            dms: p.dms.clone(),
            bhava,
            sign_lord,
            star_lord,
            sub_lord,
            sub_sub_lord,
            significators: sigs,
        });
    }

    // Ruling Planets (RP): Day Lord, Lagna Sign/Star/Sub, Moon Sign/Star/Sub
    let (asc_sign, asc_star, asc_sub, _) = kp_lords(cusp_lons[0]);
    let (mo_sign, mo_star, mo_sub, _) = kp_lords(planets[1].longitude);
    let ruling_planets = vec![
        format!("Day Lord: {vara_lord}"),
        format!("Lagna Sign: {asc_sign}"),
        format!("Lagna Star: {asc_star}"),
        format!("Lagna Sub: {asc_sub}"),
        format!("Moon Sign: {mo_sign}"),
        format!("Moon Star: {mo_star}"),
        format!("Moon Sub: {mo_sub}"),
    ];

    Ok(KpResult {
        cusps,
        planets: kp_planets,
        ruling_planets,
    })
}
