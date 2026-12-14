use crate::constants::*;
use crate::models::{
    AshtakavargaResult, AshtakavargaTable, AvakahadaChakra, BhavaBalaEntry, BhavaChalitResult,
    ClassicalChakras, GhatakChakra, MaitriRow, PanchangaInfo, PlanetAvasthaEntry, PlanetPosition,
    ShadbalaEntry, TaraChakraRow, VimsopakaEntry,
};
use crate::vargas::varga_rashi;

/// Classical Parashara Bhinnashtakavarga benefic house tables (1-indexed offsets from each reference)
/// Reference order: 0=Sun, 1=Moon, 2=Mars, 3=Mercury, 4=Jupiter, 5=Venus, 6=Saturn, 7=Lagna
fn bav_rules(planet_idx: usize) -> [&'static [usize]; 8] {
    match planet_idx {
        // Sun (48 bindus)
        0 => [
            &[1, 2, 4, 7, 8, 9, 10, 11],
            &[3, 6, 10, 11],
            &[1, 2, 4, 7, 8, 9, 10, 11],
            &[3, 5, 6, 9, 10, 11, 12],
            &[5, 6, 9, 11],
            &[6, 7, 12],
            &[1, 2, 4, 7, 8, 9, 10, 11],
            &[3, 4, 6, 10, 11, 12],
        ],
        // Moon (49 bindus)
        1 => [
            &[3, 6, 7, 8, 10, 11],
            &[1, 3, 6, 7, 10, 11],
            &[2, 3, 5, 6, 9, 10, 11],
            &[1, 3, 4, 5, 7, 8, 10, 11],
            &[1, 4, 7, 8, 10, 11, 12],
            &[3, 4, 5, 7, 9, 10, 11],
            &[3, 5, 6, 11],
            &[3, 6, 10, 11],
        ],
        // Mars (39 bindus)
        2 => [
            &[3, 5, 6, 10, 11],
            &[3, 6, 11],
            &[1, 2, 4, 7, 8, 10, 11],
            &[3, 5, 6, 11],
            &[6, 10, 11, 12],
            &[6, 8, 11, 12],
            &[1, 4, 7, 8, 9, 10, 11],
            &[1, 3, 6, 10, 11],
        ],
        // Mercury (54 bindus)
        3 => [
            &[5, 6, 9, 11, 12],
            &[2, 4, 6, 8, 10, 11],
            &[1, 2, 4, 7, 8, 9, 10, 11],
            &[1, 3, 5, 6, 9, 10, 11, 12],
            &[6, 8, 11, 12],
            &[1, 2, 3, 4, 5, 8, 9, 11],
            &[1, 2, 4, 7, 8, 9, 10, 11],
            &[1, 2, 4, 6, 8, 10, 11],
        ],
        // Jupiter (56 bindus)
        4 => [
            &[1, 2, 3, 4, 7, 8, 9, 10, 11],
            &[2, 5, 7, 9, 11],
            &[1, 2, 4, 7, 8, 10, 11],
            &[1, 2, 4, 5, 6, 9, 10, 11],
            &[1, 2, 3, 4, 7, 8, 10, 11],
            &[2, 5, 6, 9, 10, 11],
            &[3, 5, 6, 12],
            &[1, 2, 4, 5, 6, 7, 9, 10, 11],
        ],
        // Venus (52 bindus)
        5 => [
            &[8, 11, 12],
            &[1, 2, 3, 4, 5, 8, 9, 11, 12],
            &[3, 5, 6, 9, 11, 12],
            &[3, 5, 6, 9, 11],
            &[5, 8, 9, 10, 11],
            &[1, 2, 3, 4, 5, 8, 9, 10, 11],
            &[3, 4, 5, 8, 9, 10, 11],
            &[1, 2, 3, 4, 5, 8, 9, 11],
        ],
        // Saturn (39 bindus)
        _ => [
            &[1, 2, 4, 7, 8, 10, 11],
            &[3, 6, 11],
            &[3, 5, 6, 10, 11, 12],
            &[6, 8, 9, 10, 11, 12],
            &[5, 6, 11, 12],
            &[6, 11, 12],
            &[3, 5, 6, 11],
            &[1, 3, 4, 6, 10, 11],
        ],
    }
}

fn trikona_shodhana(bindus: [u8; 12]) -> [u8; 12] {
    let mut out = bindus;
    for elem in 0..4 {
        let idx = [elem, elem + 4, elem + 8];
        let min_v = out[idx[0]].min(out[idx[1]]).min(out[idx[2]]);
        for &r in &idx {
            out[r] -= min_v;
        }
    }
    out
}

fn ekadhipatya_shodhana(trikona: [u8; 12], occupied: &[bool; 12]) -> [u8; 12] {
    let mut out = trikona;
    // Dual-lord sign pairs: Mars(0,7), Venus(1,6), Mercury(2,5), Jupiter(8,11), Saturn(9,10)
    let pairs = [(0, 7), (1, 6), (2, 5), (8, 11), (9, 10)];
    for (a, b) in pairs {
        if out[a] == 0 || out[b] == 0 {
            continue;
        }
        match (occupied[a], occupied[b]) {
            (true, true) => {}
            (false, false) => {
                if out[a] == out[b] {
                    out[a] = 0;
                    out[b] = 0;
                } else {
                    let m = out[a].min(out[b]);
                    out[a] = m;
                    out[b] = m;
                }
            }
            (true, false) => {
                if out[b] <= out[a] {
                    out[b] = 0;
                } else {
                    out[b] = out[a];
                }
            }
            (false, true) => {
                if out[a] <= out[b] {
                    out[a] = 0;
                } else {
                    out[a] = out[b];
                }
            }
        }
    }
    out
}

/// Classical BPHS Lagna Ashtakavarga benefic houses (49 bindus total)
const LAGNA_BAV_RULES: [&[usize]; 8] = [
    &[3, 4, 6, 10, 11, 12],             // From Sun (6)
    &[3, 6, 10, 11, 12],                // From Moon (5)
    &[1, 3, 6, 10, 11],                 // From Mars (5)
    &[1, 2, 4, 6, 8, 10, 11],           // From Mercury (7)
    &[1, 2, 4, 5, 6, 7, 9, 10, 11],     // From Jupiter (9)
    &[1, 2, 3, 4, 5, 8, 9],             // From Venus (7)
    &[1, 3, 4, 6, 10, 11],              // From Saturn (6)
    &[3, 6, 10, 11],                    // From Lagna (4)
];

pub fn compute_ashtakavarga(lagna: &PlanetPosition, planets: &[PlanetPosition]) -> AshtakavargaResult {
    compute_ashtakavarga_with_options(lagna, planets, false)
}

pub fn compute_ashtakavarga_with_options(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    include_lagna: bool,
) -> AshtakavargaResult {
    let mut refs = [0usize; 8];
    for i in 0..7 {
        refs[i] = planets[i].rashi;
    }
    refs[7] = lagna.rashi;

    let mut occupied = [false; 12];
    for p in planets.iter().take(7) {
        occupied[p.rashi] = true;
    }

    let mut bav = Vec::with_capacity(7);
    let mut sav = [0u16; 12];

    for p_idx in 0..7 {
        let rules = bav_rules(p_idx);
        let mut bindus = [0u8; 12];
        let mut prastara = [[0u8; 12]; 8];
        for (ref_idx, &ref_rashi) in refs.iter().enumerate() {
            for &h in rules[ref_idx] {
                let target = (ref_rashi + h - 1) % 12;
                bindus[target] += 1;
                prastara[ref_idx][target] = 1;
            }
        }
        let total: u16 = bindus.iter().map(|&x| x as u16).sum();
        for r in 0..12 {
            sav[r] += bindus[r] as u16;
        }
        let tri = trikona_shodhana(bindus);
        let eka = ekadhipatya_shodhana(tri, &occupied);

        bav.push(AshtakavargaTable {
            planet: PLANET_NAMES[p_idx].to_string(),
            bindus,
            total,
            trikona_reduced: tri,
            ekadhipatya_reduced: eka,
            prastara,
        });
    }

    let mut lagna_bav = [0u8; 12];
    for (ref_idx, &ref_rashi) in refs.iter().enumerate() {
        for &h in LAGNA_BAV_RULES[ref_idx] {
            let target = (ref_rashi + h - 1) % 12;
            lagna_bav[target] += 1;
        }
    }
    if include_lagna {
        for r in 0..12 {
            sav[r] += lagna_bav[r] as u16;
        }
    }

    let sav_total: u16 = sav.iter().sum();
    AshtakavargaResult {
        bav,
        sav,
        sav_total,
        lagna_bav: Some(lagna_bav),
    }
}

/// Classical Shadbala calculation (in Virupas / Shashtiamshas; 60 Virupas = 1 Rupa)
pub fn compute_shadbala(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    jd_ut: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
) -> Vec<ShadbalaEntry> {
    compute_shadbala_with_mc(lagna, planets, jd_ut, sunrise_jd, sunset_jd, None)
}

/// Classical Shadbala with exact MC (10th cusp) sidereal longitude for true Dig Bala
pub fn compute_shadbala_with_mc(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    jd_ut: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    mc_sidereal_lon: Option<f64>,
) -> Vec<ShadbalaEntry> {
    let required_rupas = [6.5, 6.0, 5.0, 7.0, 6.5, 5.5, 5.0];
    let naisargika = [60.0, 51.43, 17.14, 25.71, 34.29, 42.86, 8.57];
    let is_day = jd_ut >= sunrise_jd && jd_ut <= sunset_jd;
    let sun_lon = planets[0].longitude;
    let moon_lon = planets[1].longitude;

    // Panchadha Maitri (5-fold friendship) based on D-1 temporary positions
    let panchadha = |p1: usize, p2: usize| -> i8 {
        if p1 == p2 {
            return 2;
        }
        let nat = NAISARGIKA_MAITRI[p1][p2];
        let dist = ((planets[p2].rashi + 12 - planets[p1].rashi) % 12) + 1;
        let temp: i8 = if matches!(dist, 2 | 3 | 4 | 10 | 11 | 12) { 1 } else { -1 };
        nat + temp
    };

    // Midnight to noon progress for Natonnata Bala
    let day_mid = (sunrise_jd + sunset_jd) / 2.0;
    let dist_from_noon = ((jd_ut - day_mid).abs() * 24.0).min(12.0);
    let unnata = (12.0 - dist_from_noon) / 12.0 * 60.0; // 60 at noon, 0 at midnight
    let nata = 60.0 - unnata;

    // Paksha bala from Moon-Sun elongation
    let mut elong = normalize_deg(moon_lon - sun_lon);
    if elong > 180.0 {
        elong = 360.0 - elong;
    }
    let shukla_paksha_bala = elong / 3.0; // 0..60

    // Vedic weekday (0=Sun..6=Sat -> planet index via [0,1,2,3,4,5,6])
    let wd_at_jd = |t_jd: f64| -> usize {
        ((t_jd + 1.5).floor() as i64).rem_euclid(7) as usize
    };
    let vara_wd = if jd_ut < sunrise_jd {
        (wd_at_jd(sunrise_jd) + 6) % 7
    } else {
        wd_at_jd(sunrise_jd)
    };
    let vara_lord_idx = [0usize, 1, 2, 3, 4, 5, 6][vara_wd];

    // Hora lord (Chaldean order: Sun(0), Ven(5), Mer(3), Moon(1), Sat(6), Jup(4), Mar(2))
    let chaldean_idx = [0usize, 5, 3, 1, 6, 4, 2];
    let hora_start = [0usize, 3, 6, 2, 5, 1, 4][vara_wd];
    let hora_k = if is_day {
        let day_h = ((sunset_jd - sunrise_jd).max(0.1)) / 12.0;
        (((jd_ut - sunrise_jd).max(0.0) / day_h).floor() as usize).min(11)
    } else if jd_ut > sunset_jd {
        let night_h = ((sunrise_jd + 1.0 - sunset_jd).max(0.1)) / 12.0;
        12 + (((jd_ut - sunset_jd).max(0.0) / night_h).floor() as usize).min(11)
    } else {
        let prev_ss = sunset_jd - 1.0;
        let night_h = ((sunrise_jd - prev_ss).max(0.1)) / 12.0;
        12 + (((jd_ut - prev_ss).max(0.0) / night_h).floor() as usize).min(11)
    };
    let hora_lord_idx = chaldean_idx[(hora_start + hora_k) % 7];

    // Abda (Year) & Masa (Month) lords from Mesha Sankranti and current Solar Month ingress
    let days_since_mesha = sun_lon / 0.985647;
    let abda_lord_idx = [0usize, 1, 2, 3, 4, 5, 6][wd_at_jd(jd_ut - days_since_mesha)];
    let days_since_sankranti = planets[0].degree_in_rashi / 0.985647;
    let masa_lord_idx = [0usize, 1, 2, 3, 4, 5, 6][wd_at_jd(jd_ut - days_since_sankranti)];

    // True 10th (MC) and 4th (IC) cusps for Dig Bala
    let mc_lon = mc_sidereal_lon.unwrap_or_else(|| normalize_deg(lagna.longitude + 270.0));
    let ic_lon = normalize_deg(mc_lon + 180.0);
    let desc_lon = normalize_deg(lagna.longitude + 180.0);

    let mut sthana_arr = [0.0f64; 7];
    let mut dig_arr = [0.0f64; 7];
    let mut kala_arr = [0.0f64; 7];
    let mut chesta_arr = [0.0f64; 7];
    let mut drik_arr = [0.0f64; 7];
    let mut uchcha_arr = [0.0f64; 7];

    let eps = 23.4393_f64.to_radians();

    for i in 0..7 {
        let p = &planets[i];

        // 1. Sthana Bala = Uchcha + Saptavargaja (Panchadha Maitri) + Ojhayugma + Kendra + Drekkana
        let debil = normalize_deg(EXALTATION_DEG[i] + 180.0);
        let mut diff_debil = (p.longitude - debil).abs();
        if diff_debil > 180.0 {
            diff_debil = 360.0 - diff_debil;
        }
        let uchcha = diff_debil / 3.0; // 0..60
        uchcha_arr[i] = uchcha;

        let mut saptavargaja = 0.0;
        for d in [1u32, 2, 3, 7, 9, 12, 30] {
            let vr = varga_rashi(p.longitude, d);
            let sign_lord = RASHI_LORD_IDX[vr];
            if d == 1 && planet_dignity(i, vr, p.degree_in_rashi) == "Moolatrikona" {
                saptavargaja += 45.0;
            } else if sign_lord == i {
                saptavargaja += 30.0;
            } else {
                saptavargaja += match panchadha(i, sign_lord) {
                    2 => 20.0,  // Adhi Mitra
                    1 => 15.0,  // Mitra
                    0 => 10.0,  // Sama
                    -1 => 4.0,  // Shatru
                    _ => 2.0,   // Adhi Shatru
                };
            }
        }

        let is_odd_sign = p.rashi % 2 == 0;
        let is_odd_nav = varga_rashi(p.longitude, 9) % 2 == 0;
        let ojha_pref_even = i == 1 || i == 5; // Moon, Venus prefer even
        let ojhayugma = (if is_odd_sign != ojha_pref_even { 15.0 } else { 0.0 })
            + (if is_odd_nav != ojha_pref_even { 15.0 } else { 0.0 });

        let kendra = match p.house {
            1 | 4 | 7 | 10 => 60.0,
            2 | 5 | 8 | 11 => 30.0,
            _ => 15.0,
        };

        let drek_part = (p.degree_in_rashi / 10.0).floor() as usize;
        let drekkana = match (i, drek_part) {
            (0 | 2 | 4, 0) | (1 | 5, 2) | (3 | 6, 1) => 15.0,
            _ => 0.0,
        };

        sthana_arr[i] = uchcha + saptavargaja + ojhayugma + kendra + drekkana;

        // 2. Dig Bala using true MC/IC/Asc/Desc points
        // Sun/Mars -> MC (zero at IC), Moon/Venus -> IC (zero at MC), Merc/Jup -> Asc (zero at Desc), Sat -> Desc (zero at Asc)
        let zero_pt = match i {
            0 | 2 => ic_lon,
            1 | 5 => mc_lon,
            3 | 4 => desc_lon,
            _ => lagna.longitude,
        };
        let mut d_dig = (p.longitude - zero_pt).abs();
        if d_dig > 180.0 {
            d_dig = 360.0 - d_dig;
        }
        dig_arr[i] = d_dig / 3.0;

        // 3. Kala Bala = Natonnata + Paksha + Tribhaga + Abda + Masa + Vara + Hora + Ayana
        let natonnata = match i {
            3 => 60.0,                  // Mercury always 60
            0 | 4 | 5 => unnata,        // Sun, Jupiter, Venus strong by day
            _ => nata,                  // Moon, Mars, Saturn strong by night
        };
        let is_benefic = matches!(i, 1 | 3 | 4 | 5);
        let paksha = if is_benefic {
            shukla_paksha_bala
        } else {
            60.0 - shukla_paksha_bala
        };
        let paksha = if i == 1 { paksha * 2.0 } else { paksha };

        let tribhaga_ruler = if is_day {
            let day_dur = (sunset_jd - sunrise_jd).max(0.1);
            let third = (((jd_ut - sunrise_jd) / (day_dur / 3.0)).floor() as usize).min(2);
            [3usize, 0, 6][third]
        } else {
            let (night_start, night_dur) = if jd_ut > sunset_jd {
                (sunset_jd, (sunrise_jd + 1.0 - sunset_jd).max(0.1))
            } else {
                let prev_ss = sunset_jd - 1.0;
                (prev_ss, (sunrise_jd - prev_ss).max(0.1))
            };
            let third = (((jd_ut - night_start).max(0.0) / (night_dur / 3.0)).floor() as usize).min(2);
            [1usize, 5, 2][third]
        };
        let tribhaga = if i == 4 || i == tribhaga_ruler { 60.0 } else { 0.0 };

        let abda = if i == abda_lord_idx { 15.0 } else { 0.0 };
        let masa = if i == masa_lord_idx { 30.0 } else { 0.0 };
        let vara = if i == vara_lord_idx { 45.0 } else { 0.0 };
        let hora = if i == hora_lord_idx { 60.0 } else { 0.0 };

        // True equatorial declination from tropical longitude + ecliptic latitude
        let lam = p.tropical_longitude.to_radians();
        let beta = p.latitude.to_radians();
        let sin_dec = (beta.sin() * eps.cos() + beta.cos() * eps.sin() * lam.sin()).clamp(-1.0, 1.0);
        let decl_deg = sin_dec.asin().to_degrees();
        let ayana = match i {
            0 | 2 | 4 | 5 => ((23.44 + decl_deg) / 46.88 * 60.0).clamp(0.0, 60.0),
            1 | 6 => ((23.44 - decl_deg) / 46.88 * 60.0).clamp(0.0, 60.0),
            _ => ((23.44 + decl_deg.abs()) / 46.88 * 60.0).clamp(0.0, 60.0),
        };
        let ayana_effective = if i == 0 { ayana * 2.0 } else { ayana }; // Sun Ayana Bala is doubled in BPHS
        kala_arr[i] = natonnata + paksha + tribhaga + abda + masa + vara + hora + ayana_effective;

        // 4. Chesta Bala (Synodic / Seeghrochcha elongation + Retrograde)
        chesta_arr[i] = match i {
            0 => ayana,              // Sun uses Ayana (0..60)
            1 => shukla_paksha_bala, // Moon uses Paksha (0..60)
            2 | 4 | 6 => {
                // Superior planets: synodic elongation from Sun (0°=conjunction -> 0, 180°=opposition/retro -> 60)
                let mut syn = (p.longitude - sun_lon).abs();
                if syn > 180.0 {
                    syn = 360.0 - syn;
                }
                let base = syn / 3.0;
                if p.retrograde { base.max(54.0) } else { base }
            }
            _ => {
                // Inferior planets (Mercury, Venus): retrograde = 60, else elongation scaled to max elongation
                if p.retrograde {
                    60.0
                } else {
                    let mut syn = (p.longitude - sun_lon).abs();
                    if syn > 180.0 {
                        syn = 360.0 - syn;
                    }
                    let max_el = if i == 3 { 28.0 } else { 47.0 };
                    ((syn / max_el).clamp(0.0, 1.0) * 45.0).max(10.0)
                }
            }
        };

        // 6. Drik Bala (Aspectual Strength)
        let mut drik = 0.0;
        for j in 0..7 {
            if i == j {
                continue;
            }
            let dist = normalize_deg(p.longitude - planets[j].longitude);
            let mut aspect_val = match dist as u32 {
                30..=59 => (dist - 30.0) / 2.0,
                60..=89 => 15.0 + (dist - 60.0),
                90..=119 => 45.0 - (dist - 90.0) / 2.0,
                120..=149 => 30.0 - (dist - 120.0),
                150..=179 => (dist - 150.0) * 2.0,
                180..=299 => (300.0 - dist) / 2.0,
                _ => 0.0,
            };
            let h_diff = ((p.rashi + 12 - planets[j].rashi) % 12) + 1;
            if (j == 2 && (h_diff == 4 || h_diff == 8))
                || (j == 4 && (h_diff == 5 || h_diff == 9))
                || (j == 6 && (h_diff == 3 || h_diff == 10))
            {
                aspect_val = aspect_val.max(60.0);
            }
            let benef = matches!(j, 4 | 5) || (j == 1 && shukla_paksha_bala >= 30.0) || j == 3;
            drik += if benef { aspect_val / 4.0 } else { -aspect_val / 4.0 };
        }
        drik_arr[i] = drik;
    }

    // Yuddha Bala (Planetary War among Mars(2), Mercury(3), Jupiter(4), Venus(5), Saturn(6) within 1° lon)
    // Classical disc diameters (arcsec proxy): Mars 9.4, Merc 6.6, Jup 190.4, Ven 16.6, Sat 158.0
    let disc: [f64; 7] = [0.0, 0.0, 9.4, 6.6, 190.4, 16.6, 158.0];
    for a in 2..7 {
        for b in (a + 1)..7 {
            let mut dlon = (planets[a].longitude - planets[b].longitude).abs();
            if dlon > 180.0 {
                dlon = 360.0 - dlon;
            }
            if dlon <= 1.0 {
                let s_a = sthana_arr[a] + dig_arr[a] + kala_arr[a];
                let s_b = sthana_arr[b] + dig_arr[b] + kala_arr[b];
                let diff = (s_a - s_b).abs();
                let denom = (disc[a] - disc[b]).abs().max(1.0);
                let yuddha = (diff / denom).min(60.0);
                if planets[a].latitude >= planets[b].latitude {
                    kala_arr[a] += yuddha;
                    kala_arr[b] -= yuddha;
                } else {
                    kala_arr[b] += yuddha;
                    kala_arr[a] -= yuddha;
                }
            }
        }
    }

    let mut out = Vec::with_capacity(7);
    for i in 0..7 {
        let sthana_bala = sthana_arr[i];
        let dig_bala = dig_arr[i];
        let kala_bala = kala_arr[i];
        let chesta_bala = chesta_arr[i];
        let naisargika_bala = naisargika[i];
        let drik_bala = drik_arr[i];
        let uchcha = uchcha_arr[i];

        let total_virupas =
            sthana_bala + dig_bala + kala_bala + chesta_bala + naisargika_bala + drik_bala;
        let total_rupas = total_virupas / 60.0;
        let req = required_rupas[i];
        let ratio = total_rupas / req;

        let ishta_phala = (uchcha * chesta_bala).max(0.0).sqrt();
        let kashta_phala = ((60.0 - uchcha).max(0.0) * (60.0 - chesta_bala).max(0.0)).sqrt();

        let strength_label = if ratio >= 1.3 {
            "Very Strong"
        } else if ratio >= 1.0 {
            "Strong"
        } else if ratio >= 0.85 {
            "Moderate"
        } else {
            "Weak"
        };

        let r1 = |v: f64| (v * 10.0).round() / 10.0;
        out.push(ShadbalaEntry {
            planet: PLANET_NAMES[i].to_string(),
            sthana_bala: r1(sthana_bala),
            dig_bala: r1(dig_bala),
            kala_bala: r1(kala_bala),
            chesta_bala: r1(chesta_bala),
            naisargika_bala: r1(naisargika_bala),
            drik_bala: r1(drik_bala),
            total_virupas: r1(total_virupas),
            total_rupas: (total_rupas * 100.0).round() / 100.0,
            required_rupas: req,
            ratio: (ratio * 100.0).round() / 100.0,
            ishta_phala: r1(ishta_phala),
            kashta_phala: r1(kashta_phala),
            strength_label: strength_label.to_string(),
        });
    }

    out
}

/// Compute Panchadha Maitri (5-fold friendship: Naisargika + Tatkalika) for Sun..Saturn
pub fn compute_panchadha_maitri_matrix(planets: &[PlanetPosition]) -> [[i8; 7]; 7] {
    let mut mat = [[0i8; 7]; 7];
    for i in 0..7 {
        for j in 0..7 {
            if i == j {
                mat[i][j] = 9; // Self sentinel
                continue;
            }
            let nat = NAISARGIKA_MAITRI[i][j];
            let house_diff = ((planets[j].rashi + 12 - planets[i].rashi) % 12) + 1;
            let temp: i8 = if matches!(house_diff, 2 | 3 | 4 | 10 | 11 | 12) { 1 } else { -1 };
            mat[i][j] = nat + temp; // -2..=+2
        }
    }
    mat
}

pub fn compute_panchadha_maitri(planets: &[PlanetPosition]) -> Vec<MaitriRow> {
    let mat = compute_panchadha_maitri_matrix(planets);
    (0..7)
        .map(|i| MaitriRow {
            planet: PLANET_NAMES[i].to_string(),
            relations: (0..7)
                .map(|j| match mat[i][j] {
                    9 => "Self",
                    2 => "Adhi Mitra",
                    1 => "Mitra",
                    0 => "Sama",
                    -1 => "Shatru",
                    _ => "Adhi Shatru",
                }
                .to_string())
                .collect(),
        })
        .collect()
}

/// Classical BPHS Vimsopaka Bala (0..20 scale) across Shadvarga, Saptavarga, Dashavarga, Shodashavarga
pub fn compute_vimsopaka(planets: &[PlanetPosition]) -> Vec<VimsopakaEntry> {
    let maitri = compute_panchadha_maitri_matrix(planets);

    let varga_pts = |p_idx: usize, rashi: usize| -> f64 {
        let lord = RASHI_LORD_IDX[rashi];
        if lord == p_idx || rashi == EXALTATION_SIGN[p_idx] {
            return 20.0;
        }
        match maitri[p_idx][lord] {
            2 => 18.0,  // Adhi Mitra
            1 => 15.0,  // Mitra
            0 => 10.0,  // Sama
            -1 => 7.0,  // Shatru
            _ => 5.0,   // Adhi Shatru
        }
    };

    let shadvarga_w: &[(u32, f64)] = &[(1, 6.0), (2, 2.0), (3, 4.0), (9, 5.0), (12, 2.0), (30, 1.0)];
    let saptavarga_w: &[(u32, f64)] = &[(1, 5.0), (2, 2.0), (3, 3.0), (7, 2.5), (9, 4.5), (12, 2.0), (30, 1.0)];
    let dashavarga_w: &[(u32, f64)] = &[
        (1, 3.0), (2, 1.5), (3, 1.5), (7, 1.5), (9, 1.5),
        (10, 1.5), (12, 1.5), (16, 1.5), (30, 1.5), (60, 5.0),
    ];
    let shodashavarga_w: &[(u32, f64)] = &[
        (1, 3.5), (2, 1.0), (3, 1.0), (4, 0.5), (7, 0.5), (9, 3.0), (10, 0.5), (12, 0.5),
        (16, 2.0), (20, 0.5), (24, 0.5), (27, 0.5), (30, 1.0), (40, 0.5), (45, 0.5), (60, 4.0),
    ];

    let score_group = |p_idx: usize, lon: f64, weights: &[(u32, f64)]| -> f64 {
        let sum: f64 = weights
            .iter()
            .map(|&(d, w)| w * varga_pts(p_idx, varga_rashi(lon, d)) / 20.0)
            .sum();
        (sum * 100.0).round() / 100.0
    };

    (0..7)
        .map(|i| {
            let lon = planets[i].longitude;
            let shad = score_group(i, lon, shadvarga_w);
            let sapta = score_group(i, lon, saptavarga_w);
            let dasha = score_group(i, lon, dashavarga_w);
            let shodasha = score_group(i, lon, shodashavarga_w);
            let label = if shodasha >= 16.0 {
                "Excellent"
            } else if shodasha >= 13.0 {
                "Strong"
            } else if shodasha >= 10.0 {
                "Moderate"
            } else {
                "Weak"
            };
            VimsopakaEntry {
                planet: PLANET_NAMES[i].to_string(),
                shadvarga: shad,
                saptavarga: sapta,
                dashavarga: dasha,
                shodashavarga: shodasha,
                label: label.to_string(),
            }
        })
        .collect()
}

/// Classical BPHS Bhava Bala (Bhavadhipati + Bhava Dig + Bhava Drishti) for houses 1..12
pub fn compute_bhava_bala(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
    chalit: &BhavaChalitResult,
) -> Vec<BhavaBalaEntry> {
    let cusp_lon = |h_idx: usize| -> f64 {
        chalit
            .cusps
            .get(h_idx)
            .map(|c| c.madhya_lon)
            .unwrap_or_else(|| normalize_deg(lagna.longitude + (h_idx as f64) * 30.0))
    };
    let asc = cusp_lon(0);
    let ic = cusp_lon(3);
    let desc = cusp_lon(6);
    let mc = cusp_lon(9);

    let moon_sun_diff = normalize_deg(planets[1].longitude - planets[0].longitude);
    let waxing_moon = moon_sun_diff < 180.0;

    let mut entries = Vec::with_capacity(12);
    for h in 0..12 {
        let m_lon = cusp_lon(h);
        let rashi = (m_lon / 30.0).floor() as usize % 12;
        let deg_in_sign = m_lon % 30.0;
        let lord_idx = RASHI_LORD_IDX[rashi];
        let bhavadhipati = shadbala.get(lord_idx).map(|s| s.total_virupas).unwrap_or(300.0);

        // Classical sign-type directional power point (BPHS Ch. 27)
        let power_pt = match rashi {
            2 | 5 | 6 | 10 => asc, // Nara (Human): Gem, Vir, Lib, Aqu -> 1st
            8 => if deg_in_sign < 15.0 { asc } else { mc }, // Sag: 1st half Nara, 2nd half Chatushpada
            9 => if deg_in_sign < 15.0 { mc } else { ic },  // Cap: 1st half Chatushpada, 2nd half Jalachara
            3 | 11 => ic,          // Jalachara (Watery): Can, Pis -> 4th
            7 => desc,             // Keeta (Insect): Sco -> 7th
            _ => mc,               // Chatushpada (Quadruped): Ari, Tau, Leo -> 10th
        };
        let mut arc = (m_lon - power_pt).abs();
        if arc > 180.0 {
            arc = 360.0 - arc;
        }
        let bhava_dig = ((1.0 - arc / 180.0) * 60.0).max(0.0);

        // Bhava Drishti Bala: planetary aspects on house midpoint
        let mut drishti = 0.0;
        for j in 0..7 {
            let dist = normalize_deg(m_lon - planets[j].longitude);
            let mut aspect_val = match dist as u32 {
                30..=59 => (dist - 30.0) / 2.0,
                60..=89 => 15.0 + (dist - 60.0),
                90..=119 => 45.0 - (dist - 90.0) / 2.0,
                120..=149 => 30.0 - (dist - 120.0),
                150..=179 => (dist - 150.0) * 2.0,
                180..=299 => (300.0 - dist) / 2.0,
                _ => 0.0,
            };
            let h_diff = ((rashi + 12 - planets[j].rashi) % 12) + 1;
            if (j == 2 && (h_diff == 4 || h_diff == 8))
                || (j == 4 && (h_diff == 5 || h_diff == 9))
                || (j == 6 && (h_diff == 3 || h_diff == 10))
            {
                aspect_val = aspect_val.max(60.0);
            }
            // Per BPHS: Jupiter & Mercury give full positive drishti; other benefics +1/4; malefics -1/4
            drishti += match j {
                3 | 4 => aspect_val,
                5 => aspect_val / 4.0,
                1 => if waxing_moon { aspect_val / 4.0 } else { -aspect_val / 4.0 },
                _ => -aspect_val / 4.0,
            };
        }

        let total = bhavadhipati + bhava_dig + drishti;
        let r1 = |v: f64| (v * 10.0).round() / 10.0;
        entries.push(BhavaBalaEntry {
            house: h + 1,
            rashi_name: RASHI_NAMES[rashi].to_string(),
            lord: PLANET_NAMES[lord_idx].to_string(),
            bhavadhipati_bala: r1(bhavadhipati),
            bhava_dig_bala: r1(bhava_dig),
            bhava_drishti_bala: r1(drishti),
            total_virupas: r1(total),
            total_rupas: ((total / 60.0) * 100.0).round() / 100.0,
            rank: 1,
        });
    }

    let mut order: Vec<usize> = (0..12).collect();
    order.sort_by(|&a, &b| entries[b].total_virupas.partial_cmp(&entries[a].total_virupas).unwrap_or(std::cmp::Ordering::Equal));
    for (rank_idx, &h_idx) in order.iter().enumerate() {
        entries[h_idx].rank = rank_idx + 1;
    }

    entries
}

/// Classical Planetary Avasthas (Baladi, Jagradadi, Deeptadi, Lajjitadi, Shayanadi) for Sun..Saturn
pub fn compute_avasthas(planets: &[PlanetPosition]) -> Vec<PlanetAvasthaEntry> {
    let fallback_lagna = &planets[0];
    compute_avasthas_full(fallback_lagna, planets, 0.0, 0.0)
}

pub fn compute_avasthas_full(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    jd_ut: f64,
    sunrise_jd: f64,
) -> Vec<PlanetAvasthaEntry> {
    let maitri = compute_panchadha_maitri_matrix(planets);
    let moon_nak_1 = planets[1].nakshatra + 1;
    let ghati = if jd_ut > 0.0 && sunrise_jd > 0.0 {
        (((jd_ut - sunrise_jd).rem_euclid(1.0)) * 60.0).floor() as usize + 1
    } else {
        1
    };
    let lagna_1 = lagna.rashi + 1;

    const SHAYANADI_NAMES: [&str; 12] = [
        "Shayana (Resting)",
        "Upaveshana (Seated)",
        "Netrapani (Eyes & Hands)",
        "Prakasha (Shining)",
        "Gamana (Moving)",
        "Agamana (Returning)",
        "Sabha (Assembly)",
        "Agama (Arriving)",
        "Bhojana (Nourished)",
        "Nrityalipsa (Playful)",
        "Kautuka (Eager)",
        "Nidra (Sleeping)",
    ];

    let is_malefic_idx = |idx: usize| matches!(idx, 0 | 2 | 6 | 7 | 8);

    (0..7)
        .map(|i| {
            let p = &planets[i];
            let is_odd = p.rashi % 2 == 0;
            let raw_band = ((p.degree_in_rashi / 6.0).floor() as usize).min(4);
            let band = if is_odd { raw_band } else { 4 - raw_band };
            let (baladi, baladi_effect) = match band {
                0 => ("Bala (Infant)", "Quarter (25%)"),
                1 => ("Kumara (Adolescent)", "Half (50%)"),
                2 => ("Yuva (Youth)", "Full (100%)"),
                3 => ("Vriddha (Old)", "Minimal (~10%)"),
                _ => ("Mrita (Dead)", "Negligible"),
            };

            let lord = RASHI_LORD_IDX[p.rashi];
            let rel = if lord == i { 9 } else { maitri[i][lord] };

            let jagradadi = if p.dignity == "Exalted" || p.dignity == "Moolatrikona" || p.dignity == "Own Sign" {
                "Jagrata (Awake — Full)"
            } else if rel >= 0 {
                "Swapna (Dreaming — Medium)"
            } else {
                "Sushupti (Asleep — Low)"
            };

            let deeptadi = if p.combust {
                "Vikala (Combust)"
            } else if p.dignity == "Exalted" {
                "Deepta (Radiant)"
            } else if p.dignity == "Own Sign" || p.dignity == "Moolatrikona" {
                "Swastha (Content)"
            } else if p.dignity == "Debilitated" {
                "Deena (Depressed)"
            } else if p.retrograde {
                "Shakta (Capable / Retro)"
            } else {
                match rel {
                    2 => "Mudita (Delighted)",
                    1 => "Shanta (Peaceful)",
                    0 => "Shakta (Capable)",
                    -1 => "Peedita (Troubled)",
                    _ => "Khala (Afflicted)",
                }
            };

            // Lajjitadi Avastha (BPHS Ch. 45)
            let conj_malefic = planets.iter().enumerate().any(|(j, other)| {
                j != i && other.rashi == p.rashi && is_malefic_idx(j)
            });
            let conj_benefic = planets.iter().enumerate().any(|(j, other)| {
                j != i && other.rashi == p.rashi && matches!(j, 3 | 4 | 5)
            });
            let conj_sun = i != 0 && planets[0].rashi == p.rashi;
            let conj_sat = i != 6 && planets[6].rashi == p.rashi;
            let conj_rahu_ke = planets[7].rashi == p.rashi || planets[8].rashi == p.rashi;
            let lajjitadi = if p.house == 5 && (conj_rahu_ke || conj_sun || conj_sat || planets[2].rashi == p.rashi) {
                "Lajjita (Ashamed)"
            } else if p.dignity == "Exalted" || p.dignity == "Moolatrikona" {
                "Garvita (Proud)"
            } else if rel < 0 || conj_sat {
                "Kshudhita (Hungry)"
            } else if p.rashi % 3 == 3 && !conj_benefic && conj_malefic {
                "Trishita (Thirsty)"
            } else if conj_sun && conj_malefic {
                "Kshobhita (Agitated)"
            } else if rel > 0 || p.dignity == "Own Sign" || conj_benefic {
                "Mudita (Delighted)"
            } else {
                "Shanta (Balanced)"
            };

            // Shayanadi Avastha (BPHS Ch. 45): ((C*P*A) + M + G + L) mod 12
            let c_nak = p.nakshatra + 1;
            let p_num = i + 1;
            let a_nav = ((p.longitude / (360.0 / 108.0)).floor() as usize % 9) + 1;
            let sh_idx = (c_nak * p_num * a_nav + moon_nak_1 + ghati + lagna_1) % 12;
            let shayanadi = SHAYANADI_NAMES[sh_idx];

            PlanetAvasthaEntry {
                planet: PLANET_NAMES[i].to_string(),
                baladi: baladi.to_string(),
                baladi_effect: baladi_effect.to_string(),
                jagradadi: jagradadi.to_string(),
                deeptadi: deeptadi.to_string(),
                lajjitadi: lajjitadi.to_string(),
                shayanadi: shayanadi.to_string(),
            }
        })
        .collect()
}

fn format_ghati_pal_vipal(ghatis: f64) -> String {
    let total_vipal = (ghatis.max(0.0) * 3600.0).round() as u64;
    let g = total_vipal / 3600;
    let p = (total_vipal % 3600) / 60;
    let v = total_vipal % 60;
    format!("{:02}:{:02}:{:02} Ghati", g, p, v)
}

/// Classical Avakahada Chakra, Ghatak Chakra, and 9-Tara Chakra
pub fn compute_classical_chakras(
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    panchanga: &PanchangaInfo,
) -> ClassicalChakras {
    let moon = &planets[1];
    let nak = moon.nakshatra % 27;
    let pada_idx = (moon.pada.saturating_sub(1) as usize).min(3);
    let pada_108 = nak * 4 + pada_idx;

    const NAMAKSHAR: [&str; 108] = [
        "Chu", "Che", "Cho", "La",       // 0 Ashwini
        "Li", "Lu", "Le", "Lo",          // 1 Bharani
        "A", "I", "U", "E",              // 2 Krittika
        "O", "Va", "Vi", "Vu",           // 3 Rohini
        "Ve", "Vo", "Ka", "Ki",          // 4 Mrigashira
        "Ku", "Gha", "Nga", "Chha",      // 5 Ardra
        "Ke", "Ko", "Ha", "Hi",          // 6 Punarvasu
        "Hu", "He", "Ho", "Da",          // 7 Pushya
        "Di", "Du", "De", "Do",          // 8 Ashlesha
        "Ma", "Mi", "Mu", "Me",          // 9 Magha
        "Mo", "Ta", "Ti", "Tu",          // 10 Purva Phalguni
        "Te", "To", "Pa", "Pi",          // 11 Uttara Phalguni
        "Pu", "Sha", "Na", "Tha",        // 12 Hasta
        "Pe", "Po", "Ra", "Ri",          // 13 Chitra
        "Ru", "Re", "Ro", "Ta",          // 14 Swati
        "Ti", "Tu", "Te", "To",          // 15 Vishakha
        "Na", "Ni", "Nu", "Ne",          // 16 Anuradha
        "No", "Ya", "Yi", "Yu",          // 17 Jyeshtha
        "Ye", "Yo", "Bha", "Bhi",        // 18 Mula
        "Bhu", "Dha", "Pha", "Dha",      // 19 Purva Ashadha
        "Bhe", "Bho", "Ja", "Ji",        // 20 Uttara Ashadha
        "Khi", "Khu", "Khe", "Kho",      // 21 Shravana
        "Ga", "Gi", "Gu", "Ge",          // 22 Dhanishta
        "Go", "Sa", "Si", "Su",          // 23 Shatabhisha
        "Se", "So", "Da", "Di",          // 24 Purva Bhadrapada
        "Du", "Tha", "Jha", "Da",        // 25 Uttara Bhadrapada
        "De", "Do", "Cha", "Chi",        // 26 Revati
    ];

    const GANA_BY_NAK: [&str; 27] = [
        "Deva", "Manushya", "Rakshasa", "Manushya", "Deva", "Manushya", "Deva", "Deva", "Rakshasa",
        "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Deva", "Rakshasa", "Deva", "Rakshasa",
        "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Rakshasa", "Manushya", "Manushya", "Deva",
    ];
    const YONI_BY_NAK: [&str; 27] = [
        "Ashwa (Horse)", "Gaja (Elephant)", "Mesha (Sheep)", "Sarpa (Serpent)", "Sarpa (Serpent)",
        "Shwana (Dog)", "Marjara (Cat)", "Mesha (Sheep)", "Marjara (Cat)", "Mushaka (Rat)",
        "Mushaka (Rat)", "Gau (Cow)", "Mahisha (Buffalo)", "Vyaghra (Tiger)", "Mahisha (Buffalo)",
        "Vyaghra (Tiger)", "Mriga (Deer)", "Mriga (Deer)", "Shwana (Dog)", "Vanara (Monkey)",
        "Nakula (Mongoose)", "Vanara (Monkey)", "Simha (Lion)", "Ashwa (Horse)", "Simha (Lion)",
        "Gau (Cow)", "Gaja (Elephant)",
    ];
    const NADI_BY_NAK: [&str; 27] = [
        "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya",
        "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi",
        "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya",
    ];

    let mr = moon.rashi % 12;
    let varna = match mr {
        3 | 7 | 11 => "Brahmin",
        0 | 4 | 8 => "Kshatriya",
        1 | 5 | 9 => "Vaishya",
        _ => "Shudra",
    };
    let vashya = match mr {
        0 | 1 => "Chatushpada (Quadruped)",
        2 | 5 | 6 | 10 => "Manava (Human)",
        3 | 11 => "Jalachara (Aquatic)",
        4 => "Vanachara (Wild)",
        7 => "Keeta (Insect)",
        8 => if moon.degree_in_rashi < 15.0 { "Manava (Human)" } else { "Chatushpada (Quadruped)" },
        _ => if moon.degree_in_rashi < 15.0 { "Chatushpada (Quadruped)" } else { "Jalachara (Aquatic)" },
    };
    let tatva = match mr % 4 {
        0 => "Agni (Fire)",
        1 => "Prithvi (Earth)",
        2 => "Vayu (Air)",
        _ => "Jala (Water)",
    };
    let paya_rashi = match moon.house {
        1 | 6 | 11 => "Swarna (Gold)",
        2 | 5 | 9 => "Rajata (Silver)",
        3 | 7 | 10 => "Tamra (Copper)",
        _ => "Loha (Iron)",
    };
    // Classical Nakshatra Paya (Gold: Revati, Ashwini, Bharani | Silver: Krittika..Pushya, Swati..Shatabhisha | etc.)
    let paya_nakshatra = match nak {
        0 | 1 | 26 => "Swarna (Gold)",
        2 | 3 | 4 | 5 | 6 | 7 | 14 | 15 | 16 | 17 | 22 | 23 => "Rajata (Silver)",
        8 | 9 | 10 | 11 | 12 | 13 => "Tamra (Copper)",
        _ => "Loha (Iron)",
    };

    let nak_span = 360.0 / 27.0;
    let moon_speed = moon.speed.abs().max(10.0);
    let bhayat_ghatis = ((moon.longitude % nak_span) / moon_speed) * 60.0;
    let bhabhog_ghatis = (nak_span / moon_speed) * 60.0;

    let lagna_lord = PLANET_NAMES[RASHI_LORD_IDX[lagna.rashi % 12]];
    let rashi_lord = PLANET_NAMES[RASHI_LORD_IDX[mr]];

    let avakahada = AvakahadaChakra {
        lagna_lord: format!("{} ({})", lagna.rashi_name.split(' ').next().unwrap_or(""), lagna_lord),
        rashi_lord: format!("{} ({})", moon.rashi_name.split(' ').next().unwrap_or(""), rashi_lord),
        nakshatra_pada: format!("{}-{}", moon.nakshatra_name, moon.pada),
        nakshatra_lord: moon.nakshatra_lord.clone(),
        gana: GANA_BY_NAK[nak].to_string(),
        yoni: YONI_BY_NAK[nak].to_string(),
        nadi: NADI_BY_NAK[nak].to_string(),
        varna: varna.to_string(),
        vashya: vashya.to_string(),
        tatva: tatva.to_string(),
        paya_rashi: paya_rashi.to_string(),
        paya_nakshatra: paya_nakshatra.to_string(),
        namakshar: NAMAKSHAR[pada_108].to_string(),
        bhayat: format_ghati_pal_vipal(bhayat_ghatis),
        bhabhog: format_ghati_pal_vipal(bhabhog_ghatis),
    };

    // Classical 12-Rashi Ghatak Chakra (Muhurta Chintamani / North Indian standard)
    let (g_masa, g_tithi, g_vara, g_nak, g_yoga, g_karana, g_prahara, g_lagna) = match mr {
        0 => ("Kartika", "1, 6, 11 (Nanda)", "Sunday", "Magha", "Vishkumbha", "Bava", "1", "Mesha (Aries)"),
        1 => ("Margashirsha", "5, 10, 15 (Purna)", "Saturday", "Hasta", "Vyaghata", "Balava", "2", "Vrishabha (Taurus)"),
        2 => ("Ashadha", "2, 7, 12 (Bhadra)", "Monday", "Swati", "Shoola", "Kaulava", "3", "Simha (Leo)"),
        3 => ("Pausha", "2, 7, 12 (Bhadra)", "Wednesday", "Anuradha", "Dhriti", "Taitila", "4", "Tula (Libra)"),
        4 => ("Jyeshtha", "3, 8, 13 (Jaya)", "Saturday", "Mula", "Atiganda", "Gara", "1", "Makara (Capricorn)"),
        5 => ("Bhadrapada", "5, 10, 15 (Purna)", "Saturday", "Shravana", "Vaidhriti", "Vanija", "1", "Vrishabha (Taurus)"),
        6 => ("Magha", "4, 9, 14 (Rikta)", "Thursday", "Shatabhisha", "Sukarma", "Taitila", "4", "Meena (Pisces)"),
        7 => ("Ashwin", "1, 6, 11 (Nanda)", "Friday", "Revati", "Vajra", "Bava", "1", "Vrishchika (Scorpio)"),
        8 => ("Shravana", "3, 8, 13 (Jaya)", "Friday", "Ashwini", "Parigha", "Vishti", "2", "Karka (Cancer)"),
        9 => ("Vaishakha", "4, 9, 14 (Rikta)", "Tuesday", "Rohini", "Siddha", "Balava", "3", "Kumbha (Aquarius)"),
        10 => ("Chaitra", "3, 8, 13 (Jaya)", "Thursday", "Ardra", "Vyatipata", "Gara", "4", "Dhanu (Sagittarius)"),
        _ => ("Phalguna", "5, 10, 15 (Purna)", "Friday", "Ashlesha", "Harshana", "Vishti", "3", "Kanya (Virgo)"),
    };

    let _ = panchanga; // reserved for future Muhurta cross-check flags
    let ghatak = GhatakChakra {
        rashi: moon.rashi_name.clone(),
        masa: g_masa.to_string(),
        tithi: g_tithi.to_string(),
        vara: g_vara.to_string(),
        nakshatra: g_nak.to_string(),
        yoga: g_yoga.to_string(),
        karana: g_karana.to_string(),
        prahara: g_prahara.to_string(),
        lagna: g_lagna.to_string(),
    };

    const TARA_NAMES: [(&str, bool); 9] = [
        ("Janma", true),
        ("Sampat", true),
        ("Vipat", false),
        ("Kshema", true),
        ("Pratyari", false),
        ("Sadhaka", true),
        ("Vadha (Naidhana)", false),
        ("Mitra", true),
        ("Ati-Mitra", true),
    ];
    let tara = (0..9)
        .map(|t| {
            let (t_name, fav) = TARA_NAMES[t];
            TaraChakraRow {
                tara_number: (t + 1) as u8,
                tara_name: t_name.to_string(),
                favorable: fav,
                nakshatras: vec![
                    NAKSHATRA_NAMES[(nak + t) % 27].to_string(),
                    NAKSHATRA_NAMES[(nak + t + 9) % 27].to_string(),
                    NAKSHATRA_NAMES[(nak + t + 18) % 27].to_string(),
                ],
            }
        })
        .collect();

    ClassicalChakras {
        avakahada,
        ghatak,
        tara,
    }
}
