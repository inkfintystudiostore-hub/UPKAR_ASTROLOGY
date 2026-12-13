pub const RASHI_NAMES: [&str; 12] = [
    "Mesha (Aries)",
    "Vrishabha (Taurus)",
    "Mithuna (Gemini)",
    "Karka (Cancer)",
    "Simha (Leo)",
    "Kanya (Virgo)",
    "Tula (Libra)",
    "Vrishchika (Scorpio)",
    "Dhanu (Sagittarius)",
    "Makara (Capricorn)",
    "Kumbha (Aquarius)",
    "Meena (Pisces)",
];

pub const RASHI_SHORT: [&str; 12] = [
    "Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis",
];

/// Lord index into 0=Sun, 1=Moon, 2=Mars, 3=Mercury, 4=Jupiter, 5=Venus, 6=Saturn
pub const RASHI_LORD_IDX: [usize; 12] = [
    2, // Aries -> Mars
    5, // Taurus -> Venus
    3, // Gemini -> Mercury
    1, // Cancer -> Moon
    0, // Leo -> Sun
    3, // Virgo -> Mercury
    5, // Libra -> Venus
    2, // Scorpio -> Mars
    4, // Sagittarius -> Jupiter
    6, // Capricorn -> Saturn
    6, // Aquarius -> Saturn
    4, // Pisces -> Jupiter
];

pub const PLANET_NAMES: [&str; 9] = [
    "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu",
];

pub const PLANET_ABBR: [&str; 9] = [
    "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke",
];

pub const NAKSHATRA_NAMES: [&str; 27] = [
    "Ashwini",
    "Bharani",
    "Krittika",
    "Rohini",
    "Mrigashira",
    "Ardra",
    "Punarvasu",
    "Pushya",
    "Ashlesha",
    "Magha",
    "Purva Phalguni",
    "Uttara Phalguni",
    "Hasta",
    "Chitra",
    "Swati",
    "Vishakha",
    "Anuradha",
    "Jyeshtha",
    "Mula",
    "Purva Ashadha",
    "Uttara Ashadha",
    "Shravana",
    "Dhanishta",
    "Shatabhisha",
    "Purva Bhadrapada",
    "Uttara Bhadrapada",
    "Revati",
];

pub const NAKSHATRA_LORDS: [&str; 9] = [
    "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury",
];

pub const TITHI_NAMES: [&str; 15] = [
    "Pratipada",
    "Dwitiya",
    "Tritiya",
    "Chaturthi",
    "Panchami",
    "Shashthi",
    "Saptami",
    "Ashtami",
    "Navami",
    "Dashami",
    "Ekadashi",
    "Dwadashi",
    "Trayodashi",
    "Chaturdashi",
    "Purnima",
];

pub const NITYA_YOGAS: [&str; 27] = [
    "Vishkumbha",
    "Priti",
    "Ayushman",
    "Saubhagya",
    "Shobhana",
    "Atiganda",
    "Sukarma",
    "Dhriti",
    "Shula",
    "Ganda",
    "Vriddhi",
    "Dhruva",
    "Vyaghata",
    "Harshana",
    "Vajra",
    "Siddhi",
    "Vyatipata",
    "Variyan",
    "Parigha",
    "Shiva",
    "Siddha",
    "Sadhya",
    "Shubha",
    "Shukla",
    "Brahma",
    "Indra",
    "Vaidhriti",
];

pub const MOVABLE_KARANAS: [&str; 7] = [
    "Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti (Bhadra)",
];

pub const VARA_NAMES: [&str; 7] = [
    "Sunday (Ravivara)",
    "Monday (Somavara)",
    "Tuesday (Mangalavara)",
    "Wednesday (Budhavara)",
    "Thursday (Guruvara)",
    "Friday (Shukravara)",
    "Saturday (Shanivara)",
];

pub const VARA_LORDS: [&str; 7] = [
    "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn",
];

pub const MASA_NAMES: [&str; 12] = [
    "Chaitra",
    "Vaishakha",
    "Jyeshtha",
    "Ashadha",
    "Shravana",
    "Bhadrapada",
    "Ashwin",
    "Kartika",
    "Margashirsha",
    "Pausha",
    "Magha",
    "Phalguna",
];

pub const SAMVATSARAS: [&str; 60] = [
    "Prabhava", "Vibhava", "Shukla", "Pramoda", "Prajapati", "Angirasa", "Shrimukha", "Bhava",
    "Yuva", "Dhatri", "Ishvara", "Bahudhanya", "Pramathi", "Vikrama", "Vrisha", "Chitrabhanu",
    "Subhanu", "Tarana", "Parthiva", "Vyaya", "Sarvajit", "Sarvadhari", "Virodhi", "Vikriti",
    "Khara", "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi", "Hevilambi", "Vilambi",
    "Vikari", "Sharvari", "Plava", "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
    "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi", "Pramadicha", "Ananda",
    "Rakshasa", "Nala", "Pingala", "Kalayukti", "Siddharthi", "Raudra", "Durmati", "Dundubhi",
    "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya",
];

/// Exaltation degree (0..360) for Sun..Saturn
pub const EXALTATION_DEG: [f64; 7] = [
    10.0,  // Sun: 10° Aries
    33.0,  // Moon: 3° Taurus
    298.0, // Mars: 28° Capricorn
    165.0, // Mercury: 15° Virgo
    95.0,  // Jupiter: 5° Cancer
    357.0, // Venus: 27° Pisces
    200.0, // Saturn: 20° Libra
];

/// Exaltation sign (0..11) for Sun..Ketu
pub const EXALTATION_SIGN: [usize; 9] = [0, 1, 9, 5, 3, 11, 6, 1, 7];
pub const DEBILITATION_SIGN: [usize; 9] = [6, 7, 3, 11, 9, 5, 0, 7, 1];

/// Natural friendship matrix for Sun(0)..Saturn(6): 1=Friend, 0=Neutral, -1=Enemy
pub const NAISARGIKA_MAITRI: [[i8; 7]; 7] = [
    // Su, Mo, Ma, Me, Ju, Ve, Sa
    [0, 1, 1, 0, 1, -1, -1],   // Sun
    [1, 0, 0, 1, 0, 0, 0],     // Moon
    [1, 1, 0, -1, 1, 0, 0],    // Mars
    [1, -1, 0, 0, 0, 1, 0],    // Mercury
    [1, 1, 1, -1, 0, -1, 0],   // Jupiter
    [-1, -1, 0, 1, 0, 0, 1],   // Venus
    [-1, -1, -1, 1, 0, 1, 0],  // Saturn
];

pub fn normalize_deg(deg: f64) -> f64 {
    let mut d = deg % 360.0;
    if d < 0.0 {
        d += 360.0;
    }
    d
}

pub fn format_dms(deg: f64) -> String {
    let d_abs = deg.abs();
    let d = d_abs.floor() as u32;
    let m_f = (d_abs - d as f64) * 60.0;
    let m = m_f.floor() as u32;
    let s = ((m_f - m as f64) * 60.0).round() as u32;
    let (d, m, s) = if s >= 60 {
        if m + 1 >= 60 {
            (d + 1, 0, 0)
        } else {
            (d, m + 1, 0)
        }
    } else {
        (d, m, s)
    };
    format!("{:02}°{:02}'{:02}\"", d, m, s)
}

pub fn planet_dignity(p_idx: usize, rashi: usize, deg_in_rashi: f64) -> String {
    if p_idx >= 7 {
        if rashi == EXALTATION_SIGN[p_idx] {
            return "Exalted".to_string();
        }
        if rashi == DEBILITATION_SIGN[p_idx] {
            return "Debilitated".to_string();
        }
        return "Neutral".to_string();
    }

    if rashi == DEBILITATION_SIGN[p_idx] {
        return "Debilitated".to_string();
    }

    // Moon in Taurus (0-3° Exalted, 3-30° Moolatrikona) & Mercury in Virgo (0-15° Exalted, 15-20° Moolatrikona, 20-30° Own Sign)
    let is_exalted = match p_idx {
        1 => rashi == 1 && deg_in_rashi <= 3.0,
        3 => rashi == 5 && deg_in_rashi <= 15.0,
        _ => rashi == EXALTATION_SIGN[p_idx],
    };
    if is_exalted {
        return "Exalted".to_string();
    }

    // Moolatrikona ranges (D-1)
    let is_mt = match p_idx {
        0 => rashi == 4 && deg_in_rashi <= 20.0,
        1 => rashi == 1 && deg_in_rashi > 3.0,
        2 => rashi == 0 && deg_in_rashi <= 12.0,
        3 => rashi == 5 && deg_in_rashi > 15.0 && deg_in_rashi <= 20.0,
        4 => rashi == 8 && deg_in_rashi <= 10.0,
        5 => rashi == 6 && deg_in_rashi <= 15.0,
        6 => rashi == 10 && deg_in_rashi <= 20.0,
        _ => false,
    };
    if is_mt {
        return "Moolatrikona".to_string();
    }

    let sign_lord = RASHI_LORD_IDX[rashi];
    if sign_lord == p_idx {
        return "Own Sign".to_string();
    }

    match NAISARGIKA_MAITRI[p_idx][sign_lord] {
        1 => "Friend".to_string(),
        0 => "Neutral".to_string(),
        _ => "Enemy".to_string(),
    }
}

/// Sign-based dignity for divisional charts (no D-1 Moolatrikona degree ranges)
pub fn varga_planet_dignity(p_idx: usize, rashi: usize) -> String {
    if p_idx >= 7 {
        if rashi == EXALTATION_SIGN[p_idx] {
            return "Exalted".to_string();
        }
        if rashi == DEBILITATION_SIGN[p_idx] {
            return "Debilitated".to_string();
        }
        return "Neutral".to_string();
    }

    if rashi == EXALTATION_SIGN[p_idx] {
        return "Exalted".to_string();
    }
    if rashi == DEBILITATION_SIGN[p_idx] {
        return "Debilitated".to_string();
    }

    let sign_lord = RASHI_LORD_IDX[rashi];
    if sign_lord == p_idx {
        return "Own Sign".to_string();
    }

    match NAISARGIKA_MAITRI[p_idx][sign_lord] {
        1 => "Friend".to_string(),
        0 => "Neutral".to_string(),
        _ => "Enemy".to_string(),
    }
}

pub fn is_combust(p_idx: usize, planet_lon: f64, sun_lon: f64, retrograde: bool) -> bool {
    if p_idx == 0 || p_idx >= 7 {
        return false;
    }
    let diff = (planet_lon - sun_lon).abs();
    let ang = if diff > 180.0 { 360.0 - diff } else { diff };
    let orb = match p_idx {
        1 => 12.0,
        2 => 17.0,
        3 => if retrograde { 12.0 } else { 14.0 },
        4 => 11.0,
        5 => if retrograde { 8.0 } else { 10.0 },
        6 => 15.0,
        _ => 0.0,
    };
    ang < orb
}
