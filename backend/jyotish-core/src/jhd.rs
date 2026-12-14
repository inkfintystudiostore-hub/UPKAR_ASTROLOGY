use crate::models::BirthData;

/// Parse a Jagannatha Hora (.jhd) chart file into BirthData.
///
/// Standard JHora .jhd line layout:
/// 0: Month (1..12)
/// 1: Day (1..31)
/// 2: Year (e.g. 1990)
/// 3: Time as H.MMSS (e.g. 14.3025 = 14:30:25)
/// 4: Timezone as -H.MM (JHora uses West-positive! e.g. -5.30 for IST +5:30)
/// 5: Longitude as -D.MM (JHora uses West-positive! e.g. -77.13 for 77°13'E)
/// 6: Latitude as D.MM (North-positive! e.g. 28.38 for 28°38'N)
/// 7: Altitude in meters
/// 8..11: DST / extra flags
/// 12: Place name (optional)
/// 13: Country name (optional)
pub fn parse_jhd(content: &str, default_name: &str) -> Result<BirthData, String> {
    let lines: Vec<&str> = content.lines().map(|l| l.trim()).collect();
    if lines.len() < 7 {
        return Err("Invalid .jhd file: fewer than 7 lines".to_string());
    }

    let month: u32 = lines[0].parse().map_err(|_| "Invalid month in .jhd")?;
    let day: u32 = lines[1].parse().map_err(|_| "Invalid day in .jhd")?;
    let year: i32 = lines[2].parse().map_err(|_| "Invalid year in .jhd")?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return Err(format!("Invalid calendar date {year}-{month:02}-{day:02} in .jhd"));
    }

    let (hour, minute, second) = parse_jhd_hms(lines[3])?;
    // JHora stores timezone & longitude as West-positive, so negate for standard East-positive!
    let tz_offset = -parse_jhd_hm(lines[4])?;
    let longitude = -parse_jhd_hm(lines[5])?;
    let latitude = parse_jhd_hm(lines[6])?;
    if !(-90.0..=90.0).contains(&latitude) || !(-180.0..=180.0).contains(&longitude) {
        return Err("Coordinates out of range in .jhd".to_string());
    }
    let altitude = lines.get(7).and_then(|s| s.parse::<f64>().ok()).unwrap_or(0.0);

    let city = lines.get(12).copied().unwrap_or("").trim();
    let country = lines.get(13).copied().unwrap_or("").trim();
    let place = match (city.is_empty(), country.is_empty()) {
        (false, false) => format!("{city}, {country}"),
        (false, true) => city.to_string(),
        _ => {
            let lat_dir = if latitude >= 0.0 { "N" } else { "S" };
            let lon_dir = if longitude >= 0.0 { "E" } else { "W" };
            format!("{:.2}{lat_dir}, {:.2}{lon_dir}", latitude.abs(), longitude.abs())
        }
    };

    Ok(BirthData {
        name: default_name.to_string(),
        year,
        month,
        day,
        hour,
        minute,
        second,
        tz_offset,
        latitude,
        longitude,
        altitude,
        place,
        ayanamsha: "Lahiri".to_string(),
        node_type: "Mean".to_string(),
        horary_seed: None,
        ..Default::default()
    })
}

fn parse_jhd_hms(s: &str) -> Result<(u32, u32, u32), String> {
    let parts: Vec<&str> = s.split('.').collect();
    let h: u32 = parts[0].parse().map_err(|_| "Invalid hour in .jhd")?;
    if parts.len() == 1 {
        return Ok((h.min(23), 0, 0));
    }
    let digits: String = parts[1].chars().filter(|c| c.is_ascii_digit()).collect();
    let frac = format!("{:0<6}", digits);
    let m: u32 = frac[0..2].parse().unwrap_or(0);
    let sec: u32 = frac[2..4].parse().unwrap_or(0);
    Ok((h.min(23), m.min(59), sec.min(59)))
}

fn parse_jhd_hm(s: &str) -> Result<f64, String> {
    let neg = s.starts_with('-');
    let clean = s.trim_start_matches(['-', '+']);
    let parts: Vec<&str> = clean.split('.').collect();
    let deg: f64 = parts[0].parse().map_err(|_| format!("Invalid coordinate '{s}' in .jhd"))?;
    let mins: f64 = if parts.len() > 1 {
        let digits: String = parts[1].chars().filter(|c| c.is_ascii_digit()).collect();
        let frac = format!("{:0<4}", digits);
        let m: f64 = frac[0..2].parse().unwrap_or(0.0);
        let sec: f64 = frac[2..4].parse().unwrap_or(0.0);
        m / 60.0 + sec / 3600.0
    } else {
        0.0
    };
    let val = deg + mins;
    Ok(if neg { -val } else { val })
}

fn format_jhd_hm(val: f64) -> String {
    let sign = if val < 0.0 { "-" } else { "" };
    let abs = val.abs();
    let d = abs.floor() as u32;
    let m = ((abs - d as f64) * 60.0).round() as u32;
    let (d, m) = if m >= 60 { (d + 1, 0) } else { (d, m) };
    format!("{sign}{d}.{m:02}")
}

/// Export BirthData to Jagannatha Hora (.jhd) format
pub fn export_jhd(b: &BirthData) -> String {
    let time_str = format!("{}.{:02}{:02}00", b.hour, b.minute, b.second);
    let tz_jhd = format_jhd_hm(-b.tz_offset);
    let lon_jhd = format_jhd_hm(-b.longitude);
    let lat_jhd = format_jhd_hm(b.latitude);
    let (city, country) = b
        .place
        .split_once(',')
        .map(|(c, k)| (c.trim(), k.trim()))
        .unwrap_or((b.place.as_str(), "India"));

    format!(
        "{}\n{}\n{}\n{}\n{}\n{}\n{}\n{:.1}\n0.000000\n0.000000\n0.000000\n0\n{}\n{}\n",
        b.month, b.day, b.year, time_str, tz_jhd, lon_jhd, lat_jhd, b.altitude, city, country
    )
}
