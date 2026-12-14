use chrono::NaiveDate;
use swisseph::{Body, CalcFlags, CalendarType};

use crate::constants::*;
use crate::dashas::compute_mudda_dasha;
use crate::ephemeris::*;
use crate::models::*;
use crate::strengths::compute_ashtakavarga_with_options;
use crate::vargas::build_all_vargas;

/// Classical Gochara favorable houses from natal Moon & their Vedha (obstruction) houses
fn gochara_rules(p_idx: usize) -> &'static [(usize, usize)] {
    match p_idx {
        // Sun: (favorable house, vedha house)
        0 => &[(3, 9), (6, 12), (10, 4), (11, 5)],
        // Moon
        1 => &[(1, 5), (3, 9), (6, 12), (7, 2), (10, 4), (11, 8)],
        // Mars
        2 => &[(3, 12), (6, 9), (11, 5)],
        // Mercury
        3 => &[(2, 5), (4, 3), (6, 9), (8, 1), (10, 8), (11, 12)],
        // Jupiter
        4 => &[(2, 12), (5, 4), (7, 3), (9, 10), (11, 8)],
        // Venus
        5 => &[(1, 8), (2, 7), (3, 1), (4, 10), (5, 9), (8, 5), (9, 11), (11, 3), (12, 6)],
        // Saturn
        6 => &[(3, 12), (6, 9), (11, 5)],
        // Rahu / Ketu (treated like Saturn)
        _ => &[(3, 12), (6, 9), (11, 5)],
    }
}

pub fn compute_transit_and_muhurta(req: &TransitRequest) -> Result<TransitAndMuhurtaResponse, String> {
    let sayan = is_sayan(&req.birth_data.ayanamsha);

    // Natal chart
    let natal_jd = birth_to_jd_ut(&req.birth_data);
    let natal_eph = make_ephemeris_for_jd(&req.birth_data.ayanamsha, natal_jd)?;
    let (natal_lagna, natal_planets, _) = compute_positions_mode(
        &natal_eph,
        natal_jd,
        req.birth_data.latitude,
        req.birth_data.longitude,
        &req.birth_data.node_type,
        sayan,
    )?;
    let av = compute_ashtakavarga_with_options(&natal_lagna, &natal_planets, req.birth_data.sav_include_lagna);
    let natal_moon = &natal_planets[1];

    // Transit moment
    let ut_hrs = req.hour as f64 + req.minute as f64 / 60.0 - req.tz_offset;
    let t_jd = swisseph::date::julday(req.year, req.month as i32, req.day as i32, ut_hrs, CalendarType::Gregorian);
    let eph = make_ephemeris_for_jd(&req.birth_data.ayanamsha, t_jd)?;
    let (t_lagna, t_planets, ayanamsa) =
        compute_positions_mode(&eph, t_jd, req.latitude, req.longitude, &req.birth_data.node_type, sayan)?;
    let (sr_jd, ss_jd) = compute_sunrise_sunset_mode(
        &eph,
        t_jd,
        req.tz_offset,
        req.latitude,
        req.longitude,
        0.0,
        &req.birth_data.sunrise_mode,
    );
    let panchanga = compute_panchanga_with_masa_mode(
        t_jd,
        req.tz_offset,
        sr_jd,
        ss_jd,
        t_planets[0].longitude,
        t_planets[1].longitude,
        ayanamsa,
        req.year,
        &req.birth_data.masa_mode,
    );

    // Transit houses from natal Moon
    let t_houses_from_moon: Vec<usize> = t_planets
        .iter()
        .map(|p| ((p.rashi + 12 - natal_moon.rashi) % 12) + 1)
        .collect();

    let mut transit_planets = Vec::with_capacity(9);
    for (i, tp) in t_planets.iter().enumerate() {
        let h_lagna = ((tp.rashi + 12 - natal_lagna.rashi) % 12) + 1;
        let h_moon = t_houses_from_moon[i];
        let rules = gochara_rules(i);
        let mut favorable = false;
        let mut vedha_blocked = false;
        let mut vedha_by = None;

        for &(fav_h, vedha_h) in rules {
            if h_moon == fav_h {
                favorable = true;
                // Check if another planet is in vedha_h (Sun-Saturn and Moon-Mercury exceptions)
                for (j, &other_h) in t_houses_from_moon.iter().enumerate() {
                    if i == j {
                        continue;
                    }
                    let exempt = (i == 0 && j == 6) || (i == 6 && j == 0) || (i == 1 && j == 3) || (i == 3 && j == 1);
                    if !exempt && other_h == vedha_h {
                        vedha_blocked = true;
                        vedha_by = Some(t_planets[j].name.clone());
                        break;
                    }
                }
            }
        }

        let bav_b = if i < 7 { av.bav[i].bindus[tp.rashi] } else { 0 };
        let sav_b = av.sav[tp.rashi];

        // Classical 3°45' Kakshya lord & Prastarashtakavarga bindu check
        // Order: Sat(6), Jup(4), Mar(2), Sun(0), Ven(5), Mer(3), Moo(1), Lagna(7)
        const KAKSHYA_NAMES: [&str; 8] = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon", "Lagna"];
        const KAKSHYA_CONTRIB_IDX: [usize; 8] = [6, 4, 2, 0, 5, 3, 1, 7];
        let k_idx = ((tp.degree_in_rashi / 3.75).floor() as usize).min(7);
        let kakshya_lord = KAKSHYA_NAMES[k_idx].to_string();
        let kakshya_bindu = if i < 7 {
            av.bav[i].prastara[KAKSHYA_CONTRIB_IDX[k_idx]][tp.rashi] == 1
        } else {
            false
        };

        let note = if favorable && !vedha_blocked {
            format!("Favorable Gochara in house {h_moon} from Moon")
        } else if favorable && vedha_blocked {
            format!("Favorable house {h_moon}, obstructed (Vedha) by {}", vedha_by.as_deref().unwrap_or("planet"))
        } else {
            format!("Challenging/neutral transit in house {h_moon} from Moon")
        };

        transit_planets.push(TransitPlanet {
            id: tp.id.clone(),
            name: tp.name.clone(),
            abbr: tp.abbr.clone(),
            rashi: tp.rashi,
            rashi_name: tp.rashi_name.clone(),
            degree_in_rashi: tp.degree_in_rashi,
            dms: tp.dms.clone(),
            nakshatra_name: tp.nakshatra_name.clone(),
            retrograde: tp.retrograde,
            house_from_lagna: h_lagna,
            house_from_moon: h_moon,
            bav_bindus: bav_b,
            sav_bindus: sav_b,
            favorable,
            vedha_blocked,
            vedha_by,
            note,
            kakshya_lord,
            kakshya_bindu,
        });
    }

    // Sade Sati status (Saturn in 12th, 1st, 2nd from natal Moon)
    let sat_h = t_houses_from_moon[6];
    let sade_sati_status = match sat_h {
        12 => "Active — Rising Phase (12th from Natal Moon)".to_string(),
        1 => "Active — Peak Phase (Janma Shani, over Natal Moon)".to_string(),
        2 => "Active — Setting Phase (2nd from Natal Moon)".to_string(),
        4 => "Dhaiya (Ardhashtama Shani — 4th from Moon)".to_string(),
        8 => "Dhaiya (Ashtama Shani — 8th from Moon)".to_string(),
        _ => "Not Active".to_string(),
    };

    // Chandrashtama (Transit Moon in 8th from natal Moon)
    let chandra_h = t_houses_from_moon[1];
    let chandrashtama = chandra_h == 8;
    let chandra_bala_favorable = matches!(chandra_h, 1 | 3 | 6 | 7 | 10 | 11);

    // Tara Bala (count from natal Moon nakshatra to transit Moon nakshatra mod 9)
    let tara_idx = ((t_planets[1].nakshatra + 27 - natal_moon.nakshatra) % 27) % 9;
    let tara_names = [
        "Janma (Neutral/Caution)",
        "Sampat (Wealth — Good)",
        "Vipat (Danger — Avoid)",
        "Kshema (Wellbeing — Good)",
        "Pratyak (Obstacle — Avoid)",
        "Sadhana (Achievement — Good)",
        "Naidhana (Loss — Avoid)",
        "Mitra (Friendly — Good)",
        "Parama Mitra (Best — Good)",
    ];
    let tara_bala_favorable = matches!(tara_idx, 1 | 3 | 5 | 7 | 8);

    // Choghadiya (8 Day + 8 Night slots)
    let local_jd = t_jd + req.tz_offset / 24.0;
    let mut wd = ((local_jd + 1.5).floor() as i64).rem_euclid(7) as usize;
    if t_jd < sr_jd {
        wd = (wd + 6) % 7;
    }
    let chog_cycle = [
        ("Udveg", "Sun", false),
        ("Char", "Venus", true),
        ("Labh", "Mercury", true),
        ("Amrit", "Moon", true),
        ("Kaal", "Saturn", false),
        ("Shubh", "Jupiter", true),
        ("Rog", "Mars", false),
    ];
    let day_start = [0, 3, 6, 2, 5, 1, 4][wd];
    let night_start = [5, 1, 4, 0, 3, 6, 2][wd];
    let day_seg = (ss_jd - sr_jd) / 8.0;
    let night_seg = (sr_jd + 1.0 - ss_jd) / 8.0;

    let mut choghadiya = Vec::with_capacity(16);
    for k in 0..8 {
        let (name, ruler, ausp) = chog_cycle[(day_start + k) % 7];
        choghadiya.push(ChoghadiyaSlot {
            name: name.to_string(),
            ruler: ruler.to_string(),
            quality: name.to_string(),
            auspicious: ausp,
            start: jd_to_local_hms(sr_jd + k as f64 * day_seg, req.tz_offset)[..5].to_string(),
            end: jd_to_local_hms(sr_jd + (k + 1) as f64 * day_seg, req.tz_offset)[..5].to_string(),
            is_day: true,
        });
    }
    for k in 0..8 {
        // Night Choghadiya advances by 5th planet in Chaldean sequence (+5 mod 7, i.e. -2 mod 7)
        let (name, ruler, ausp) = chog_cycle[(night_start + 5 * k) % 7];
        choghadiya.push(ChoghadiyaSlot {
            name: name.to_string(),
            ruler: ruler.to_string(),
            quality: name.to_string(),
            auspicious: ausp,
            start: jd_to_local_hms(ss_jd + k as f64 * night_seg, req.tz_offset)[..5].to_string(),
            end: jd_to_local_hms(ss_jd + (k + 1) as f64 * night_seg, req.tz_offset)[..5].to_string(),
            is_day: false,
        });
    }

    // 24 Planetary Horas
    let chaldean = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];
    let hora_start = [0, 3, 6, 2, 5, 1, 4][wd];
    let day_hora = (ss_jd - sr_jd) / 12.0;
    let night_hora = (sr_jd + 1.0 - ss_jd) / 12.0;
    let mut horas = Vec::with_capacity(24);
    for k in 0..12 {
        horas.push(HoraSlot {
            hour_index: (k + 1) as u8,
            lord: chaldean[(hora_start + k) % 7].to_string(),
            start: jd_to_local_hms(sr_jd + k as f64 * day_hora, req.tz_offset)[..5].to_string(),
            end: jd_to_local_hms(sr_jd + (k + 1) as f64 * day_hora, req.tz_offset)[..5].to_string(),
            is_day: true,
        });
    }
    for k in 0..12 {
        horas.push(HoraSlot {
            hour_index: (k + 13) as u8,
            lord: chaldean[(hora_start + 12 + k) % 7].to_string(),
            start: jd_to_local_hms(ss_jd + k as f64 * night_hora, req.tz_offset)[..5].to_string(),
            end: jd_to_local_hms(ss_jd + (k + 1) as f64 * night_hora, req.tz_offset)[..5].to_string(),
            is_day: false,
        });
    }

    // Composite Muhurta score (0..100)
    let mut score: i32 = 50;
    if tara_bala_favorable { score += 20; } else { score -= 15; }
    if chandra_bala_favorable { score += 15; } else { score -= 10; }
    if chandrashtama { score -= 15; }
    if !matches!(panchanga.tithi_number, 4 | 9 | 14 | 19 | 24 | 29 | 30) {
        score += 10;
    }
    if panchanga.karana_name != "Vishti (Bhadra)" {
        score += 5;
    }
    let muhurta_score = score.clamp(5, 100) as u8;

    Ok(TransitAndMuhurtaResponse {
        transit_datetime: jd_to_local_datetime(t_jd, req.tz_offset),
        panchanga,
        transit_lagna_rashi: t_lagna.rashi,
        transit_planets,
        sade_sati_status,
        chandrashtama,
        tara_bala_name: tara_names[tara_idx].to_string(),
        tara_bala_favorable,
        chandra_bala_house: chandra_h,
        chandra_bala_favorable,
        muhurta_score,
        choghadiya,
        horas,
    })
}

/// Tajaka Varshaphala (Annual Solar Return chart)
pub fn compute_varshaphala(req: &VarshaphalaRequest) -> Result<VarshaphalaResponse, String> {
    let natal_jd = birth_to_jd_ut(&req.birth_data);
    let eph = make_ephemeris_for_jd(&req.birth_data.ayanamsha, natal_jd)?;
    let (natal_lagna, natal_planets, _) = compute_positions(
        &eph,
        natal_jd,
        req.birth_data.latitude,
        req.birth_data.longitude,
        &req.birth_data.node_type,
    )?;
    let target_sun_lon = natal_planets[0].longitude;
    let age = (req.target_year - req.birth_data.year).max(0);

    // Initial guess: natal_jd + age * sidereal year (365.256363)
    let mut jd = natal_jd + age as f64 * 365.256363;
    let v_eph = make_ephemeris_for_jd(&req.birth_data.ayanamsha, jd)?;
    let ay_offset = if is_lahiri_ayanamsha(&req.birth_data.ayanamsha) {
        aryabhatt_lahiri_ayanamsha_offset_deg(jd)
    } else {
        0.0
    };

    // Newton-Raphson refinement until Sun's sidereal longitude matches natal Sun within 1e-6 deg
    for _ in 0..12 {
        let res = v_eph
            .calc_ut(jd, Body::Sun, CalcFlags::SPEED | CalcFlags::SIDEREAL)
            .map_err(|e| format!("Solar return calc error: {e:?}"))?;
        let cur_lon = normalize_deg(res.data[0] - ay_offset);
        let speed = res.data[3].max(0.9);
        let mut diff = target_sun_lon - cur_lon;
        if diff > 180.0 {
            diff -= 360.0;
        }
        if diff < -180.0 {
            diff += 360.0;
        }
        if diff.abs() < 1e-6 {
            break;
        }
        jd += diff / speed;
    }

    let (v_lagna, mut v_planets, _) = compute_positions(
        &v_eph,
        jd,
        req.birth_data.latitude,
        req.birth_data.longitude,
        &req.birth_data.node_type,
    )?;
    apply_node_dignity(&mut v_planets, &req.birth_data.node_dignity_mode);

    // Muntha: moves 1 sign per year from Natal Lagna
    let muntha_rashi = (natal_lagna.rashi + age as usize) % 12;
    let muntha_house = ((muntha_rashi + 12 - v_lagna.rashi) % 12) + 1;
    let muntha_lord_idx = RASHI_LORD_IDX[muntha_rashi];
    let muntha_lord = PLANET_NAMES[muntha_lord_idx].to_string();

    // Classical Egyptian/Tajika Hadda (Terms) lord for (rashi, deg_in_rashi)
    // Planet indices: 2=Mars, 3=Mercury, 4=Jupiter, 5=Venus, 6=Saturn
    let hadda_lord = |rashi: usize, deg: f64| -> usize {
        let terms: [(f64, usize); 5] = match rashi {
            0 => [(6.0, 4), (12.0, 5), (20.0, 3), (25.0, 2), (30.0, 6)],   // Aries
            1 => [(8.0, 5), (14.0, 3), (22.0, 4), (27.0, 6), (30.0, 2)],   // Taurus
            2 => [(6.0, 3), (12.0, 4), (17.0, 5), (24.0, 2), (30.0, 6)],   // Gemini
            3 => [(7.0, 2), (13.0, 5), (19.0, 3), (26.0, 4), (30.0, 6)],   // Cancer
            4 => [(6.0, 4), (11.0, 5), (18.0, 6), (24.0, 3), (30.0, 2)],   // Leo
            5 => [(7.0, 3), (17.0, 5), (21.0, 4), (28.0, 2), (30.0, 6)],   // Virgo
            6 => [(6.0, 6), (14.0, 3), (21.0, 4), (28.0, 5), (30.0, 2)],   // Libra
            7 => [(7.0, 2), (11.0, 5), (19.0, 3), (24.0, 4), (30.0, 6)],   // Scorpio
            8 => [(12.0, 4), (17.0, 5), (21.0, 3), (26.0, 6), (30.0, 2)],  // Sagittarius
            9 => [(7.0, 3), (14.0, 4), (22.0, 5), (26.0, 6), (30.0, 2)],   // Capricorn
            10 => [(7.0, 3), (13.0, 5), (20.0, 4), (25.0, 2), (30.0, 6)],  // Aquarius
            _ => [(12.0, 5), (16.0, 4), (19.0, 3), (28.0, 2), (30.0, 6)],  // Pisces
        };
        for (limit, lord) in terms {
            if deg < limit {
                return lord;
            }
        }
        terms[4].1
    };

    let rel_score = |p_idx: usize, lord_idx: usize, max_pts: f64| -> f64 {
        if lord_idx == p_idx {
            max_pts
        } else {
            match NAISARGIKA_MAITRI[p_idx][lord_idx] {
                1 => max_pts * 0.75,
                0 => max_pts * 0.50,
                _ => max_pts * 0.25,
            }
        }
    };

    // Panchavargeeya Bala (Tajaka 5-fold strength: Kshetra 30, Uchcha 20, Hadda 15, Drekkana 10, Navamsha 5 -> /4 = 0..20)
    let mut pvb = Vec::with_capacity(7);
    for i in 0..7 {
        let p = &v_planets[i];
        let kshetra = rel_score(i, RASHI_LORD_IDX[p.rashi], 30.0);
        let debil = normalize_deg(EXALTATION_DEG[i] + 180.0);
        let mut d_deb = (p.longitude - debil).abs();
        if d_deb > 180.0 {
            d_deb = 360.0 - d_deb;
        }
        let uchcha = (d_deb / 180.0) * 20.0;
        let hadda = rel_score(i, hadda_lord(p.rashi, p.degree_in_rashi), 15.0);
        let drek_r = crate::vargas::varga_rashi(p.longitude, 3);
        let drekkana = rel_score(i, RASHI_LORD_IDX[drek_r], 10.0);
        let nav_r = crate::vargas::varga_rashi(p.longitude, 9);
        let navamsha = rel_score(i, RASHI_LORD_IDX[nav_r], 5.0);
        let total = ((kshetra + uchcha + hadda + drekkana + navamsha) / 4.0 * 10.0).round() / 10.0;
        pvb.push(PanchavargeeyaEntry {
            planet: PLANET_NAMES[i].to_string(),
            score: total,
        });
    }

    // Varsheshwara (Lord of the Year): strongest among the 5 Panchadhikaris that aspects Varsha Lagna
    let (sr_jd, ss_jd) = compute_sunrise_sunset_mode(
        &v_eph,
        jd,
        req.birth_data.tz_offset,
        req.birth_data.latitude,
        req.birth_data.longitude,
        req.birth_data.altitude,
        &req.birth_data.sunrise_mode,
    );
    let is_day = jd >= sr_jd && jd <= ss_jd;
    // Classical Tajika Nilakanthi Tri-rashi Pati table by Varsha Lagna sign
    let trirashi_pati = if is_day {
        [0, 5, 6, 5, 4, 1, 3, 2, 6, 2, 4, 1][v_lagna.rashi]
    } else {
        [4, 1, 3, 2, 0, 5, 6, 5, 6, 2, 4, 1][v_lagna.rashi]
    };
    let candidates = [
        muntha_lord_idx,
        RASHI_LORD_IDX[natal_lagna.rashi],
        RASHI_LORD_IDX[v_lagna.rashi],
        trirashi_pati,
        RASHI_LORD_IDX[v_planets[if is_day { 0 } else { 1 }].rashi],
    ];
    // Tajika aspects on Varsha Lagna: planets in houses 1, 3, 4, 5, 7, 9, 10, 11 (not 2, 6, 8, 12)
    let aspects_varsha_lagna = |idx: usize| -> bool {
        let h = ((v_planets[idx].rashi + 12 - v_lagna.rashi) % 12) + 1;
        matches!(h, 1 | 3 | 4 | 5 | 7 | 9 | 10 | 11)
    };
    let best_idx = candidates
        .iter()
        .copied()
        .filter(|&c| aspects_varsha_lagna(c))
        .max_by(|&a, &b| {
            pvb[a]
                .score
                .partial_cmp(&pvb[b].score)
                .unwrap_or(std::cmp::Ordering::Equal)
        })
        .or_else(|| {
            candidates.iter().copied().max_by(|&a, &b| {
                pvb[a]
                    .score
                    .partial_cmp(&pvb[b].score)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
        })
        .unwrap_or(muntha_lord_idx);
    let varsheshwara = PLANET_NAMES[best_idx].to_string();

    // Mudda Dasha for this solar return year (classical Tajika uses Natal Moon nakshatra)
    let local_jd = jd + req.birth_data.tz_offset / 24.0;
    let (sy, sm, sd, _) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let start_date = NaiveDate::from_ymd_opt(sy, sm as u32, sd as u32)
        .unwrap_or_else(|| NaiveDate::from_ymd_opt(req.target_year, 1, 1).unwrap());
    let mudda_dasha = compute_mudda_dasha(start_date, natal_planets[1].longitude);

    // Key Tajaka Sahams (A - B + Asc, with 30° adjustment if Asc not between B and A)
    let calc_saham = |a: f64, b: f64, asc: f64| -> f64 {
        let mut s = normalize_deg(a - b + asc);
        let d_ba = normalize_deg(a - b);
        let d_basc = normalize_deg(asc - b);
        if d_basc > d_ba {
            s = normalize_deg(s + 30.0);
        }
        s
    };

    let asc = v_lagna.longitude;
    let su = v_planets[0].longitude;
    let mo = v_planets[1].longitude;
    let ma = v_planets[2].longitude;
    let me = v_planets[3].longitude;
    let ju = v_planets[4].longitude;
    let ve = v_planets[5].longitude;
    let sa = v_planets[6].longitude;

    let raw_sahams = [
        ("Fortune / Merit", "Punya Saham", if is_day { calc_saham(mo, su, asc) } else { calc_saham(su, mo, asc) }),
        ("Knowledge", "Vidya Saham", if is_day { calc_saham(su, mo, asc) } else { calc_saham(mo, su, asc) }),
        ("Fame", "Yasha Saham", if is_day { calc_saham(ju, calc_saham(mo, su, asc), asc) } else { calc_saham(calc_saham(su, mo, asc), ju, asc) }),
        ("Marriage", "Vivaha Saham", calc_saham(ve, sa, asc)),
        ("Career / Action", "Karma Saham", if is_day { calc_saham(ma, me, asc) } else { calc_saham(me, ma, asc) }),
        ("Wealth", "Artha Saham", calc_saham(normalize_deg(asc + 30.0), v_planets[RASHI_LORD_IDX[(v_lagna.rashi + 1) % 12]].longitude, asc)),
        ("Progeny", "Putra Saham", calc_saham(ju, mo, asc)),
        ("Authority", "Rajya Saham", if is_day { calc_saham(sa, su, asc) } else { calc_saham(su, sa, asc) }),
    ];

    let sahams = raw_sahams
        .iter()
        .map(|&(name, sanskrit, lon)| {
            let r = (lon / 30.0).floor() as usize % 12;
            let deg = lon % 30.0;
            SahamEntry {
                name: name.to_string(),
                sanskrit: sanskrit.to_string(),
                rashi: r,
                rashi_name: RASHI_NAMES[r].to_string(),
                degree_in_rashi: deg,
                dms: format_dms(deg),
            }
        })
        .collect();

    let varga_d1 = build_all_vargas(&v_lagna, &v_planets).into_iter().next().unwrap();

    Ok(VarshaphalaResponse {
        target_year: req.target_year,
        age,
        solar_return_datetime: jd_to_local_datetime(jd, req.birth_data.tz_offset),
        lagna: v_lagna,
        planets: v_planets,
        muntha_rashi,
        muntha_rashi_name: RASHI_NAMES[muntha_rashi].to_string(),
        muntha_house,
        muntha_lord,
        varsheshwara,
        panchavargeeya_bala: pvb,
        mudda_dasha,
        sahams,
        varga_d1,
    })
}
