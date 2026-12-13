use crate::constants::*;
use crate::models::{AshtakavargaResult, AshtakavargaTable, PlanetPosition, ShadbalaEntry};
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

pub fn compute_ashtakavarga(lagna: &PlanetPosition, planets: &[PlanetPosition]) -> AshtakavargaResult {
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
        for (ref_idx, &ref_rashi) in refs.iter().enumerate() {
            for &h in rules[ref_idx] {
                let target = (ref_rashi + h - 1) % 12;
                bindus[target] += 1;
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
        });
    }

    let sav_total: u16 = sav.iter().sum();
    AshtakavargaResult { bav, sav, sav_total }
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
