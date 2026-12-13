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
    let required_rupas = [6.5, 6.0, 5.0, 7.0, 6.5, 5.5, 5.0];
    let naisargika = [60.0, 51.43, 17.14, 25.71, 34.29, 42.86, 8.57];
    let is_day = jd_ut >= sunrise_jd && jd_ut <= sunset_jd;
    let sun_lon = planets[0].longitude;
    let moon_lon = planets[1].longitude;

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

    let mut out = Vec::with_capacity(7);

    for i in 0..7 {
        let p = &planets[i];

        // 1. Sthana Bala = Uchcha + Saptavargaja + Ojhayugma + Kendra + Drekkana
        let debil = normalize_deg(EXALTATION_DEG[i] + 180.0);
        let mut diff_debil = (p.longitude - debil).abs();
        if diff_debil > 180.0 {
            diff_debil = 360.0 - diff_debil;
        }
        let uchcha = diff_debil / 3.0; // 0..60

        let mut saptavargaja = 0.0;
        for d in [1, 2, 3, 7, 9, 12, 30] {
            let vr = varga_rashi(p.longitude, d);
            let dig = if d == 1 {
                planet_dignity(i, vr, p.degree_in_rashi)
            } else {
                varga_planet_dignity(i, vr)
            };
            saptavargaja += match dig.as_str() {
                "Moolatrikona" => 45.0,
                "Own Sign" | "Exalted" => 30.0,
                "Friend" => 15.0,
                "Neutral" => 10.0,
                "Enemy" => 4.0,
                _ => 2.0,
            };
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

        let sthana_bala = uchcha + saptavargaja + ojhayugma + kendra + drekkana;

        // 2. Dig Bala (Directional Strength): max 60 at peak house, 0 at opposite
        // Sun/Mars -> 10th, Moon/Venus -> 4th, Mercury/Jupiter -> 1st, Saturn -> 7th
        let peak_offset = match i {
            0 | 2 => 270.0, // 10th cusp approx Lagna + 270
            1 | 5 => 90.0,  // 4th cusp
            3 | 4 => 0.0,   // 1st cusp
            _ => 180.0,     // 7th cusp
        };
        let zero_pt = normalize_deg(lagna.longitude + peak_offset + 180.0);
        let mut d_dig = (p.longitude - zero_pt).abs();
        if d_dig > 180.0 {
            d_dig = 360.0 - d_dig;
        }
        let dig_bala = d_dig / 3.0;

        // 3. Kala Bala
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
        // Tribhaga Bala (BPHS): Jupiter always gets 60; one planet rules each 1/3rd of day or night (60 virupas)
        // Day thirds: 0=Mercury(3), 1=Sun(0), 2=Saturn(6); Night thirds: 0=Moon(1), 1=Venus(5), 2=Mars(2)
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
        let tribhaga = if i == 4 || i == tribhaga_ruler {
            60.0
        } else {
            0.0
        };
        // Ayana Bala approximation from tropical longitude (Uttarayana vs Dakshinayana)
        let decl_approx = 23.44 * p.tropical_longitude.to_radians().sin();
        let ayana = match i {
            0 | 2 | 4 | 5 => ((23.44 + decl_approx) / 46.88 * 60.0).clamp(0.0, 60.0),
            1 | 6 => ((23.44 - decl_approx) / 46.88 * 60.0).clamp(0.0, 60.0),
            _ => ((23.44 + decl_approx.abs()) / 46.88 * 60.0).clamp(0.0, 60.0),
        };
        let kala_bala = natonnata + paksha + tribhaga + ayana;

        // 4. Chesta Bala (Motional Strength)
        let chesta_bala = match i {
            0 => ayana, // Sun uses Ayana
            1 => shukla_paksha_bala, // Moon uses Paksha
            _ => {
                if p.retrograde {
                    60.0
                } else {
                    let mean_speeds = [0.9856, 13.176, 0.524, 1.383, 0.083, 1.2, 0.033];
                    let rel = (p.speed / mean_speeds[i]).clamp(0.0, 2.0);
                    (60.0 - (rel - 1.0).abs() * 30.0).clamp(15.0, 55.0)
                }
            }
        };

        // 5. Naisargika Bala
        let naisargika_bala = naisargika[i];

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
            // Special aspects (Mars 4/8, Jupiter 5/9, Saturn 3/10)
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
        let drik_bala = drik;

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
