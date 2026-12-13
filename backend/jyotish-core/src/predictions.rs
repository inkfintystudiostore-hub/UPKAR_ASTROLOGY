use chrono::{Datelike, Duration, NaiveDate};
use swisseph::{Body, CalcFlags, CalendarType};

use crate::constants::*;
use crate::ephemeris::*;
use crate::models::*;
use crate::strengths::compute_ashtakavarga;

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

/// Fast O(1) lookup of active (Mahadasha, Antardasha) at any NaiveDate
fn active_vimshottari_at(birth_date: NaiveDate, moon_lon: f64, target: NaiveDate) -> (String, String) {
    let nak_span = 360.0 / 27.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let start_idx = nak_idx % 9;
    let balance = 1.0 - ((moon_lon % nak_span) / nak_span);

    let elapsed_yrs = ((target - birth_date).num_days() as f64 / DAYS_PER_YEAR).max(0.0);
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

fn dasha_lord_theme(lord: &str) -> (&'static str, i32) {
    match lord {
        "Jupiter" => ("expansion, wisdom, growth & auspicious fortune", 14),
        "Venus" => ("harmony, comforts, creativity, relationships & prosperity", 12),
        "Mercury" => ("intellect, communication, business & skill mastery", 10),
        "Moon" => ("emotional clarity, public connection & domestic flow", 8),
        "Sun" => ("authority, visibility, vitality & leadership", 8),
        "Mars" => ("courage, bold action, ambition & energy", 5),
        "Saturn" => ("discipline, karmic consolidation, patience & steady work", 2),
        "Rahu" => ("unconventional breakthroughs, ambition & sudden shifts", 3),
        "Ketu" => ("detachment, spiritual insight & inner recalibration", 1),
        _ => ("steady progress", 5),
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
    let av = compute_ashtakavarga(&natal_lagna, &natal_planets);
    let natal_moon = &natal_planets[1];
    let birth_date = NaiveDate::from_ymd_opt(b.year, b.month, b.day)
        .unwrap_or_else(|| NaiveDate::from_ymd_opt(2000, 1, 1).unwrap());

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
            (c_night_start + ((k - 12) * 8 / 12)) % 7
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
    let (focus_md, focus_ad) = active_vimshottari_at(birth_date, natal_moon.longitude, focus_date);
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
        let (md, ad) = active_vimshottari_at(birth_date, natal_moon.longitude, d);
        let (md_theme, md_bonus) = dasha_lord_theme(&md);

        let mut score: i32 = 52 + md_bonus / 2;
        score += if tara_good { 14 } else { -12 };
        score += if chandra_good { 14 } else { -8 };
        if h_from_moon == 8 { score -= 14; } // Chandrashtama
        if sav_b >= 30 { score += 8; } else if sav_b <= 24 { score -= 6; }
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
            format!("Strong momentum in work & finances under {md}/{ad} dasha; favorable for key decisions.")
        } else if h_from_moon == 8 {
            "Chandrashtama active: stick to routine tasks, double-check details, and avoid impulsive commitments.".to_string()
        } else {
            format!("Steady operational day ({md_theme}); focus on completion rather than risky leaps.")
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
            rahu_kaal: if offset == 0 {
                day_panchanga.rahu_kaal.clone()
            } else {
                "Check day panchanga".to_string()
            },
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
        let mid_date = NaiveDate::from_ymd_opt(req.target_year, m, 15).unwrap();
        let jd = swisseph::date::julday(req.target_year, m as i32, 15, 12.0, CalendarType::Gregorian);
        let sun_r = ((normalize_deg(eph.calc_ut(jd, Body::Sun, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;
        let jup_r = ((normalize_deg(eph.calc_ut(jd, Body::Jupiter, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;
        let sat_r = ((normalize_deg(eph.calc_ut(jd, Body::Saturn, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;

        let sun_h = ((sun_r + 12 - natal_moon.rashi) % 12) + 1;
        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;

        let (md, ad) = active_vimshottari_at(birth_date, natal_moon.longitude, mid_date);
        let (md_theme, md_bonus) = dasha_lord_theme(&md);
        let (_, ad_bonus) = dasha_lord_theme(&ad);

        let mut sc: i32 = 50 + md_bonus + ad_bonus / 2;
        if matches!(sun_h, 3 | 6 | 10 | 11) { sc += 10; } else if matches!(sun_h, 4 | 8 | 12) { sc -= 6; }
        if matches!(jup_h, 2 | 5 | 7 | 9 | 11) { sc += 12; } else if matches!(jup_h, 6 | 8 | 12) { sc -= 6; }
        if matches!(sat_h, 3 | 6 | 11) { sc += 10; } else if matches!(sat_h, 12 | 1 | 2 | 8) { sc -= 10; }
        if av.sav[sun_r] >= 30 { sc += 5; }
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
            "Running {md}–{ad} dasha ({md_theme}). Sun transits house {sun_h} ({}), Jupiter in house {jup_h} ({}), Saturn in house {sat_h} ({}). {}",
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

        let jup_r = ((normalize_deg(eph.calc_ut(jd, Body::Jupiter, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;
        let sat_r = ((normalize_deg(eph.calc_ut(jd, Body::Saturn, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;
        let rahu_r = ((normalize_deg(eph.calc_ut(jd, Body::MeanNode, CalcFlags::SIDEREAL).unwrap().data[0]) / 30.0).floor() as usize) % 12;

        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;
        let muntha_r = (natal_lagna.rashi + age as usize) % 12;
        let muntha_h = ((muntha_r + 12 - natal_lagna.rashi) % 12) + 1;

        let (md, ad) = active_vimshottari_at(birth_date, natal_moon.longitude, sample_date);
        let (md_theme, md_bonus) = dasha_lord_theme(&md);
        let (_, ad_bonus) = dasha_lord_theme(&ad);

        let sade_sati = matches!(sat_h, 12 | 1 | 2);
        let jup_fav = matches!(jup_h, 2 | 5 | 7 | 9 | 11);
        let sat_fav = matches!(sat_h, 3 | 6 | 11);
        let muntha_fav = matches!(muntha_h, 1 | 2 | 3 | 5 | 9 | 10 | 11);

        let mut sc: i32 = 50 + md_bonus + ad_bonus / 2;
        if jup_fav { sc += 14; } else if matches!(jup_h, 6 | 8 | 12) { sc -= 6; }
        if sat_fav { sc += 12; } else if sade_sati { sc -= 12; } else if sat_h == 8 { sc -= 10; }
        if muntha_fav { sc += 6; } else if matches!(muntha_h, 6 | 8 | 12) { sc -= 6; }
        if av.sav[jup_r] >= 30 { sc += 4; }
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
            "Age {age} ({yr}): {md} Mahadasha / {ad} Antardasha brings {md_theme}. Jupiter in house {jup_h} ({}) & Saturn in house {sat_h} ({}) from Moon; Muntha in {}. {}",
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
        });
    }

    let _ = day_lagna;
    Ok(PredictionResponse {
        person_name: b.name.clone(),
        focus_date: focus_date.format("%Y-%m-%d").to_string(),
        active_dasha: format!("{focus_md} / {focus_ad}"),
        panchanga: day_panchanga,
        hourly,
        daily_week,
        monthly,
        hundred_year,
    })
}
