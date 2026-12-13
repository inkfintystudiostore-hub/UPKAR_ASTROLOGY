use chrono::{Datelike, Duration, NaiveDate};
use swisseph::{Body, CalcFlags, CalendarType};

use crate::constants::*;
use crate::ephemeris::*;
use crate::models::*;
use crate::strengths::{compute_ashtakavarga, compute_shadbala};

const VIM_LORDS: [(&str, f64); 9] = [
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

const DAYS_PER_YEAR: f64 = 365.2425;

/// Fast O(1) lookup of active (Mahadasha, Antardasha) at exact Julian Day UT
fn active_vimshottari_at_jd(birth_jd: f64, moon_lon: f64, target_jd: f64) -> (String, String) {
    let nak_span = 360.0 / 27.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let start_idx = nak_idx % 9;
    let balance = 1.0 - ((moon_lon % nak_span) / nak_span);

    let elapsed_yrs = ((target_jd - birth_jd) / DAYS_PER_YEAR).max(0.0);
    // Offset from theoretical start of 1st MD
    let first_full = VIM_LORDS[start_idx].1;
    let offset_in_cycle = (elapsed_yrs + first_full * (1.0 - balance)) % 120.0;

    let mut acc = 0.0;
    for step in 0..9 {
        let idx = (start_idx + step) % 9;
        let (md_lord, md_yrs) = VIM_LORDS[idx];
        if offset_in_cycle < acc + md_yrs || step == 8 {
            let in_md = (offset_in_cycle - acc).max(0.0);
            let mut ad_acc = 0.0;
            for ad_step in 0..9 {
                let ad_idx = (idx + ad_step) % 9;
                let (ad_lord, ad_base) = VIM_LORDS[ad_idx];
                let ad_yrs = md_yrs * ad_base / 120.0;
                if in_md < ad_acc + ad_yrs || ad_step == 8 {
                    return (md_lord.to_string(), ad_lord.to_string());
                }
                ad_acc += ad_yrs;
            }
            return (md_lord.to_string(), md_lord.to_string());
        }
        acc += md_yrs;
    }
    ("Sun".to_string(), "Sun".to_string())
}

fn dasha_lord_theme(lord: &str) -> &'static str {
    match lord {
        "Jupiter" => "expansion, wisdom, growth & auspicious fortune",
        "Venus" => "harmony, comforts, creativity, relationships & prosperity",
        "Mercury" => "intellect, communication, business & skill mastery",
        "Moon" => "emotional clarity, public connection & domestic flow",
        "Sun" => "authority, visibility, vitality & leadership",
        "Mars" => "courage, bold action, ambition & energy",
        "Saturn" => "discipline, karmic consolidation, patience & steady work",
        "Rahu" => "unconventional breakthroughs, ambition & sudden shifts",
        "Ketu" => "detachment, spiritual insight & inner recalibration",
        _ => "steady progress",
    }
}

/// Lagna-specific Parashara scoring for a dasha lord:
/// combines Yogakaraka / Kendra-Trikona / Dusthana lordship, natal house placement,
/// dignity, vargottama/combust state, and Shadbala ratio.
pub(crate) fn natal_dasha_lord_score(
    lord: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
) -> (i32, String) {
    let Some(p_idx) = PLANET_NAMES.iter().position(|&n| n == lord) else {
        return (0, String::new());
    };
    let p = &planets[p_idx];

    // Rahu/Ketu act largely through their sign dispositor + own placement
    let eval_idx = if p_idx >= 7 {
        RASHI_LORD_IDX[p.rashi]
    } else {
        p_idx
    };

    let owned_houses: Vec<usize> = (0..12)
        .filter(|&h| RASHI_LORD_IDX[(lagna_rashi + h) % 12] == eval_idx)
        .map(|h| h + 1)
        .collect();

    let owns_lagna = owned_houses.contains(&1);
    let owns_trikona = owned_houses.iter().any(|&h| matches!(h, 5 | 9));
    let owns_kendra = owned_houses.iter().any(|&h| matches!(h, 4 | 7 | 10));
    let owns_dhana = owned_houses.iter().any(|&h| matches!(h, 2 | 11));
    let owns_dusthana = owned_houses.iter().any(|&h| matches!(h, 6 | 8 | 12));

    let (mut score, role_tag) = if owns_kendra && owns_trikona {
        (14, "Yogakaraka".to_string())
    } else if owns_lagna {
        (11, "Lagna Lord".to_string())
    } else if owns_trikona {
        (9, "Trikona Lord".to_string())
    } else if owns_kendra && !owns_dusthana {
        (5, "Kendra Lord".to_string())
    } else if owns_dhana && !owns_dusthana {
        (5, "Dhana/Labha Lord".to_string())
    } else if owns_dusthana {
        (-6, "Dusthana Lord".to_string())
    } else {
        (2, "Functional Neutral".to_string())
    };

    if p_idx >= 7 {
        // Nodes inherit ~70% of dispositor's functional nature
        score = (score * 7) / 10;
    }

    // Natal house placement of the dasha lord itself
    match p.house {
        1 | 5 | 9 | 10 | 11 => score += 3,
        4 | 7 | 2 => score += 1,
        6 | 8 | 12 => score -= 4,
        _ => {}
    }

    // Natal dignity, Vargottama & Combustion
    score += match p.dignity.as_str() {
        "Exalted" | "Moolatrikona" => 5,
        "Own Sign" => 4,
        "Friend" => 2,
        "Enemy" => -2,
        "Debilitated" => -5,
        _ => 0,
    };
    if p.vargottama {
        score += 2;
    }
    if p.combust {
        score -= 3;
    }

    // Shadbala strength ratio
    if let Some(sb) = shadbala.get(eval_idx) {
        if sb.ratio >= 1.2 {
            score += 3;
        } else if sb.ratio >= 1.0 {
            score += 1;
        } else if sb.ratio < 0.85 {
            score -= 3;
        }
    }

    let tag = if p_idx >= 7 {
        format!("Node via {} ({role_tag})", PLANET_NAMES[eval_idx])
    } else {
        role_tag
    };
    (score.clamp(-14, 22), tag)
}

/// Mutual angular relationship between Mahadasha and Antardasha lords
fn md_ad_relation_score(md: &str, ad: &str, planets: &[PlanetPosition]) -> i32 {
    let mp = planets.iter().find(|p| p.name == md);
    let ap = planets.iter().find(|p| p.name == ad);
    let (Some(m), Some(a)) = (mp, ap) else {
        return 0;
    };
    let dist = ((a.rashi + 12 - m.rashi) % 12) + 1;
    match dist {
        1 | 5 | 9 => 4,  // Conjunction / Navapanchama
        4 | 7 | 10 => 2, // Kendra
        3 | 11 => 1,     // Upachaya
        6 | 8 => -5,     // Shadashtaka
        _ => -3,         // 2/12 Dwirdwadasha
    }
}

fn jupiter_aspects_rashi(jup_rashi: usize, target_rashi: usize) -> bool {
    let h = ((target_rashi + 12 - jup_rashi) % 12) + 1;
    matches!(h, 1 | 5 | 7 | 9)
}

fn saturn_aspects_rashi(sat_rashi: usize, target_rashi: usize) -> bool {
    let h = ((target_rashi + 12 - sat_rashi) % 12) + 1;
    matches!(h, 1 | 3 | 7 | 10)
}

fn planet_activates_houses(
    lord: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    target_houses: &[usize],
) -> bool {
    let Some(p_idx) = PLANET_NAMES.iter().position(|&n| n == lord) else {
        return false;
    };
    let p = &planets[p_idx];
    if target_houses.contains(&p.house) {
        return true;
    }
    let eval_idx = if p_idx >= 7 {
        RASHI_LORD_IDX[p.rashi]
    } else {
        p_idx
    };
    target_houses
        .iter()
        .any(|&h| RASHI_LORD_IDX[(lagna_rashi + h - 1) % 12] == eval_idx)
}

/// Bifurcate any time window into 6 distinct life domains (Career, Wealth, Love, Health, Home, Spiritual)
#[allow(clippy::too_many_arguments)]
fn compute_domain_scores(
    base_score: i32,
    md: &str,
    ad: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
    av: &AshtakavargaResult,
    jup_r: usize,
    sat_r: usize,
    sade_sati: bool,
    sat_h_from_moon: usize,
) -> DomainScores {
    let score_domain = |primary_house: usize,
                        support_houses: &[usize],
                        karaka_idx: usize,
                        health_mode: bool|
     -> u8 {
        let mut sc = base_score;
        let house_rashi = (lagna_rashi + primary_house - 1) % 12;
        let lord_idx = RASHI_LORD_IDX[house_rashi];
        let lord_p = &planets[lord_idx];

        // 1. Natal strength of primary house lord & karaka
        match lord_p.dignity.as_str() {
            "Exalted" | "Moolatrikona" | "Own Sign" => sc += 6,
            "Friend" => sc += 2,
            "Debilitated" => sc -= 6,
            "Enemy" => sc -= 3,
            _ => {}
        }
        if let Some(sb) = shadbala.get(lord_idx) {
            if sb.ratio >= 1.15 {
                sc += 3;
            } else if sb.ratio < 0.85 {
                sc -= 3;
            }
        }
        if let Some(kp) = planets.get(karaka_idx) {
            if matches!(kp.dignity.as_str(), "Exalted" | "Moolatrikona" | "Own Sign") {
                sc += 3;
            } else if kp.dignity == "Debilitated" {
                sc -= 4;
            }
        }

        // 2. Dasha activation of domain houses
        if planet_activates_houses(md, lagna_rashi, planets, support_houses) {
            sc += 9;
        }
        if planet_activates_houses(ad, lagna_rashi, planets, support_houses) {
            sc += 6;
        }

        // 3. Transit Jupiter / Saturn aspecting primary house + SAV strength
        if jupiter_aspects_rashi(jup_r, house_rashi) {
            sc += 7;
        }
        if saturn_aspects_rashi(sat_r, house_rashi) {
            if health_mode {
                sc -= 5;
            } else if primary_house == 10 || primary_house == 11 {
                sc += 4; // Saturn builds career & long-term gains
            } else {
                sc -= 3;
            }
        }
        if av.sav[house_rashi] >= 30 {
            sc += 4;
        } else if av.sav[house_rashi] <= 24 {
            sc -= 4;
        }

        // 4. Health-specific stress checks (6/8/12 dasha, Sade Sati, Ashtama Shani)
        if health_mode {
            if planet_activates_houses(md, lagna_rashi, planets, &[6, 8, 12]) {
                sc -= 8;
            }
            if planet_activates_houses(ad, lagna_rashi, planets, &[6, 8, 12]) {
                sc -= 5;
            }
            if sade_sati {
                sc -= 6;
            }
            if sat_h_from_moon == 8 {
                sc -= 7;
            }
        }

        sc.clamp(18, 98) as u8
    };

    let career = score_domain(10, &[10, 6, 11, 1], 0, false);
    let wealth = score_domain(2, &[2, 11, 5, 9], 4, false);
    let love = score_domain(7, &[7, 5, 11], 5, false);
    let health = score_domain(1, &[1, 5, 9], 0, true);
    let home = score_domain(4, &[4, 2, 11], 1, false);
    let spiritual = score_domain(9, &[9, 12, 5], 4, false);

    let pairs = [
        ("Career & Status", career),
        ("Wealth & Finance", wealth),
        ("Love & Marriage", love),
        ("Health & Vitality", health),
        ("Home & Property", home),
        ("Spiritual & Travel", spiritual),
    ];
    let best_domain = pairs
        .iter()
        .max_by_key(|(_, v)| *v)
        .map(|(n, _)| (*n).to_string())
        .unwrap_or_default();
    let caution_domain = pairs
        .iter()
        .min_by_key(|(_, v)| *v)
        .map(|(n, _)| (*n).to_string())
        .unwrap_or_default();

    DomainScores {
        career,
        wealth,
        love,
        health,
        home,
        spiritual,
        best_domain,
        caution_domain,
    }
}

fn hora_guidance(lord: &str) -> (&'static str, &'static str, i32) {
    match lord {
        "Jupiter" => ("Peak Auspicious", "Best hour for major decisions, finance, learning, signings & blessings.", 22),
        "Venus" => ("Favorable", "Ideal for relationships, art, negotiations, purchases & creative work.", 18),
        "Mercury" => ("Productive", "Strong for writing, coding, meetings, trade, travel & analysis.", 16),
        "Moon" => ("Gentle / Flowing", "Good for family talks, hospitality, wellness & public outreach.", 12),
        "Sun" => ("Authoritative", "Suitable for leadership, government/official work & bold pitches.", 10),
        "Mars" => ("High Energy", "Good for physical effort, tackling hard tasks; avoid arguments.", 2),
        "Saturn" => ("Slow / Cautious", "Best for routine discipline, cleanup & patience; delay risky launches.", -6),
        _ => ("Neutral", "Proceed steadily.", 5),
    }
}

pub fn compute_predictions(req: &PredictionRequest) -> Result<PredictionResponse, String> {
    let b = &req.birth_data;
    let eph = make_ephemeris(&b.ayanamsha)?;
    let natal_jd = birth_to_jd_ut(b);
    let (natal_lagna, natal_planets, _) =
        compute_positions(&eph, natal_jd, b.latitude, b.longitude, &b.node_type)?;
    let (natal_sr, natal_ss) =
        compute_sunrise_sunset(&eph, natal_jd, b.tz_offset, b.latitude, b.longitude, b.altitude);
    let natal_shadbala = compute_shadbala(&natal_lagna, &natal_planets, natal_jd, natal_sr, natal_ss);
    let av = compute_ashtakavarga(&natal_lagna, &natal_planets);
    let natal_moon = &natal_planets[1];

    let focus_date = NaiveDate::from_ymd_opt(req.target_year, req.target_month, req.target_day)
        .unwrap_or_else(|| NaiveDate::from_ymd_opt(2026, 1, 1).unwrap());

    // -----------------------------------------------------------------------
    // 1. HOURLY PREDICTIONS (24 hours for focus_date)
    // -----------------------------------------------------------------------
    let noon_ut = 12.0 - b.tz_offset;
    let day_jd = swisseph::date::julday(
        req.target_year,
        req.target_month as i32,
        req.target_day as i32,
        noon_ut,
        CalendarType::Gregorian,
    );
    let (sr_jd, ss_jd) = compute_sunrise_sunset(&eph, day_jd, b.tz_offset, b.latitude, b.longitude, b.altitude);
    let (day_lagna, day_planets, ayanamsa) =
        compute_positions(&eph, day_jd, b.latitude, b.longitude, &b.node_type)?;
    let day_panchanga = compute_panchanga(
        day_jd,
        b.tz_offset,
        sr_jd,
        ss_jd,
        day_planets[0].longitude,
        day_planets[1].longitude,
        ayanamsa,
        req.target_year,
    );

    let local_jd = day_jd + b.tz_offset / 24.0;
    let wd = ((local_jd + 1.5).floor() as i64).rem_euclid(7) as usize;
    let chaldean = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];
    let hora_start = [0, 3, 6, 2, 5, 1, 4][wd];
    let day_hora = (ss_jd - sr_jd) / 12.0;
    let night_hora = (sr_jd + 1.0 - ss_jd) / 12.0;

    let chog_cycle = [
        ("Udveg", false),
        ("Char", true),
        ("Labh", true),
        ("Amrit", true),
        ("Kaal", false),
        ("Shubh", true),
        ("Rog", false),
    ];
    let c_day_start = [0, 3, 6, 2, 5, 1, 4][wd];
    let c_night_start = [5, 1, 4, 0, 3, 6, 2][wd];

    let mut hourly = Vec::with_capacity(24);
    for k in 0..24 {
        let is_day = k < 12;
        let (h_start, h_end) = if is_day {
            (sr_jd + k as f64 * day_hora, sr_jd + (k + 1) as f64 * day_hora)
        } else {
            let nk = (k - 12) as f64;
            (ss_jd + nk * night_hora, ss_jd + (nk + 1.0) * night_hora)
        };
        let lord = chaldean[(hora_start + k) % 7];
        let c_idx = if is_day {
            (c_day_start + (k * 8 / 12)) % 7
        } else {
            // Night Choghadiya steps by +5 mod 7 (-2 mod 7)
            (c_night_start + 5 * ((k - 12) * 8 / 12)) % 7
        };
        let (chog_name, chog_good) = chog_cycle[c_idx];
        let (quality_label, advice, h_bonus) = hora_guidance(lord);
        let score = (58 + h_bonus + if chog_good { 12 } else { -12 }).clamp(15, 98) as u8;

        hourly.push(HourlyPrediction {
            hour_num: (k + 1) as u8,
            time_window: format!(
                "{} – {}",
                &jd_to_local_hms(h_start, b.tz_offset)[..5],
                &jd_to_local_hms(h_end, b.tz_offset)[..5]
            ),
            is_day,
            hora_lord: lord.to_string(),
            choghadiya: chog_name.to_string(),
            score,
            rating: quality_label.to_string(),
            prediction: format!("{advice} ({chog_name} Choghadiya)."),
        });
    }

    // -----------------------------------------------------------------------
    // 2. DAILY PREDICTIONS (Focus day + 7-day rolling forecast)
    // -----------------------------------------------------------------------
    let (focus_md, focus_ad) = active_vimshottari_at_jd(natal_jd, natal_moon.longitude, day_jd);
    let mut daily_week = Vec::with_capacity(7);

    for offset in 0..7i64 {
        let d = focus_date + Duration::days(offset);
        let jd = swisseph::date::julday(
            d.year(),
            d.month() as i32,
            d.day() as i32,
            noon_ut,
            CalendarType::Gregorian,
        );
        let moon_res = eph
            .calc_ut(jd, Body::Moon, CalcFlags::SIDEREAL)
            .map_err(|e| format!("Daily moon err: {e:?}"))?;
        let sun_res = eph
            .calc_ut(jd, Body::Sun, CalcFlags::SIDEREAL)
            .map_err(|e| format!("Daily sun err: {e:?}"))?;
        let m_lon = normalize_deg(moon_res.data[0]);
        let s_lon = normalize_deg(sun_res.data[0]);
        let m_rashi = (m_lon / 30.0).floor() as usize % 12;
        let m_nak = (m_lon / (360.0 / 27.0)).floor() as usize % 27;
        let h_from_moon = ((m_rashi + 12 - natal_moon.rashi) % 12) + 1;
        let tara_idx = ((m_nak + 27 - natal_moon.nakshatra) % 27) % 9;
        let tara_good = matches!(tara_idx, 1 | 3 | 5 | 7 | 8);
        let chandra_good = matches!(h_from_moon, 1 | 3 | 6 | 7 | 10 | 11);
        let sav_b = av.sav[m_rashi];
        let moon_bav = av.bav[1].bindus[m_rashi];
        let (md, ad) = active_vimshottari_at_jd(natal_jd, natal_moon.longitude, jd);
        let md_theme = dasha_lord_theme(&md);
        let (md_bonus, md_role) = natal_dasha_lord_score(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (ad_bonus, _) = natal_dasha_lord_score(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let rel_bonus = md_ad_relation_score(&md, &ad, &natal_planets);

        let mut score: i32 = 50 + md_bonus / 2 + ad_bonus / 4 + rel_bonus / 2;
        score += if tara_good { 13 } else { -11 };
        score += if chandra_good { 12 } else { -7 };
        if h_from_moon == 8 { score -= 14; } // Chandrashtama
        if sav_b >= 30 { score += 6; } else if sav_b <= 24 { score -= 5; }
        if moon_bav >= 5 { score += 5; } else if moon_bav <= 2 { score -= 5; }
        let score = score.clamp(18, 97) as u8;

        let tithi_num = (normalize_deg(m_lon - s_lon) / 12.0).floor() as usize % 30;
        let tithi_label = if tithi_num < 15 {
            format!("Shukla {}", TITHI_NAMES[tithi_num])
        } else if tithi_num == 29 {
            "Amavasya".to_string()
        } else {
            format!("Krishna {}", TITHI_NAMES[tithi_num - 15])
        };

        let career = if score >= 70 {
            format!("Strong momentum in work & finances under {md} ({md_role}) / {ad} dasha (Moon BAV {moon_bav}/8); favorable for key decisions.")
        } else if h_from_moon == 8 {
            "Chandrashtama active: stick to routine tasks, double-check details, and avoid impulsive commitments.".to_string()
        } else {
            format!("Steady operational day under {md} ({md_role}: {md_theme}); focus on completion rather than risky leaps.")
        };

        let relationships = if matches!(h_from_moon, 1 | 5 | 7 | 11) {
            "Warm, cooperative energy with family, partners, and close allies.".to_string()
        } else if matches!(h_from_moon, 4 | 8 | 12) {
            "Keep conversations gentle and avoid overreacting to minor misunderstandings.".to_string()
        } else {
            "Balanced interpersonal flow; clear communication brings smooth results.".to_string()
        };

        let health = if score >= 65 {
            "Good vitality and mental clarity; maintain regular hydration and rest.".to_string()
        } else {
            "Moderate energy; prioritize sleep, light food, and short mindful breaks.".to_string()
        };

        let (d_sr, d_ss) = if offset == 0 {
            (sr_jd, ss_jd)
        } else {
            compute_sunrise_sunset(&eph, jd, b.tz_offset, b.latitude, b.longitude, b.altitude)
        };
        let d_wd = (((jd + b.tz_offset / 24.0) + 1.5).floor() as i64).rem_euclid(7) as usize;
        let d_rahu_seg = [8, 2, 7, 5, 6, 4, 3][d_wd] - 1;
        let d_seg = (d_ss - d_sr).max(0.1) / 8.0;
        let d_rahu_kaal = format!(
            "{} - {}",
            &jd_to_local_hms(d_sr + d_rahu_seg as f64 * d_seg, b.tz_offset)[..5],
            &jd_to_local_hms(d_sr + (d_rahu_seg + 1) as f64 * d_seg, b.tz_offset)[..5]
        );

        daily_week.push(DailyPrediction {
            date: d.format("%Y-%m-%d").to_string(),
            weekday: d.format("%A").to_string(),
            tithi: tithi_label,
            moon_nakshatra: NAKSHATRA_NAMES[m_nak].to_string(),
            moon_rashi: RASHI_NAMES[m_rashi].to_string(),
            moon_house: h_from_moon,
            sav_bindus: sav_b,
            active_dasha: format!("{md} / {ad}"),
            score,
            summary: if score >= 75 {
                "Highly Auspicious Day"
            } else if score >= 58 {
                "Favorable & Productive"
            } else if score >= 42 {
                "Mixed — Stay Measured"
            } else {
                "Cautious Day — Avoid Risks"
            }
            .to_string(),
            career,
            relationships,
            health,
            rahu_kaal: d_rahu_kaal,
        });
    }

    // -----------------------------------------------------------------------
    // 3. MONTHLY PREDICTIONS (All 12 months of req.target_year)
    // -----------------------------------------------------------------------
    let month_names = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ];
    let mut monthly = Vec::with_capacity(12);
    for m in 1..=12u32 {
        let _mid_date = NaiveDate::from_ymd_opt(req.target_year, m, 15)
            .ok_or_else(|| format!("Invalid target year {}", req.target_year))?;
        let jd = swisseph::date::julday(req.target_year, m as i32, 15, noon_ut, CalendarType::Gregorian);
        let sun_lon_m = eph
            .calc_ut(jd, Body::Sun, CalcFlags::SIDEREAL)
            .map_err(|e| format!("Monthly sun err: {e:?}"))?
            .data[0];
        let jup_lon_m = eph
            .calc_ut(jd, Body::Jupiter, CalcFlags::SIDEREAL)
            .map_err(|e| format!("Monthly jupiter err: {e:?}"))?
            .data[0];
        let sat_lon_m = eph
            .calc_ut(jd, Body::Saturn, CalcFlags::SIDEREAL)
            .map_err(|e| format!("Monthly saturn err: {e:?}"))?
            .data[0];
        let sun_r = ((normalize_deg(sun_lon_m) / 30.0).floor() as usize) % 12;
        let jup_r = ((normalize_deg(jup_lon_m) / 30.0).floor() as usize) % 12;
        let sat_r = ((normalize_deg(sat_lon_m) / 30.0).floor() as usize) % 12;

        let sun_h = ((sun_r + 12 - natal_moon.rashi) % 12) + 1;
        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;

        let (md, ad) = active_vimshottari_at_jd(natal_jd, natal_moon.longitude, jd);
        let md_theme = dasha_lord_theme(&md);
        let (md_bonus, md_role) = natal_dasha_lord_score(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (ad_bonus, _) = natal_dasha_lord_score(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let rel_bonus = md_ad_relation_score(&md, &ad, &natal_planets);

        let sun_bav = av.bav[0].bindus[sun_r];
        let jup_bav = av.bav[4].bindus[jup_r];
        let sat_bav = av.bav[6].bindus[sat_r];

        let mut sc: i32 = 48 + md_bonus + ad_bonus / 2 + rel_bonus;
        if matches!(sun_h, 3 | 6 | 10 | 11) { sc += 8; } else if matches!(sun_h, 4 | 8 | 12) { sc -= 5; }
        if matches!(jup_h, 2 | 5 | 7 | 9 | 11) { sc += 10; } else if matches!(jup_h, 6 | 8 | 12) { sc -= 5; }
        if matches!(sat_h, 3 | 6 | 11) { sc += 8; } else if matches!(sat_h, 12 | 1 | 2 | 8) { sc -= 8; }
        if sun_bav >= 5 { sc += 4; } else if sun_bav <= 2 { sc -= 4; }
        if jup_bav >= 5 { sc += 5; } else if jup_bav <= 2 { sc -= 4; }
        if sat_bav >= 5 { sc += 4; } else if sat_bav <= 2 { sc -= 4; }
        if av.sav[sun_r] >= 30 { sc += 3; }
        let score = sc.clamp(22, 98) as u8;

        let rating = if score >= 76 {
            "Peak Month"
        } else if score >= 62 {
            "Favorable"
        } else if score >= 46 {
            "Balanced"
        } else {
            "Testing / Reflective"
        };

        let outlook = format!(
            "Running {md} ({md_role}) – {ad} dasha ({md_theme}). Sun in H{sun_h} ({}, BAV {sun_bav}), Jupiter in H{jup_h} ({}, BAV {jup_bav}), Saturn in H{sat_h} ({}, BAV {sat_bav}). {}",
            RASHI_SHORT[sun_r],
            RASHI_SHORT[jup_r],
            RASHI_SHORT[sat_r],
            if score >= 70 {
                "Strong period for career progress, financial gains, and starting important initiatives."
            } else if matches!(sat_h, 12 | 1 | 2) {
                "Sade Sati influence asks for disciplined execution, patience, and structured planning."
            } else {
                "Steady month — consolidate gains, nurture key relationships, and stay consistent."
            }
        );

        let domains = compute_domain_scores(
            score as i32,
            &md,
            &ad,
            natal_lagna.rashi,
            &natal_planets,
            &natal_shadbala,
            &av,
            jup_r,
            sat_r,
            matches!(sat_h, 12 | 1 | 2),
            sat_h,
        );

        monthly.push(MonthlyPrediction {
            month: m,
            month_name: format!("{} {}", month_names[(m - 1) as usize], req.target_year),
            active_dasha: format!("{md} / {ad}"),
            sun_house: sun_h,
            jupiter_house: jup_h,
            saturn_house: sat_h,
            score,
            rating: rating.to_string(),
            outlook,
            domains,
        });
    }

    // -----------------------------------------------------------------------
    // 4. 100-YEAR LIFE CHART (Age 0..100 from birth year!)
    // -----------------------------------------------------------------------
    let mut hundred_year = Vec::with_capacity(101);
    for age in 0..=100i32 {
        let yr = b.year + age;
        let sample_date = NaiveDate::from_ymd_opt(yr, b.month.min(12), b.day.min(28))
            .unwrap_or_else(|| NaiveDate::from_ymd_opt(yr, 6, 15).unwrap());
        let jd = swisseph::date::julday(yr, sample_date.month() as i32, sample_date.day() as i32, 12.0, CalendarType::Gregorian);

        let node_body = if b.node_type == "True" {
            Body::TrueNode
        } else {
            Body::MeanNode
        };
        let jup_lon_y = eph
            .calc_ut(jd, Body::Jupiter, CalcFlags::SIDEREAL)
            .map_err(|e| format!("100yr jupiter err: {e:?}"))?
            .data[0];
        let sat_lon_y = eph
            .calc_ut(jd, Body::Saturn, CalcFlags::SIDEREAL)
            .map_err(|e| format!("100yr saturn err: {e:?}"))?
            .data[0];
        let rahu_lon_y = eph
            .calc_ut(jd, node_body, CalcFlags::SIDEREAL)
            .map_err(|e| format!("100yr rahu err: {e:?}"))?
            .data[0];
        let jup_r = ((normalize_deg(jup_lon_y) / 30.0).floor() as usize) % 12;
        let sat_r = ((normalize_deg(sat_lon_y) / 30.0).floor() as usize) % 12;
        let rahu_r = ((normalize_deg(rahu_lon_y) / 30.0).floor() as usize) % 12;

        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;
        let muntha_r = (natal_lagna.rashi + age as usize) % 12;
        let muntha_h = ((muntha_r + 12 - natal_lagna.rashi) % 12) + 1;

        let (md, ad) = active_vimshottari_at_jd(natal_jd, natal_moon.longitude, jd);
        let md_theme = dasha_lord_theme(&md);
        let (md_bonus, md_role) = natal_dasha_lord_score(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (ad_bonus, _) = natal_dasha_lord_score(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let rel_bonus = md_ad_relation_score(&md, &ad, &natal_planets);

        let sade_sati = matches!(sat_h, 12 | 1 | 2);
        let jup_fav = matches!(jup_h, 2 | 5 | 7 | 9 | 11);
        let sat_fav = matches!(sat_h, 3 | 6 | 11);
        let muntha_fav = matches!(muntha_h, 1 | 2 | 3 | 5 | 9 | 10 | 11);
        let jup_bav = av.bav[4].bindus[jup_r];
        let sat_bav = av.bav[6].bindus[sat_r];

        let mut sc: i32 = 48 + md_bonus + ad_bonus / 2 + rel_bonus;
        if jup_fav { sc += 11; } else if matches!(jup_h, 6 | 8 | 12) { sc -= 5; }
        if sat_fav { sc += 9; } else if sade_sati { sc -= 10; } else if sat_h == 8 { sc -= 8; }
        if muntha_fav { sc += 5; } else if matches!(muntha_h, 6 | 8 | 12) { sc -= 5; }
        if jup_bav >= 5 { sc += 5; } else if jup_bav <= 2 { sc -= 4; }
        if sat_bav >= 5 { sc += 4; } else if sat_bav <= 2 { sc -= 4; }
        if av.sav[jup_r] >= 30 { sc += 3; }
        let score = sc.clamp(20, 99) as u8;

        let mut milestones = Vec::new();
        if sade_sati {
            milestones.push(match sat_h {
                12 => "Sade Sati (Rising)",
                1 => "Sade Sati (Peak)",
                _ => "Sade Sati (Setting)",
            }.to_string());
        } else if sat_h == 8 {
            milestones.push("Ashtama Shani".to_string());
        }
        if jup_r == natal_planets[4].rashi && age > 0 {
            milestones.push("Jupiter Return".to_string());
        }
        if sat_r == natal_planets[6].rashi && age > 0 {
            milestones.push("Saturn Return".to_string());
        }
        if rahu_r == natal_planets[7].rashi && age > 0 {
            milestones.push("Rahu Return".to_string());
        }

        let phase_label = if score >= 80 {
            "Golden Peak Year"
        } else if score >= 66 {
            "Strong Growth Year"
        } else if score >= 50 {
            "Steady / Building Year"
        } else {
            "Karmic / Testing Year"
        };

        let summary = format!(
            "Age {age} ({yr}): {md} ({md_role}) / {ad} dasha brings {md_theme}. Jupiter in H{jup_h} ({}, BAV {jup_bav}) & Saturn in H{sat_h} ({}, BAV {sat_bav}) from Moon; Muntha in {}. {}",
            RASHI_SHORT[jup_r],
            RASHI_SHORT[sat_r],
            RASHI_SHORT[muntha_r],
            if !milestones.is_empty() {
                format!("Key cycle: {}.", milestones.join(", "))
            } else if score >= 75 {
                "Excellent window for major milestones, career elevation, and prosperity.".to_string()
            } else {
                "Focus on steady foundations and aligned long-term choices.".to_string()
            }
        );

        let domains = compute_domain_scores(
            score as i32,
            &md,
            &ad,
            natal_lagna.rashi,
            &natal_planets,
            &natal_shadbala,
            &av,
            jup_r,
            sat_r,
            sade_sati,
            sat_h,
        );

        hundred_year.push(YearlyLifeEntry {
            age,
            year: yr,
            mahadasha: md,
            antardasha: ad,
            jupiter_rashi: RASHI_SHORT[jup_r].to_string(),
            jupiter_house: jup_h,
            saturn_rashi: RASHI_SHORT[sat_r].to_string(),
            saturn_house: sat_h,
            muntha_rashi: RASHI_SHORT[muntha_r].to_string(),
            sade_sati,
            milestones,
            score,
            phase_label: phase_label.to_string(),
            summary,
            domains,
        });
    }

    // -----------------------------------------------------------------------
    // 5. MONTHLY ACTION HEATMAP (Every day of req.target_year / req.target_month)
    // -----------------------------------------------------------------------
    let first_of_month = NaiveDate::from_ymd_opt(req.target_year, req.target_month, 1)
        .unwrap_or(focus_date);
    let next_month_first = if req.target_month == 12 {
        NaiveDate::from_ymd_opt(req.target_year + 1, 1, 1)
    } else {
        NaiveDate::from_ymd_opt(req.target_year, req.target_month + 1, 1)
    }
    .unwrap_or(first_of_month + Duration::days(30));
    let days_in_month = (next_month_first - first_of_month).num_days().clamp(28, 31) as u32;

    let tara_short = [
        "Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "P. Mitra",
    ];
    let mut month_calendar = Vec::with_capacity(days_in_month as usize);
    for day_num in 1..=days_in_month {
        let d = NaiveDate::from_ymd_opt(req.target_year, req.target_month, day_num).unwrap();
        let jd = swisseph::date::julday(
            d.year(),
            d.month() as i32,
            d.day() as i32,
            noon_ut,
            CalendarType::Gregorian,
        );
        let m_lon = normalize_deg(
            eph.calc_ut(jd, Body::Moon, CalcFlags::SIDEREAL)
                .map_err(|e| format!("Cal moon err: {e:?}"))?
                .data[0],
        );
        let s_lon = normalize_deg(
            eph.calc_ut(jd, Body::Sun, CalcFlags::SIDEREAL)
                .map_err(|e| format!("Cal sun err: {e:?}"))?
                .data[0],
        );
        let m_rashi = (m_lon / 30.0).floor() as usize % 12;
        let m_nak = (m_lon / (360.0 / 27.0)).floor() as usize % 27;
        let h_from_moon = ((m_rashi + 12 - natal_moon.rashi) % 12) + 1;
        let tara_idx = ((m_nak + 27 - natal_moon.nakshatra) % 27) % 9;
        let tara_good = matches!(tara_idx, 1 | 3 | 5 | 7 | 8);
        let chandra_good = matches!(h_from_moon, 1 | 3 | 6 | 7 | 10 | 11);
        let chandrashtama = h_from_moon == 8;
        let moon_bav = av.bav[1].bindus[m_rashi];
        let sav_b = av.sav[m_rashi];

        let (md, ad) = active_vimshottari_at_jd(natal_jd, natal_moon.longitude, jd);
        let (md_bonus, _) = natal_dasha_lord_score(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (ad_bonus, _) = natal_dasha_lord_score(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala);

        let mut sc: i32 = 50 + md_bonus / 2 + ad_bonus / 4;
        sc += if tara_good { 13 } else { -11 };
        sc += if chandra_good { 12 } else { -7 };
        if chandrashtama { sc -= 14; }
        if sav_b >= 30 { sc += 5; } else if sav_b <= 24 { sc -= 5; }
        if moon_bav >= 5 { sc += 5; } else if moon_bav <= 2 { sc -= 5; }
        let score = sc.clamp(16, 98) as u8;

        let tier = if score >= 70 {
            "Peak"
        } else if score >= 48 {
            "Steady"
        } else {
            "Caution"
        };

        let tithi_num = (normalize_deg(m_lon - s_lon) / 12.0).floor() as usize % 30;
        let tithi_label = if tithi_num < 15 {
            format!("S-{}", TITHI_NAMES[tithi_num])
        } else if tithi_num == 29 {
            "Amavasya".to_string()
        } else {
            format!("K-{}", TITHI_NAMES[tithi_num - 15])
        };

        let best_for = if chandrashtama {
            "Avoid major launches; routine & rest"
        } else if score >= 76 {
            "Launches, signings, investments & key talks"
        } else if score >= 65 {
            "Career progress, travel & meetings"
        } else if score >= 50 {
            "Steady execution & planning"
        } else {
            "Caution — double-check details"
        };

        month_calendar.push(CalendarDayScore {
            date: d.format("%Y-%m-%d").to_string(),
            day: day_num,
            weekday: d.format("%a").to_string(),
            score,
            tier: tier.to_string(),
            moon_house: h_from_moon,
            tara_name: tara_short[tara_idx].to_string(),
            chandrashtama,
            tithi: tithi_label,
            best_for: best_for.to_string(),
        });
    }

    // -----------------------------------------------------------------------
    // 6. EXACT TURNING POINTS (Next 15 Years: MD/AD Switches + Sade Sati Shifts)
    // -----------------------------------------------------------------------
    let all_dashas = crate::dashas::compute_all_dashas(b, &natal_lagna, &natal_planets);
    let vim_mahas = &all_dashas[0].mahadashas;
    let horizon_jd = day_jd + 15.0 * DAYS_PER_YEAR;

    // Flatten (md_lord, ad_lord, start_jd, start_date, is_md_change)
    let mut flat_ads: Vec<(String, String, f64, String, bool)> = Vec::new();
    for md in vim_mahas {
        for (ai, ad) in md.sub_periods.iter().enumerate() {
            flat_ads.push((
                md.lord.clone(),
                ad.lord.clone(),
                ad.start_jd,
                ad.start_date.clone(),
                ai == 0,
            ));
        }
    }

    let combo_score = |md_l: &str, ad_l: &str| -> u8 {
        let (mb, _) = natal_dasha_lord_score(md_l, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (ab, _) = natal_dasha_lord_score(ad_l, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let rel = md_ad_relation_score(md_l, ad_l, &natal_planets);
        (54 + mb + ab / 2 + rel).clamp(20, 98) as u8
    };

    let mut turning_points: Vec<TurningPoint> = Vec::new();
    for i in 1..flat_ads.len() {
        let (ref md_now, ref ad_now, s_jd, ref s_date, is_md_switch) = flat_ads[i];
        if s_jd < day_jd - 30.0 || s_jd > horizon_jd {
            continue;
        }
        let (ref md_prev, ref ad_prev, _, _, _) = flat_ads[i - 1];
        let before_sc = combo_score(md_prev, ad_prev);
        let after_sc = combo_score(md_now, ad_now);
        let diff = after_sc as i32 - before_sc as i32;

        let impact = if diff >= 8 {
            "Upswing"
        } else if diff <= -8 {
            "Caution Shift"
        } else {
            "Pivot"
        };

        let (_, new_role) = natal_dasha_lord_score(ad_now, natal_lagna.rashi, &natal_planets, &natal_shadbala);
        let (_, md_role) = natal_dasha_lord_score(md_now, natal_lagna.rashi, &natal_planets, &natal_shadbala);

        let category = if is_md_switch {
            "Mahadasha Shift"
        } else {
            "Antardasha Shift"
        };
        let title = if is_md_switch {
            format!("Entering {md_now} Mahadasha ({md_role})")
        } else {
            format!("{md_now}–{ad_now} Antardasha ({new_role})")
        };
        let detail = format!(
            "Transitions from {md_prev}–{ad_prev} ({before_sc}/100) to {md_now}–{ad_now} ({after_sc}/100). Theme: {}.",
            dasha_lord_theme(if is_md_switch { md_now } else { ad_now })
        );

        turning_points.push(TurningPoint {
            date: s_date.clone(),
            category: category.to_string(),
            title,
            impact: impact.to_string(),
            before_score: before_sc,
            after_score: after_sc,
            detail,
        });
        if turning_points.len() >= 14 {
            break;
        }
    }

    // Add Sade Sati entry/exit transitions in next 15 years
    let start_yr = req.target_year;
    for w in hundred_year.windows(2) {
        if w[1].year < start_yr || w[1].year > start_yr + 15 {
            continue;
        }
        if !w[0].sade_sati && w[1].sade_sati {
            turning_points.push(TurningPoint {
                date: format!("{}-01-01", w[1].year),
                category: "Saturn Cycle".to_string(),
                title: "Sade Sati Begins".to_string(),
                impact: "Caution Shift".to_string(),
                before_score: w[0].score,
                after_score: w[1].score,
                detail: format!("Saturn enters 12th from natal Moon ({}) — 7.5-year discipline & restructuring cycle.", w[1].saturn_rashi),
            });
        } else if w[0].sade_sati && !w[1].sade_sati {
            turning_points.push(TurningPoint {
                date: format!("{}-01-01", w[1].year),
                category: "Saturn Cycle".to_string(),
                title: "Sade Sati Ends — Relief & Rise".to_string(),
                impact: "Upswing".to_string(),
                before_score: w[0].score,
                after_score: w[1].score,
                detail: format!("Saturn exits 2nd from natal Moon ({}) — pressure lifts and long-term rewards manifest.", w[1].saturn_rashi),
            });
        }
    }
    turning_points.sort_by(|a, b| a.date.cmp(&b.date));

    // -----------------------------------------------------------------------
    // 7. DOUBLE TRANSIT WINDOWS (Jupiter + Saturn activating key Lagna houses)
    // -----------------------------------------------------------------------
    let mut double_transits: Vec<DoubleTransitWindow> = Vec::new();
    for yr in start_yr..=(start_yr + 11) {
        let jd = swisseph::date::julday(yr, 6, 15, 12.0, CalendarType::Gregorian);
        let j_lon = normalize_deg(
            eph.calc_ut(jd, Body::Jupiter, CalcFlags::SIDEREAL)
                .map_err(|e| format!("DT jup err: {e:?}"))?
                .data[0],
        );
        let s_lon = normalize_deg(
            eph.calc_ut(jd, Body::Saturn, CalcFlags::SIDEREAL)
                .map_err(|e| format!("DT sat err: {e:?}"))?
                .data[0],
        );
        let j_r = (j_lon / 30.0).floor() as usize % 12;
        let s_r = (s_lon / 30.0).floor() as usize % 12;

        let mut activated = Vec::new();
        for h in 1..=12usize {
            let hr = (natal_lagna.rashi + h - 1) % 12;
            if jupiter_aspects_rashi(j_r, hr) && saturn_aspects_rashi(s_r, hr) {
                activated.push(h);
            }
        }
        if !activated.is_empty() {
            let mut themes = Vec::new();
            if activated.contains(&10) { themes.push("Career Breakthrough (H10)"); }
            if activated.contains(&7) { themes.push("Marriage / Partnership (H7)"); }
            if activated.contains(&11) { themes.push("Major Gains (H11)"); }
            if activated.contains(&4) { themes.push("Home / Property (H4)"); }
            if activated.contains(&5) { themes.push("Children / Creativity (H5)"); }
            if activated.contains(&9) { themes.push("Fortune / Long Travel (H9)"); }
            if activated.contains(&1) { themes.push("Personal Milestone (H1)"); }
            if themes.is_empty() {
                themes.push("Karmic / Structural Activation");
            }
            double_transits.push(DoubleTransitWindow {
                year: yr,
                houses_activated: activated,
                theme: themes.join(" · "),
                jupiter_rashi: RASHI_SHORT[j_r].to_string(),
                saturn_rashi: RASHI_SHORT[s_r].to_string(),
            });
        }
    }

    // Current focus month domain snapshot
    let current_domains = monthly
        .get((req.target_month.saturating_sub(1) as usize).min(11))
        .map(|m| m.domains.clone())
        .unwrap_or_else(|| DomainScores {
            career: 60,
            wealth: 60,
            love: 60,
            health: 60,
            home: 60,
            spiritual: 60,
            best_domain: "Career & Status".into(),
            caution_domain: "Health & Vitality".into(),
        });

    let _ = day_lagna;
    Ok(PredictionResponse {
        person_name: b.name.clone(),
        focus_date: focus_date.format("%Y-%m-%d").to_string(),
        active_dasha: format!("{focus_md} / {focus_ad}"),
        panchanga: day_panchanga,
        current_domains,
        hourly,
        daily_week,
        monthly,
        hundred_year,
        month_calendar,
        turning_points,
        double_transits,
    })
}
