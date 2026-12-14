use swisseph::{
    Body, CalcFlags, CalendarType, Ephemeris, EphemerisConfig, EphemerisSource, HouseSystem,
    RiseSetFlags, SiderealMode,
};

use crate::constants::*;
use crate::models::{
    BhavaChalitPlacement, BhavaChalitResult, BhavaCusp, BirthData, DivisionalChart,
    DivisionalPlacement, PanchangaInfo, PlanetPosition, SpecialLagna,
};

pub fn is_sayan(name: &str) -> bool {
    matches!(name, "Sayan" | "Sayana" | "Tropical")
}

pub fn ayanamsha_to_sidmode(name: &str) -> SiderealMode {
    match name {
        "TrueChitra" | "TrueCitra" => SiderealMode::TrueCitra,
        "Raman" => SiderealMode::Raman,
        "KP" | "Krishnamurti" => SiderealMode::Krishnamurti,
        "Yukteswar" | "Yukteshwar" => SiderealMode::Yukteshwar,
        "FaganBradley" => SiderealMode::FaganBradley,
        "PushyaPaksha" | "TruePushya" => SiderealMode::TruePushya,
        "Aryabhata" | "Aryabhatta" => SiderealMode::Aryabhata,
        "SuryaSiddhanta" => SiderealMode::Suryasiddhanta,
        _ => SiderealMode::Lahiri,
    }
}

pub fn is_lahiri_ayanamsha(name: &str) -> bool {
    !is_sayan(name) && matches!(ayanamsha_to_sidmode(name), SiderealMode::Lahiri)
}

fn is_lahiri_eph(eph: &Ephemeris) -> bool {
    eph.config().sidereal_mode == Some(SiderealMode::Lahiri)
}

/// Aryabhatt 6.0 uses Inddll32.dll (Swiss Ephemeris 1.50, 1998) Delta-T (TT - UT1) in days.
pub fn aryabhatt_se150_deltat_days(jd_ut: f64) -> f64 {
    const J2000: f64 = 2451545.0;
    let y = 2000.0 + (jd_ut - J2000) / 365.25;

    if y > 1999.0 {
        let u = y - 1902.0;
        let dt_secs = 0.00362 * u * u + 0.319 * u;
        return dt_secs / 86400.0;
    }

    if y >= 1620.0 {
        let table_val = |idx: usize| -> f64 {
            match idx {
                375 => 60.78, // Inddll32.dll DT[1995] = 6078 / 100
                377 => 63.00, // Inddll32.dll DT[1997]
                378 => 64.00, // Inddll32.dll DT[1998]
                379 => 65.00, // Inddll32.dll DT[1999]
                _ => (swisseph::deltat::data::DT[idx] * 100.0).round() / 100.0,
            }
        };
        let iy = ((y.floor() as i32) - 1620).clamp(0, 378) as usize;
        let frac = (y - (1620 + iy as i32) as f64).clamp(0.0, 1.0);
        let mut dt_secs = table_val(iy) + (table_val(iy + 1) - table_val(iy)) * frac;
        if y < 1955.0 {
            // SE 1.50 DE406 tidal acceleration (-25.8 vs -26.0)
            let d = y - 1955.0;
            dt_secs += (-0.000091) * (-25.8 - (-26.0)) * d * d;
        }
        return dt_secs / 86400.0;
    }

    // Fallback before 1620: Stephenson & Morrison 1984 / SE 1.50
    let b = 0.01 * (y - 2000.0);
    let dt_secs = if y >= 948.0 {
        (23.58 * b + 100.3) * b + 101.6
    } else {
        let b2 = b + 3.75;
        35.0 * b2 * b2 + 40.0
    };
    dt_secs / 86400.0
}

/// Difference between Aryabhatt 6.0's VB6 Lahiri Ayanamsha and modern Swiss Ephemeris Lahiri (degrees).
pub fn aryabhatt_lahiri_ayanamsha_offset_deg(jd_ut: f64) -> f64 {
    const J2000: f64 = 2451545.0;
    const Y2000_JAN1_UT: f64 = 2451544.5;
    let y = 2000.0 + (jd_ut - J2000) / 365.25;
    let arcsec = if jd_ut >= Y2000_JAN1_UT {
        // Verified on 2000, 2004, 2008, 2017, 2026 Aryabhatt outputs (+2.36" step at 2000-01-01 + 0.040"/yr)
        2.36 + 0.040 * (y - 2000.0).max(0.0)
    } else {
        // Verified across 22 pre-2000 charts (1923..1999.99), keeps Sonia (1946) on 1961-01-26 & Barun (1999) ~10:59
        0.0102 * (2000.0 - y).max(0.0)
    };
    arcsec / 3600.0
}

pub fn make_ephemeris(ayanamsha: &str) -> Result<Ephemeris, String> {
    make_ephemeris_internal(ayanamsha, None)
}

pub fn make_ephemeris_for_jd(ayanamsha: &str, jd_ut: f64) -> Result<Ephemeris, String> {
    make_ephemeris_internal(ayanamsha, Some(aryabhatt_se150_deltat_days(jd_ut)))
}

fn make_ephemeris_internal(ayanamsha: &str, delta_t_days: Option<f64>) -> Result<Ephemeris, String> {
    let mut cfg = EphemerisConfig {
        ephemeris_source: EphemerisSource::Swiss,
        delta_t_userdef: delta_t_days,
        ..Default::default()
    };
    cfg.set_sidereal_mode(ayanamsha_to_sidmode(ayanamsha) as i32, 0.0, 0.0);
    Ephemeris::new(cfg).map_err(|e| format!("Ephemeris init failed: {e:?}"))
}

pub fn birth_to_jd_ut(b: &BirthData) -> f64 {
    let local_hours = b.hour as f64 + b.minute as f64 / 60.0 + b.second as f64 / 3600.0;
    let ut_hours = local_hours - b.tz_offset;
    swisseph::date::julday(b.year, b.month as i32, b.day as i32, ut_hours, CalendarType::Gregorian)
}

pub fn jd_to_local_hms(jd_ut: f64, tz_offset: f64) -> String {
    // Add 0.5 seconds before revjul so 23:59:59.6 rolls cleanly to 00:00:00 of next day
    let local_jd = jd_ut + tz_offset / 24.0 + 0.5 / 86400.0;
    let (_, _, _, h) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let total_sec = (h * 3600.0).floor() as i64;
    let total_sec = total_sec.rem_euclid(86400);
    let hh = total_sec / 3600;
    let mm = (total_sec % 3600) / 60;
    let ss = total_sec % 60;
    format!("{:02}:{:02}:{:02}", hh, mm, ss)
}

pub fn jd_to_local_datetime(jd_ut: f64, tz_offset: f64) -> String {
    let local_jd = jd_ut + tz_offset / 24.0 + 0.5 / 86400.0;
    let (y, m, d, h) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let total_sec = (h * 3600.0).floor() as i64;
    let total_sec = total_sec.rem_euclid(86400);
    let hh = total_sec / 3600;
    let mm = (total_sec % 3600) / 60;
    let ss = total_sec % 60;
    format!("{:04}-{:02}-{:02} {:02}:{:02}:{:02}", y, m, d, hh, mm, ss)
}

pub fn compute_sunrise_sunset(
    eph: &Ephemeris,
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    alt: f64,
) -> (f64, f64) {
    compute_sunrise_sunset_mode(eph, jd_ut, tz_offset, lat, lon, alt, "CenterRefraction")
}

pub fn compute_sunrise_sunset_mode(
    eph: &Ephemeris,
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    alt: f64,
    sunrise_mode: &str,
) -> (f64, f64) {
    // Find local midnight in UT
    let local_jd = jd_ut + tz_offset / 24.0;
    let (y, m, d, _) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let local_midnight_ut =
        swisseph::date::julday(y, m, d, 0.0, CalendarType::Gregorian) - tz_offset / 24.0;

    let extra_flags = match sunrise_mode {
        "CenterNoRefraction" => RiseSetFlags::DISC_CENTER | RiseSetFlags::NO_REFRACTION,
        "UpperLimbRefraction" => RiseSetFlags::empty(),
        _ => RiseSetFlags::DISC_CENTER,
    };

    let geopos = [lon, lat, alt];
    let rise = eph
        .rise_trans(
            local_midnight_ut,
            Body::Sun,
            None,
            CalcFlags::empty(),
            RiseSetFlags::RISE | extra_flags,
            geopos,
            1013.25,
            15.0,
        )
        .map(|r| r.time)
        .unwrap_or(local_midnight_ut + 6.0 / 24.0);

    let set = eph
        .rise_trans(
            rise,
            Body::Sun,
            None,
            CalcFlags::empty(),
            RiseSetFlags::SET | extra_flags,
            geopos,
            1013.25,
            15.0,
        )
        .map(|r| r.time)
        .unwrap_or(local_midnight_ut + 18.0 / 24.0);

    (rise, set)
}

/// Apply optional classical dignity rules for Rahu & Ketu when `mode == "Classical"`.
pub fn apply_node_dignity(planets: &mut [PlanetPosition], mode: &str) {
    if mode != "Classical" || planets.len() < 9 {
        return;
    }
    planets[7].dignity = match planets[7].rashi {
        1 | 2 => "Exalted",
        7 | 8 => "Debilitated",
        10 => "Own Sign",
        5 | 6 | 9 => "Friend",
        3 | 4 => "Enemy",
        _ => "Neutral",
    }
    .to_string();
    planets[8].dignity = match planets[8].rashi {
        7 | 8 => "Exalted",
        1 | 2 => "Debilitated",
        11 => "Own Sign",
        5 | 6 | 9 => "Friend",
        3 | 4 => "Enemy",
        _ => "Neutral",
    }
    .to_string();
}

pub fn compute_positions(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    node_type: &str,
) -> Result<(PlanetPosition, Vec<PlanetPosition>, f64), String> {
    compute_positions_mode(eph, jd_ut, lat, lon, node_type, false)
}

pub fn compute_positions_mode(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    node_type: &str,
    sayan: bool,
) -> Result<(PlanetPosition, Vec<PlanetPosition>, f64), String> {
    let ay_offset = if !sayan && is_lahiri_eph(eph) {
        aryabhatt_lahiri_ayanamsha_offset_deg(jd_ut)
    } else {
        0.0
    };
    let ayanamsa = if sayan {
        0.0
    } else {
        eph.get_ayanamsa_ut(jd_ut, CalcFlags::empty())
            .map_err(|e| format!("Ayanamsha error: {e:?}"))?
            + ay_offset
    };

    let house_flags = if sayan {
        CalcFlags::empty()
    } else {
        CalcFlags::SIDEREAL
    };
    let calc_flags = if sayan {
        CalcFlags::SPEED
    } else {
        CalcFlags::SPEED | CalcFlags::SIDEREAL
    };

    // Ascendant (Whole Sign / Equal)
    let houses = eph
        .houses_ex2(jd_ut, house_flags, lat, lon, HouseSystem::WholeSign)
        .map_err(|e| format!("Houses error: {e:?}"))?;
    let asc_sid = normalize_deg(houses.ascmc.ascendant - ay_offset);
    let asc_trop = normalize_deg(asc_sid + ayanamsa);
    let lagna_rashi = (asc_sid / 30.0).floor() as usize % 12;
    let lagna_deg = asc_sid % 30.0;
    let lagna_nak = (asc_sid / (360.0 / 27.0)).floor() as usize % 27;
    let lagna_pada = (((asc_sid % (360.0 / 27.0)) / (360.0 / 108.0)).floor() as u8).min(3) + 1;

    let lagna = PlanetPosition {
        id: "Asc".to_string(),
        name: "Lagna (Asc)".to_string(),
        abbr: "As".to_string(),
        longitude: asc_sid,
        tropical_longitude: asc_trop,
        latitude: 0.0,
        speed: 0.0,
        retrograde: false,
        combust: false,
        rashi: lagna_rashi,
        rashi_name: RASHI_NAMES[lagna_rashi].to_string(),
        degree_in_rashi: lagna_deg,
        dms: format_dms(lagna_deg),
        nakshatra: lagna_nak,
        nakshatra_name: NAKSHATRA_NAMES[lagna_nak].to_string(),
        nakshatra_lord: NAKSHATRA_LORDS[lagna_nak % 9].to_string(),
        pada: lagna_pada,
        house: 1,
        dignity: "Lagna".to_string(),
        karaka: "".to_string(),
        vargottama: crate::vargas::navamsha_rashi(asc_sid) == lagna_rashi,
    };

    let node_body = if node_type == "True" {
        Body::TrueNode
    } else {
        Body::MeanNode
    };

    let bodies = [
        Body::Sun,
        Body::Moon,
        Body::Mars,
        Body::Mercury,
        Body::Jupiter,
        Body::Venus,
        Body::Saturn,
        node_body,
    ];

    let mut raw: Vec<(f64, f64, f64, f64)> = Vec::with_capacity(9);
    for &b in &bodies {
        let sid = eph
            .calc_ut(jd_ut, b, calc_flags)
            .map_err(|e| format!("Calc error for {b:?}: {e:?}"))?;
        let trop = if sayan {
            sid
        } else {
            eph.calc_ut(jd_ut, b, CalcFlags::SPEED)
                .map_err(|e| format!("Trop calc error for {b:?}: {e:?}"))?
        };
        raw.push((
            normalize_deg(sid.data[0] - ay_offset),
            normalize_deg(trop.data[0]),
            sid.data[1],
            sid.data[3],
        ));
    }
    // Ketu = Rahu + 180
    let rahu = raw[7];
    raw.push((
        normalize_deg(rahu.0 + 180.0),
        normalize_deg(rahu.1 + 180.0),
        -rahu.2,
        rahu.3,
    ));

    let sun_lon = raw[0].0;

    // Determine 7 Chara Karakas (AK..DK) by highest degree_in_rashi among Sun..Saturn
    let mut deg_order: Vec<(usize, f64)> = (0..7).map(|i| (i, raw[i].0 % 30.0)).collect();
    deg_order.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    let karaka_labels = ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"];
    let mut karakas = vec![String::new(); 9];
    for (rank, &(p_idx, _)) in deg_order.iter().enumerate() {
        karakas[p_idx] = karaka_labels[rank].to_string();
    }

    let mut planets = Vec::with_capacity(9);
    for i in 0..9 {
        let (sid_lon, trop_lon, lat_deg, speed) = raw[i];
        let rashi = (sid_lon / 30.0).floor() as usize % 12;
        let deg_in_rashi = sid_lon % 30.0;
        let nak = (sid_lon / (360.0 / 27.0)).floor() as usize % 27;
        let pada = (((sid_lon % (360.0 / 27.0)) / (360.0 / 108.0)).floor() as u8).min(3) + 1;
        let house = ((rashi + 12 - lagna_rashi) % 12) + 1;
        let retrograde = if i >= 7 { true } else { speed < 0.0 };
        let combust = is_combust(i, sid_lon, sun_lon, retrograde);
        let dignity = planet_dignity(i, rashi, deg_in_rashi);
        let vargottama = crate::vargas::navamsha_rashi(sid_lon) == rashi;

        planets.push(PlanetPosition {
            id: PLANET_NAMES[i].to_string(),
            name: PLANET_NAMES[i].to_string(),
            abbr: PLANET_ABBR[i].to_string(),
            longitude: sid_lon,
            tropical_longitude: trop_lon,
            latitude: lat_deg,
            speed,
            retrograde,
            combust,
            rashi,
            rashi_name: RASHI_NAMES[rashi].to_string(),
            degree_in_rashi: deg_in_rashi,
            dms: format_dms(deg_in_rashi),
            nakshatra: nak,
            nakshatra_name: NAKSHATRA_NAMES[nak].to_string(),
            nakshatra_lord: NAKSHATRA_LORDS[nak % 9].to_string(),
            pada,
            house,
            dignity,
            karaka: karakas[i].clone(),
            vargottama,
        });
    }

    Ok((lagna, planets, ayanamsa))
}

/// Classical Jaimini stronger lord for dual-ruled signs Scorpio (Mars vs Ketu) & Aquarius (Saturn vs Rahu)
pub fn jaimini_stronger_lord(rashi: usize, planets: &[PlanetPosition]) -> usize {
    let (p1, p2) = match rashi {
        7 => (2usize, 8usize),  // Scorpio: Mars vs Ketu
        10 => (6usize, 7usize), // Aquarius: Saturn vs Rahu
        _ => return RASHI_LORD_IDX[rashi],
    };
    let r1 = planets[p1].rashi;
    let r2 = planets[p2].rashi;
    // 1. If one is in the sign itself and the other is outside, the one outside is stronger
    if r1 == rashi && r2 != rashi {
        return p2;
    }
    if r2 == rashi && r1 != rashi {
        return p1;
    }
    // 2. More planets conjoined with the lord
    let c1 = planets.iter().filter(|p| p.rashi == r1).count();
    let c2 = planets.iter().filter(|p| p.rashi == r2).count();
    if c1 != c2 {
        return if c1 > c2 { p1 } else { p2 };
    }
    // 3. Higher degree in sign (Rahu/Ketu counted from 30° backwards)
    let d1 = planets[p1].degree_in_rashi;
    let d2 = 30.0 - planets[p2].degree_in_rashi;
    if d2 > d1 { p2 } else { p1 }
}

pub fn compute_special_lagnas(
    eph: &Ephemeris,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    alt: f64,
    sunrise_jd: f64,
) -> Vec<SpecialLagna> {
    compute_special_lagnas_mode(
        eph,
        lagna,
        planets,
        jd_ut,
        tz_offset,
        lat,
        lon,
        alt,
        sunrise_jd,
        "CenterNoRefraction",
    )
}

#[allow(clippy::too_many_arguments)]
pub fn compute_special_lagnas_mode(
    eph: &Ephemeris,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    alt: f64,
    sunrise_jd: f64,
    sunrise_mode: &str,
) -> Vec<SpecialLagna> {
    let moon_lon = planets[1].longitude;

    // For pre-sunrise births, use exact previous day's sunrise (Ishta Kala)
    let eff_sunrise_jd = if jd_ut < sunrise_jd {
        compute_sunrise_sunset_mode(eph, jd_ut - 1.0, tz_offset, lat, lon, alt, sunrise_mode).0
    } else {
        sunrise_jd
    };

    // Classical BPHS uses Sun's sidereal longitude AT SUNRISE for Bhava, Hora, and Ghati Lagna
    let ay_offset = if is_lahiri_eph(eph) {
        aryabhatt_lahiri_ayanamsha_offset_deg(eff_sunrise_jd)
    } else {
        0.0
    };
    let sr_sun_lon = eph
        .calc_ut(eff_sunrise_jd, swisseph::Body::Sun, CalcFlags::SIDEREAL)
        .map(|r| normalize_deg(r.data[0] - ay_offset))
        .unwrap_or(planets[0].longitude);

    let hrs_since_sr = ((jd_ut - eff_sunrise_jd) * 24.0).clamp(0.0, 24.0);
    let ghatis = hrs_since_sr * 2.5; // 1 hour = 2.5 ghatis

    // Bhava Lagna: moves 1 sign (30°) every 2 hours (5 ghatis) -> 15°/hour
    let bl = normalize_deg(sr_sun_lon + hrs_since_sr * 15.0);
    // Hora Lagna: moves 1 sign (30°) every 1 hour (2.5 ghatis) -> 30°/hour
    let hl = normalize_deg(sr_sun_lon + hrs_since_sr * 30.0);
    // Ghati Lagna: moves 1 sign (30°) every 1 ghati (24 min) -> 75°/hour
    let gl = normalize_deg(sr_sun_lon + ghatis * 30.0);

    // Sree Lagna: Lagna + fraction of Moon's nakshatra traversed * 360°
    let nak_span = 360.0 / 27.0;
    let moon_frac = (moon_lon % nak_span) / nak_span;
    let sl = normalize_deg(lagna.longitude + moon_frac * 360.0);

    // Arudha Lagna (AL) & Upapada Lagna (UL)
    let al_rashi = arudha_pada(lagna.rashi, 0, planets);
    let ul_rashi = arudha_pada(lagna.rashi, 11, planets);

    let mk = |name: &str, abbr: &str, l: f64| {
        let r = (l / 30.0).floor() as usize % 12;
        let deg = l % 30.0;
        SpecialLagna {
            name: name.to_string(),
            abbr: abbr.to_string(),
            longitude: l,
            rashi: r,
            rashi_name: RASHI_NAMES[r].to_string(),
            degree_in_rashi: deg,
            dms: format_dms(deg),
        }
    };

    vec![
        mk("Bhava Lagna", "BL", bl),
        mk("Hora Lagna", "HL", hl),
        mk("Ghati Lagna", "GL", gl),
        mk("Sree Lagna", "SL", sl),
        mk("Arudha Lagna", "AL", al_rashi as f64 * 30.0 + 15.0),
        mk("Upapada Lagna", "UL", ul_rashi as f64 * 30.0 + 15.0),
    ]
}

pub fn arudha_pada(lagna_rashi: usize, house_offset: usize, planets: &[PlanetPosition]) -> usize {
    let house_rashi = (lagna_rashi + house_offset) % 12;
    let lord_idx = jaimini_stronger_lord(house_rashi, planets);
    let lord_rashi = planets[lord_idx].rashi;
    let dist = (lord_rashi + 12 - house_rashi) % 12;
    let mut pada = (lord_rashi + dist) % 12;
    // Parasara exception: if pada falls in the house itself (dist==0) or 7th from it (dist==6), add 10th (9 signs)
    if pada == house_rashi || pada == (house_rashi + 6) % 12 {
        pada = (pada + 9) % 12;
    }
    pada
}

pub fn compute_panchanga(
    jd_ut: f64,
    tz_offset: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    sun_lon: f64,
    moon_lon: f64,
    ayanamsa: f64,
    year: i32,
) -> PanchangaInfo {
    compute_panchanga_with_masa_mode(
        jd_ut, tz_offset, sunrise_jd, sunset_jd, sun_lon, moon_lon, ayanamsa, year, "Amanta",
    )
}

#[allow(clippy::too_many_arguments)]
pub fn compute_panchanga_with_masa_mode(
    jd_ut: f64,
    tz_offset: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    sun_lon: f64,
    moon_lon: f64,
    ayanamsa: f64,
    year: i32,
    masa_mode: &str,
) -> PanchangaInfo {
    // Weekday based on sunrise (Vedic day starts at sunrise)
    let local_jd = jd_ut + tz_offset / 24.0;
    let mut wd = ((local_jd + 1.5).floor() as i64).rem_euclid(7) as usize;
    if jd_ut < sunrise_jd {
        wd = (wd + 6) % 7;
    }

    // Tithi (Moon - Sun) / 12°
    let diff = normalize_deg(moon_lon - sun_lon);
    let tithi_f = diff / 12.0;
    let tithi_idx = (tithi_f.floor() as usize).min(29);
    let tithi_pct_left = (1.0 - (tithi_f - tithi_f.floor())) * 100.0;
    let (paksha, tithi_name) = if tithi_idx < 15 {
        ("Shukla Paksha", TITHI_NAMES[tithi_idx])
    } else if tithi_idx == 29 {
        ("Krishna Paksha", "Amavasya")
    } else {
        ("Krishna Paksha", TITHI_NAMES[tithi_idx - 15])
    };

    // Nakshatra
    let nak_span = 360.0 / 27.0;
    let nak_f = moon_lon / nak_span;
    let nak_idx = (nak_f.floor() as usize) % 27;
    let nak_pct_left = (1.0 - (nak_f - nak_f.floor())) * 100.0;
    let nak_pada = (((moon_lon % nak_span) / (360.0 / 108.0)).floor() as u8).min(3) + 1;

    // Nitya Yoga: (Sun + Moon) / (360/27)
    let yoga_idx = (normalize_deg(sun_lon + moon_lon) / nak_span).floor() as usize % 27;

    // Karana (half-tithi, 6° each, 0..59)
    let karana_num = (diff / 6.0).floor() as usize % 60;
    let karana_name = match karana_num {
        0 => "Kimstughna",
        57 => "Shakuni",
        58 => "Chatushpada",
        59 => "Nagava",
        k => MOVABLE_KARANAS[(k - 1) % 7],
    };

    // Day duration and 8-part segments for Rahu Kaal, Yamaganda, Gulika
    let day_dur = (sunset_jd - sunrise_jd).max(0.1);
    let seg = day_dur / 8.0;

    // 1-indexed segments by weekday (Sun=0..Sat=6)
    let rahu_seg = [8, 2, 7, 5, 6, 4, 3][wd] - 1;
    let yama_seg = [5, 4, 3, 2, 1, 7, 6][wd] - 1;
    let guli_seg = [7, 6, 5, 4, 3, 2, 1][wd] - 1;

    let fmt_span = |s: f64, e: f64| {
        format!(
            "{} - {}",
            &jd_to_local_hms(s, tz_offset)[..5],
            &jd_to_local_hms(e, tz_offset)[..5]
        )
    };

    let rahu_kaal = fmt_span(sunrise_jd + rahu_seg as f64 * seg, sunrise_jd + (rahu_seg + 1) as f64 * seg);
    let yamaganda = fmt_span(sunrise_jd + yama_seg as f64 * seg, sunrise_jd + (yama_seg + 1) as f64 * seg);
    let gulika_kaal = fmt_span(sunrise_jd + guli_seg as f64 * seg, sunrise_jd + (guli_seg + 1) as f64 * seg);

    // Abhijit Muhurta: middle 1/15th of daytime (8th muhurta)
    let muh = day_dur / 15.0;
    let abhijit = fmt_span(sunrise_jd + 7.0 * muh, sunrise_jd + 8.0 * muh);

    // Day duration formatted HH:MM:SS
    let dur_sec = (day_dur * 86400.0).round() as u64;
    let day_duration = format!(
        "{:02}h {:02}m {:02}s",
        dur_sec / 3600,
        (dur_sec % 3600) / 60,
        dur_sec % 60
    );

    // Hora Lord (Chaldean order, unequal day/night horas matching Muhurta table)
    let chaldean = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];
    let day_start_chaldean = [0, 3, 6, 2, 5, 1, 4][wd];
    let hora_offset = if jd_ut >= sunrise_jd && jd_ut < sunset_jd {
        let day_hora = day_dur / 12.0;
        (((jd_ut - sunrise_jd) / day_hora).floor() as usize).min(11)
    } else if jd_ut >= sunset_jd {
        let night_dur = (sunrise_jd + 1.0 - sunset_jd).max(0.1);
        let night_hora = night_dur / 12.0;
        12 + (((jd_ut - sunset_jd) / night_hora).floor() as usize).min(11)
    } else {
        // Before today's sunrise -> belongs to previous Vedic day's night horas
        let prev_ss = sunset_jd - 1.0;
        let night_dur = (sunrise_jd - prev_ss).max(0.1);
        let night_hora = night_dur / 12.0;
        12 + (((jd_ut - prev_ss).max(0.0) / night_hora).floor() as usize).min(11)
    };
    let hora_idx = (day_start_chaldean + hora_offset) % 7;

    // Masa: named after the solar sign the Sun enters during the synodic month.
    // Amanta (South Indian): Shukla & Krishna share `(prev_rashi + 1) % 12`.
    // Purnimanta (North Indian / Aryabhatt): Krishna Paksha advances into the next lunar month.
    let sun_rashi = (sun_lon / 30.0).floor() as usize % 12;
    let prev_amavasya_sun = normalize_deg(sun_lon - (diff / 360.0) * 29.105614);
    let next_amavasya_sun = normalize_deg(sun_lon + ((360.0 - diff) / 360.0) * 29.105614);
    let next2_amavasya_sun = normalize_deg(next_amavasya_sun + 29.105614);
    let prev_rashi = (prev_amavasya_sun / 30.0).floor() as usize % 12;
    let next_rashi = (next_amavasya_sun / 30.0).floor() as usize % 12;
    let next2_rashi = (next2_amavasya_sun / 30.0).floor() as usize % 12;
    let masa_idx = (prev_rashi + 1) % 12;
    let masa = if masa_mode == "Purnimanta" {
        if diff < 180.0 || prev_rashi == next_rashi {
            if prev_rashi == next_rashi {
                format!("Adhika {}", MASA_NAMES[masa_idx])
            } else {
                MASA_NAMES[masa_idx].to_string()
            }
        } else {
            let p_idx = (masa_idx + 1) % 12;
            if next_rashi == next2_rashi {
                format!("Adhika {}", MASA_NAMES[p_idx])
            } else {
                MASA_NAMES[p_idx].to_string()
            }
        }
    } else if prev_rashi == next_rashi {
        format!("Adhika {}", MASA_NAMES[masa_idx])
    } else {
        MASA_NAMES[masa_idx].to_string()
    };

    // 60-year Samvatsara cycle (1987-88 = Prabhava = 0).
    // Vedic New Year starts in Chaitra (when Sun is in Pisces/Aries around March-April),
    // so Jan-Mar dates prior to Chaitra belong to the previous Samvatsara.
    let (_, local_m, _, _) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let vedic_year = if local_m <= 3 && sun_rashi >= 8 {
        year - 1
    } else {
        year
    };
    let samv_idx = ((vedic_year - 1987).rem_euclid(60)) as usize;

    PanchangaInfo {
        vara: VARA_NAMES[wd].to_string(),
        vara_lord: VARA_LORDS[wd].to_string(),
        tithi_number: (tithi_idx + 1) as u8,
        tithi_name: tithi_name.to_string(),
        paksha: paksha.to_string(),
        tithi_percent_left: (tithi_pct_left * 10.0).round() / 10.0,
        nakshatra_name: NAKSHATRA_NAMES[nak_idx].to_string(),
        nakshatra_lord: NAKSHATRA_LORDS[nak_idx % 9].to_string(),
        nakshatra_pada: nak_pada,
        nakshatra_percent_left: (nak_pct_left * 10.0).round() / 10.0,
        yoga_name: NITYA_YOGAS[yoga_idx].to_string(),
        karana_name: karana_name.to_string(),
        sunrise: jd_to_local_hms(sunrise_jd, tz_offset),
        sunset: jd_to_local_hms(sunset_jd, tz_offset),
        day_duration,
        hora_lord: chaldean[hora_idx].to_string(),
        rahu_kaal,
        yamaganda,
        gulika_kaal,
        abhijit_muhurta: abhijit,
        samvatsara: SAMVATSARAS[samv_idx].to_string(),
        masa,
        ayanamsha_value: ayanamsa,
        ayanamsha_dms: format_dms(ayanamsa),
        julian_day: jd_ut,
    }
}

/// Compute Sripati (Porphyry) Nirayana Bhava Chalit (or Placidus Tropical in Sayan mode):
/// Bhava Madhyas = Porphyry/Placidus cusps, Bhava Sandhis = angular midpoints between adjacent madhyas.
pub fn compute_bhava_chalit(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
) -> BhavaChalitResult {
    compute_bhava_chalit_mode(eph, jd_ut, lat, lon, lagna, planets, false)
}

pub fn compute_bhava_chalit_mode(
    eph: &Ephemeris,
    jd_ut: f64,
    lat: f64,
    lon: f64,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    sayan: bool,
) -> BhavaChalitResult {
    let flags = if sayan {
        CalcFlags::empty()
    } else {
        CalcFlags::SIDEREAL
    };
    let primary_sys = if sayan && lat.abs() <= 66.0 {
        HouseSystem::Placidus
    } else {
        HouseSystem::Porphyry
    };
    let houses = eph
        .houses_ex2(jd_ut, flags, lat, lon, primary_sys)
        .or_else(|_| eph.houses_ex2(jd_ut, flags, lat, lon, HouseSystem::Porphyry))
        .or_else(|_| eph.houses_ex2(jd_ut, flags, lat, lon, HouseSystem::Equal));

    let ay_offset = if !sayan && is_lahiri_eph(eph) {
        aryabhatt_lahiri_ayanamsha_offset_deg(jd_ut)
    } else {
        0.0
    };
    let mut madhyas = [0.0f64; 12];
    if let Ok(h) = houses {
        for i in 0..12 {
            madhyas[i] = normalize_deg(h.cusps[i + 1] - ay_offset);
        }
    } else {
        for i in 0..12 {
            madhyas[i] = normalize_deg(lagna.longitude + (i as f64) * 30.0);
        }
    }

    // Sandhi after house i is the midpoint between madhyas[i] and madhyas[(i+1)%12]
    let mut sandhi_after = [0.0f64; 12];
    for i in 0..12 {
        let a = madhyas[i];
        let b = madhyas[(i + 1) % 12];
        let span = normalize_deg(b - a);
        sandhi_after[i] = normalize_deg(a + span / 2.0);
    }

    let find_chalit_house = |plon: f64| -> usize {
        let plon = normalize_deg(plon);
        for i in 0..12 {
            let start = sandhi_after[(i + 11) % 12];
            let end = sandhi_after[i];
            if start <= end {
                if plon >= start && plon < end {
                    return i + 1;
                }
            } else if plon >= start || plon < end {
                return i + 1;
            }
        }
        1
    };

    let mut house_planets: [Vec<String>; 12] = Default::default();
    let mut placements = Vec::with_capacity(planets.len());
    let mut chart_placements = Vec::with_capacity(planets.len());

    for p in planets {
        let ch = find_chalit_house(p.longitude);
        house_planets[ch - 1].push(p.abbr.clone());
        placements.push(BhavaChalitPlacement {
            id: p.id.clone(),
            name: p.name.clone(),
            abbr: p.abbr.clone(),
            rashi_house: p.house,
            chalit_house: ch,
            shifted: ch != p.house,
        });
        chart_placements.push(DivisionalPlacement {
            id: p.id.clone(),
            abbr: p.abbr.clone(),
            rashi: (lagna.rashi + ch - 1) % 12,
            degree_in_rashi: p.degree_in_rashi,
            retrograde: p.retrograde,
            combust: p.combust,
            dignity: p.dignity.clone(),
            vargottama: p.vargottama,
        });
    }

    let mut cusps = Vec::with_capacity(12);
    for i in 0..12 {
        let m = madhyas[i];
        let s_start = sandhi_after[(i + 11) % 12];
        let s_end = sandhi_after[i];
        let r = (m / 30.0).floor() as usize % 12;
        cusps.push(BhavaCusp {
            house: i + 1,
            madhya_lon: m,
            madhya_rashi: r,
            madhya_rashi_name: RASHI_NAMES[r].to_string(),
            madhya_dms: format_dms(m % 30.0),
            sandhi_start_lon: s_start,
            sandhi_start_dms: format!("{} {}", RASHI_SHORT[(s_start / 30.0).floor() as usize % 12], format_dms(s_start % 30.0)),
            sandhi_end_lon: s_end,
            sandhi_end_dms: format!("{} {}", RASHI_SHORT[(s_end / 30.0).floor() as usize % 12], format_dms(s_end % 30.0)),
            planets: house_planets[i].clone(),
        });
    }

    let chart = DivisionalChart {
        code: "Chalit".to_string(),
        name: "Bhava Chalit".to_string(),
        sanskrit_name: "Nirayana Bhava Chalit (Sripati)".to_string(),
        signification: "Cusp-shifted Sripati house placements (Bhava Madhya / Sandhi)".to_string(),
        lagna_rashi: lagna.rashi,
        placements: chart_placements,
    };

    BhavaChalitResult {
        system: "Sripati (Porphyry)".to_string(),
        cusps,
        placements,
        chart,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_amanta_masa_calculation() {
        // Tony Blair: 1955-05-06 14:00 UTC (Sun Mesha ~22.03°, Moon Tula ~18.26°, Shukla Purnima) -> Vaishakha
        let jd_blair = swisseph::date::julday(1955, 5, 6, 14.0, CalendarType::Gregorian);
        let p_blair = compute_panchanga(
            jd_blair,
            0.0,
            jd_blair - 0.4,
            jd_blair + 0.2,
            22.032,
            198.262,
            23.2377,
            1955,
        );
        assert_eq!(p_blair.masa, "Vaishakha");

        // Amitabh Bachchan: 1942-10-11 (Sun Kanya ~24°, Moon Tula ~10°, Shukla Paksha) -> Ashwin
        let jd_bachchan = swisseph::date::julday(1942, 10, 11, 10.5, CalendarType::Gregorian);
        let p_bachchan = compute_panchanga(
            jd_bachchan,
            5.5,
            jd_bachchan - 0.2,
            jd_bachchan + 0.3,
            174.0,
            190.0,
            23.06,
            1942,
        );
        assert_eq!(p_bachchan.masa, "Ashwin");
    }
}
