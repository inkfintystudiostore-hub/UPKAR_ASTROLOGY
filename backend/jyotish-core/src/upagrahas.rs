use swisseph::{CalcFlags, Ephemeris, HouseSystem};

use crate::constants::*;
use crate::models::{PlanetPosition, UpagrahaEntry};

pub fn compute_upagrahas(
    eph: &Ephemeris,
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
) -> Vec<UpagrahaEntry> {
    compute_upagrahas_mode(
        eph,
        jd_ut,
        tz_offset,
        lat,
        lon,
        sunrise_jd,
        sunset_jd,
        lagna,
        planets,
        "CenterNoRefraction",
        true,
    )
}

#[allow(clippy::too_many_arguments)]
pub fn compute_upagrahas_mode(
    eph: &Ephemeris,
    jd_ut: f64,
    tz_offset: f64,
    lat: f64,
    lon: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    sunrise_mode: &str,
    is_lahiri: bool,
) -> Vec<UpagrahaEntry> {
    let sun_lon = planets[0].longitude;
    let moon_lon = planets[1].longitude;
    let rahu_lon = planets[7].longitude;

    // 1. Five Aprakashita Grahas (Sun-derived)
    let dhuma = normalize_deg(sun_lon + 133.333333);
    let vyatipata = normalize_deg(360.0 - dhuma);
    let parivesha = normalize_deg(vyatipata + 180.0);
    let indrachapa = normalize_deg(360.0 - parivesha);
    let upaketu = normalize_deg(indrachapa + 16.666667);

    // 2. Gulika & Mandi (Saturn's 1/8th segment of day or night)
    let local_jd = jd_ut + tz_offset / 24.0;
    let mut wd = ((local_jd + 1.5).floor() as i64).rem_euclid(7) as usize;
    if jd_ut < sunrise_jd {
        wd = (wd + 6) % 7;
    }
    let is_day = jd_ut >= sunrise_jd && jd_ut <= sunset_jd;
    // Saturn's 1-indexed segment for Sun..Sat: Day [7,6,5,4,3,2,1], Night [3,2,1,7,6,5,4]
    let seg_idx = if is_day {
        [7, 6, 5, 4, 3, 2, 1][wd] - 1
    } else {
        [3, 2, 1, 7, 6, 5, 4][wd] - 1
    };
    let (base_jd, dur) = if is_day {
        (sunrise_jd, (sunset_jd - sunrise_jd).max(0.1))
    } else if jd_ut > sunset_jd {
        let next_sr = crate::ephemeris::compute_sunrise_sunset_mode(
            eph,
            jd_ut + 1.0,
            tz_offset,
            lat,
            lon,
            0.0,
            sunrise_mode,
        )
        .0;
        (sunset_jd, (next_sr - sunset_jd).max(0.1))
    } else {
        let prev_ss = crate::ephemeris::compute_sunrise_sunset_mode(
            eph,
            jd_ut - 1.0,
            tz_offset,
            lat,
            lon,
            0.0,
            sunrise_mode,
        )
        .1;
        (prev_ss, (sunrise_jd - prev_ss).max(0.1))
    };
    let gulika_jd = base_jd + (seg_idx as f64) * (dur / 8.0);
    let mandi_jd = base_jd + (seg_idx as f64 + 0.5) * (dur / 8.0);

    let asc_at = |t_jd: f64| -> f64 {
        let ay_off = if is_lahiri {
            crate::ephemeris::aryabhatt_lahiri_ayanamsha_offset_deg(t_jd)
        } else {
            0.0
        };
        eph.houses_ex2(t_jd, CalcFlags::SIDEREAL, lat, lon, HouseSystem::WholeSign)
            .map(|h| normalize_deg(h.ascmc.ascendant - ay_off))
            .unwrap_or(lagna.longitude)
    };
    let gulika_lon = asc_at(gulika_jd);
    let mandi_lon = asc_at(mandi_jd);

    // 3. Bhrigu Bindu (midpoint of Rahu and Moon)
    let diff = normalize_deg(moon_lon - rahu_lon);
    let bhrigu_bindu = normalize_deg(rahu_lon + diff / 2.0);

    // 4. Yogi Point = Sun + Moon + 93°20'
    let yogi_lon = normalize_deg(sun_lon + moon_lon + 93.333333);
    let avayogi_lon = normalize_deg(yogi_lon + 186.666667);

    let mk = |name: &str, abbr: &str, l: f64, note: &str| {
        let r = (l / 30.0).floor() as usize % 12;
        let deg = l % 30.0;
        let house = ((r + 12 - lagna.rashi) % 12) + 1;
        UpagrahaEntry {
            name: name.to_string(),
            abbr: abbr.to_string(),
            longitude: l,
            rashi: r,
            rashi_name: RASHI_NAMES[r].to_string(),
            dms: format_dms(deg),
            house,
            note: note.to_string(),
        }
    };

    vec![
        mk("Gulika", "Gk", gulika_lon, "Start of Saturn's segment (karmic/health sensitivity)"),
        mk("Mandi", "Md", mandi_lon, "Midpoint of Saturn's segment (son of Saturn)"),
        mk("Dhuma", "Dh", dhuma, "Sun + 133°20' (smoke/obstacles)"),
        mk("Vyatipata", "Vy", vyatipata, "360° - Dhuma (sudden reversals)"),
        mk("Parivesha", "Pv", parivesha, "Vyatipata + 180° (halo/enclosure)"),
        mk("Indrachapa", "Ic", indrachapa, "360° - Parivesha (rainbow/hidden grace)"),
        mk("Upaketu", "Uk", upaketu, "Indrachapa + 16°40' (detachment/endings)"),
        mk("Bhrigu Bindu", "BB", bhrigu_bindu, "Midpoint of Rahu & Moon (destiny transit point)"),
        mk("Yogi Point", "Yg", yogi_lon, "Sun + Moon + 93°20' (prosperity trigger)"),
        mk("Avayogi Point", "Ay", avayogi_lon, "Yogi + 186°40' (obstacle trigger)"),
    ]
}
