use chrono::{Datelike, Duration, NaiveDate};
use swisseph::{Body, CalcFlags, CalendarType, HouseSystem};

use crate::constants::*;
use crate::ephemeris::*;
use crate::models::*;
use crate::strengths::{
    compute_ashtakavarga_with_options, compute_avasthas_full, compute_bhava_bala,
    compute_shadbala_with_mc, compute_vimsopaka,
};
use crate::vargas::varga_rashi;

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

const DEFAULT_DAYS_PER_YEAR: f64 = 365.2425;
const SIDEREAL_YEAR_DAYS: f64 = 365.256363;

/// Helper to fetch sidereal longitude with Aryabhatt Lahiri offset applied when active.
fn sid_lon(
    eph: &swisseph::Ephemeris,
    jd: f64,
    body: Body,
    is_lahiri: bool,
) -> Result<f64, String> {
    let raw = eph
        .calc_ut(jd, body, CalcFlags::SIDEREAL)
        .map_err(|e| format!("Sidereal calc err ({body:?}): {e:?}"))?
        .data[0];
    let off = if is_lahiri {
        aryabhatt_lahiri_ayanamsha_offset_deg(jd)
    } else {
        0.0
    };
    Ok(normalize_deg(raw - off))
}

/// Lookup active (Mahadasha, Antardasha) directly from precomputed DashaPeriod list (exact Calendar360 match).
fn find_active_vim_md_ad(vim_mahas: &[DashaPeriod], jd: f64) -> Option<(String, String)> {
    for md in vim_mahas {
        if jd >= md.start_jd && jd < md.end_jd {
            for ad in &md.sub_periods {
                if jd >= ad.start_jd && jd < ad.end_jd {
                    return Some((md.lord.clone(), ad.lord.clone()));
                }
            }
            return Some((md.lord.clone(), md.lord.clone()));
        }
    }
    None
}

/// Fast O(1) lookup of active (Mahadasha, Antardasha) at exact Julian Day UT (supports Calendar360 & JD modes)
fn active_vimshottari_for_birth(
    birth: &BirthData,
    natal_jd: f64,
    moon_lon: f64,
    target_jd: f64,
    days_per_year: f64,
    use_cal360: bool,
) -> (String, String) {
    let nak_span = 360.0 / 27.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let start_idx = nak_idx % 9;
    let balance = 1.0 - ((moon_lon % nak_span) / nak_span);

    let elapsed_yrs = if use_cal360 {
        (crate::dashas::local_jd_to_cal360_yr(target_jd, birth.tz_offset)
            - crate::dashas::birth_to_cal360_yr(birth))
        .max(0.0)
    } else {
        ((target_jd - natal_jd) / days_per_year).max(0.0)
    };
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

/// Parashara Graha Drishti (special + 7th aspects) from `from_rashi` onto `target_rashi`
fn planet_aspects_rashi(p_idx: usize, from_rashi: usize, target_rashi: usize) -> bool {
    let h = ((target_rashi + 12 - from_rashi) % 12) + 1;
    match p_idx {
        2 => matches!(h, 4 | 7 | 8),       // Mars
        4 | 7 | 8 => matches!(h, 5 | 7 | 9), // Jupiter, Rahu, Ketu
        6 => matches!(h, 3 | 7 | 10),      // Saturn
        _ => h == 7,                       // Sun, Moon, Mercury, Venus
    }
}

fn badhaka_house(lagna_rashi: usize) -> usize {
    match lagna_rashi % 3 {
        0 => 11, // Movable (Chara) -> 11th
        1 => 9,  // Fixed (Sthira) -> 9th
        _ => 7,  // Dual (Dwiswabhava) -> 7th
    }
}

fn is_natural_benefic(p_idx: usize, planets: &[PlanetPosition]) -> bool {
    match p_idx {
        4 | 5 => true, // Jupiter, Venus
        3 => true,     // Mercury (treated benefic by default)
        1 => {
            // Waxing Moon (Shukla Paksha)
            let diff = normalize_deg(planets[1].longitude - planets[0].longitude);
            diff > 0.0 && diff < 180.0
        }
        _ => false,
    }
}

/// Classical Neecha Bhanga check for a debilitated planet
fn has_neecha_bhanga(p_idx: usize, lagna_rashi: usize, planets: &[PlanetPosition]) -> bool {
    if p_idx >= 7 {
        return false;
    }
    let p = &planets[p_idx];
    if p.dignity != "Debilitated" {
        return false;
    }
    // 1. Exalted in D9 Navamsha
    let d9_r = varga_rashi(p.longitude, 9);
    if d9_r == EXALTATION_SIGN[p_idx] {
        return true;
    }
    // 2. Dispositor of debilitation sign or exaltation lord is in Kendra from Lagna or Moon
    let moon_r = planets[1].rashi;
    let disp_idx = RASHI_LORD_IDX[p.rashi];
    let ex_lord_idx = RASHI_LORD_IDX[EXALTATION_SIGN[p_idx]];
    let in_kendra = |r: usize, base: usize| {
        let h = ((r + 12 - base) % 12) + 1;
        matches!(h, 1 | 4 | 7 | 10)
    };
    for &idx in &[disp_idx, ex_lord_idx] {
        let r = planets[idx].rashi;
        if in_kendra(r, lagna_rashi) || in_kendra(r, moon_r) {
            return true;
        }
    }
    false
}

/// Panchadha Maitri (5-fold friendship): -2 (Adhi Shatru) .. +2 (Adhi Mitra)
fn panchadha_maitri(p1_idx: usize, p2_idx: usize, planets: &[PlanetPosition]) -> i32 {
    if p1_idx >= 7 || p2_idx >= 7 || p1_idx == p2_idx {
        return 0;
    }
    let nat = NAISARGIKA_MAITRI[p1_idx][p2_idx] as i32;
    let dist = ((planets[p2_idx].rashi + 12 - planets[p1_idx].rashi) % 12) + 1;
    let temp = if matches!(dist, 2 | 3 | 4 | 10 | 11 | 12) { 1 } else { -1 };
    nat + temp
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

/// Score a regular planet (0..6) for Lagna-specific Parashara strength:
/// Yogakaraka / Kendra-Trikona / Dusthana, Kendradhipati Dosha, natal house,
/// D1 dignity, Neecha Bhanga, D9 Navamsha dignity, Vargottama, Combustion, Shadbala.
fn score_regular_planet(
    p_idx: usize,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
    vimsopaka: &[VimsopakaEntry],
    avasthas: &[PlanetAvasthaEntry],
) -> (i32, String) {
    let p = &planets[p_idx];
    let owned_houses: Vec<usize> = (0..12)
        .filter(|&h| RASHI_LORD_IDX[(lagna_rashi + h) % 12] == p_idx)
        .map(|h| h + 1)
        .collect();

    let owns_lagna = owned_houses.contains(&1);
    let owns_trikona = owned_houses.iter().any(|&h| matches!(h, 5 | 9));
    let owns_kendra = owned_houses.iter().any(|&h| matches!(h, 4 | 7 | 10));
    let owns_dhana = owned_houses.iter().any(|&h| matches!(h, 2 | 11));
    let owns_dusthana = owned_houses.iter().any(|&h| matches!(h, 6 | 8 | 12));
    let nat_benefic = is_natural_benefic(p_idx, planets);

    let (mut score, mut role_tag) = if owns_kendra && owns_trikona {
        (14, "Yogakaraka".to_string())
    } else if owns_lagna {
        (11, "Lagna Lord".to_string())
    } else if owns_trikona {
        (9, "Trikona Lord".to_string())
    } else if owns_kendra && !owns_dusthana {
        // Kendradhipati Dosha: natural benefics owning only Kendras lose benefic edge
        if nat_benefic {
            (2, "Kendra Lord (Kendradhipati)".to_string())
        } else {
            (6, "Kendra Lord".to_string())
        }
    } else if owns_dhana && !owns_dusthana {
        (5, "Dhana/Labha Lord".to_string())
    } else if owns_dusthana {
        (-6, "Dusthana Lord".to_string())
    } else {
        (2, "Functional Neutral".to_string())
    };

    // Natal house placement of the dasha lord itself
    match p.house {
        1 | 5 | 9 | 10 | 11 => score += 3,
        4 | 7 | 2 => score += 1,
        6 | 8 | 12 => score -= 4,
        _ => {}
    }

    // Natal dignity + Neecha Bhanga Raja Yoga
    let nb = has_neecha_bhanga(p_idx, lagna_rashi, planets);
    score += match p.dignity.as_str() {
        "Exalted" | "Moolatrikona" => 5,
        "Own Sign" => 4,
        "Friend" => 2,
        "Enemy" => -2,
        "Debilitated" => {
            if nb {
                role_tag.push_str(" · Neecha Bhanga");
                1
            } else {
                -5
            }
        }
        _ => 0,
    };

    // D9 Navamsha dignity confirmation
    let d9_r = varga_rashi(p.longitude, 9);
    score += match varga_planet_dignity(p_idx, d9_r).as_str() {
        "Exalted" | "Own Sign" => 3,
        "Friend" => 1,
        "Debilitated" => -3,
        "Enemy" => -1,
        _ => 0,
    };

    if p.vargottama {
        score += 2;
    }
    if p.combust {
        score -= 3;
    }

    // Shadbala strength ratio
    if let Some(sb) = shadbala.get(p_idx) {
        if sb.ratio >= 1.2 {
            score += 3;
        } else if sb.ratio >= 1.0 {
            score += 1;
        } else if sb.ratio < 0.85 {
            score -= 3;
        }
    }

    // Vimsopaka Bala (16-varga backing) & Baladi/Deeptadi Avastha delivery capacity
    if let Some(v) = vimsopaka.get(p_idx) {
        if v.shodashavarga >= 15.0 {
            score += 2;
        } else if v.shodashavarga >= 12.5 {
            score += 1;
        } else if v.shodashavarga < 9.0 {
            score -= 2;
        }
    }
    if let Some(a) = avasthas.get(p_idx) {
        if a.baladi.starts_with("Yuva") {
            score += 1;
        } else if a.baladi.starts_with("Mrita") {
            score -= 1;
        }
        if a.deeptadi.starts_with("Khala") {
            score -= 1;
        }
    }

    (score.clamp(-14, 22), role_tag)
}

/// Cached variant of `natal_dasha_lord_score` reusing precomputed Vimsopaka & Avasthas.
fn natal_dasha_lord_score_cached(
    lord: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
    vimsopaka: &[VimsopakaEntry],
    avasthas: &[PlanetAvasthaEntry],
) -> (i32, String) {
    let Some(p_idx) = PLANET_NAMES.iter().position(|&n| n == lord) else {
        return (0, String::new());
    };
    if p_idx < 7 {
        return score_regular_planet(p_idx, lagna_rashi, planets, shadbala, vimsopaka, avasthas);
    }

    // Rahu/Ketu: Parashara hierarchy — conjunct planets, aspecting planets, sign dispositor, nakshatra lord
    let p = &planets[p_idx];
    let disp_idx = RASHI_LORD_IDX[p.rashi];
    let (disp_sc, disp_tag) = score_regular_planet(disp_idx, lagna_rashi, planets, shadbala, vimsopaka, avasthas);

    let conjunct: Vec<usize> = (0..7)
        .filter(|&i| planets[i].rashi == p.rashi)
        .collect();
    let aspecting: Vec<usize> = (0..7)
        .filter(|&i| planets[i].rashi != p.rashi && planet_aspects_rashi(i, planets[i].rashi, p.rashi))
        .collect();

    let nak_lord_idx = PLANET_NAMES
        .iter()
        .position(|&n| n == p.nakshatra_lord)
        .filter(|&i| i < 7);

    let mut weighted_sum = 0.0;
    let mut weight_total = 0.0;

    if !conjunct.is_empty() {
        let c_avg: f64 = conjunct
            .iter()
            .map(|&i| score_regular_planet(i, lagna_rashi, planets, shadbala, vimsopaka, avasthas).0 as f64)
            .sum::<f64>()
            / conjunct.len() as f64;
        weighted_sum += c_avg * 0.45;
        weight_total += 0.45;
    }
    if !aspecting.is_empty() {
        let a_avg: f64 = aspecting
            .iter()
            .map(|&i| score_regular_planet(i, lagna_rashi, planets, shadbala, vimsopaka, avasthas).0 as f64)
            .sum::<f64>()
            / aspecting.len() as f64;
        weighted_sum += a_avg * 0.20;
        weight_total += 0.20;
    }
    if let Some(nl) = nak_lord_idx {
        let (nl_sc, _) = score_regular_planet(nl, lagna_rashi, planets, shadbala, vimsopaka, avasthas);
        weighted_sum += nl_sc as f64 * 0.15;
        weight_total += 0.15;
    }
    let disp_w = (1.0_f64 - weight_total).max(0.25);
    weighted_sum += disp_sc as f64 * disp_w;
    weight_total += disp_w;

    let mut score = (weighted_sum / weight_total).round() as i32;
    // Own house placement (3, 6, 10, 11 strong for Rahu/Ketu)
    match p.house {
        3 | 6 | 10 | 11 => score += 3,
        1 | 5 | 9 => score += 1,
        8 | 12 => score -= 3,
        _ => {}
    }
    if p.dignity == "Exalted" {
        score += 3;
    } else if p.dignity == "Debilitated" {
        score -= 3;
    }

    let conj_note = if !conjunct.is_empty() {
        let names: Vec<&str> = conjunct.iter().map(|&i| PLANET_ABBR[i]).collect();
        format!(" +{}", names.join("/"))
    } else {
        String::new()
    };
    let tag = format!("Node via {}{conj_note} ({disp_tag})", PLANET_NAMES[disp_idx]);
    (score.clamp(-14, 22), tag)
}

/// Lagna-specific Parashara scoring for a dasha lord:
/// combines Yogakaraka / Kendra-Trikona / Dusthana lordship, Kendradhipati Dosha,
/// Neecha Bhanga, D9 Navamsha confirmation, Vargottama/Combustion, Shadbala,
/// and Parashara node rules (conjunctions + aspects + dispositor + nakshatra lord).
pub(crate) fn natal_dasha_lord_score(
    lord: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
) -> (i32, String) {
    let vims = compute_vimsopaka(planets);
    let avas = compute_avasthas_full(planets.first().unwrap_or(&planets[0]), planets, 0.0, 0.0);
    natal_dasha_lord_score_cached(lord, lagna_rashi, planets, shadbala, &vims, &avas)
}

/// Mutual angular relationship, Panchadha Maitri, and Kendra-Trikona Raja Yoga between MD and AD lords
fn md_ad_relation_score(md: &str, ad: &str, lagna_rashi: usize, planets: &[PlanetPosition]) -> i32 {
    let m_idx = PLANET_NAMES.iter().position(|&n| n == md);
    let a_idx = PLANET_NAMES.iter().position(|&n| n == ad);
    let (Some(mi), Some(ai)) = (m_idx, a_idx) else {
        return 0;
    };
    let m = &planets[mi];
    let a = &planets[ai];
    let dist = ((a.rashi + 12 - m.rashi) % 12) + 1;
    let mut sc = match dist {
        1 | 5 | 9 => 4,  // Conjunction / Navapanchama
        4 | 7 | 10 => 2, // Kendra
        3 | 11 => 1,     // Upachaya
        6 | 8 => -5,     // Shadashtaka
        _ => -3,         // 2/12 Dwirdwadasha
    };

    // Panchadha Maitri (5-fold friendship)
    let eval_m = if mi >= 7 { RASHI_LORD_IDX[m.rashi] } else { mi };
    let eval_a = if ai >= 7 { RASHI_LORD_IDX[a.rashi] } else { ai };
    sc += panchadha_maitri(eval_m, eval_a, planets);

    // Natal Kendra-Trikona Raja Yoga connection between MD & AD lords
    if eval_m != eval_a {
        let owns_k = |idx: usize| (0..12).any(|h| matches!(h + 1, 1 | 4 | 7 | 10) && RASHI_LORD_IDX[(lagna_rashi + h) % 12] == idx);
        let owns_t = |idx: usize| (0..12).any(|h| matches!(h + 1, 1 | 5 | 9) && RASHI_LORD_IDX[(lagna_rashi + h) % 12] == idx);
        let kt_pair = (owns_k(eval_m) && owns_t(eval_a)) || (owns_t(eval_m) && owns_k(eval_a));
        let linked = m.rashi == a.rashi
            || (planet_aspects_rashi(mi, m.rashi, a.rashi) && planet_aspects_rashi(ai, a.rashi, m.rashi));
        if kt_pair && linked {
            sc += 3;
        }
    }

    sc.clamp(-8, 9)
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
/// incorporating divisional chart (Varga) confirmation, Dhaiya, Maraka/Badhaka, and nodal transits.
#[allow(clippy::too_many_arguments)]
fn compute_domain_scores(
    base_score: i32,
    md: &str,
    ad: &str,
    lagna_rashi: usize,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
    bhava_bala: &[BhavaBalaEntry],
    av: &AshtakavargaResult,
    jup_r: usize,
    sat_r: usize,
    rahu_r: Option<usize>,
    sade_sati: bool,
    sat_h_from_moon: usize,
) -> DomainScores {
    let (sav_hi, sav_lo): (u16, u16) = if av.sav_total > 350 { (34, 28) } else { (30, 24) };
    let badhaka_h = badhaka_house(lagna_rashi);
    let score_domain = |primary_house: usize,
                        support_houses: &[usize],
                        karaka_idx: usize,
                        varga_d: u32,
                        health_mode: bool|
     -> u8 {
        let mut sc = base_score;
        let house_rashi = (lagna_rashi + primary_house - 1) % 12;
        let lord_idx = RASHI_LORD_IDX[house_rashi];
        let lord_p = &planets[lord_idx];

        // 1. Natal strength of primary house lord, Varga confirmation & karaka
        match lord_p.dignity.as_str() {
            "Exalted" | "Moolatrikona" | "Own Sign" => sc += 5,
            "Friend" => sc += 2,
            "Debilitated" => sc += if has_neecha_bhanga(lord_idx, lagna_rashi, planets) { 0 } else { -5 },
            "Enemy" => sc -= 3,
            _ => {}
        }
        // Varga (D10/D9/D4/D2/D6/D20) confirmation of house lord
        let lord_varga_r = varga_rashi(lord_p.longitude, varga_d);
        match varga_planet_dignity(lord_idx, lord_varga_r).as_str() {
            "Exalted" | "Own Sign" => sc += 3,
            "Friend" => sc += 1,
            "Debilitated" => sc -= 3,
            "Enemy" => sc -= 1,
            _ => {}
        }
        if let Some(sb) = shadbala.get(lord_idx) {
            if sb.ratio >= 1.15 {
                sc += 3;
            } else if sb.ratio < 0.85 {
                sc -= 3;
            }
        }
        // Bhava Bala rank modulation for primary house (1..12)
        if let Some(bb) = bhava_bala.get(primary_house.saturating_sub(1)) {
            if bb.rank <= 3 {
                sc += 3;
            } else if bb.rank >= 10 {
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

        // 3. Transit Jupiter / Saturn / Rahu aspecting primary house + SAV strength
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
        if let Some(rr) = rahu_r {
            let ketu_r = (rr + 6) % 12;
            if rr == house_rashi || ketu_r == house_rashi {
                if primary_house == 10 || primary_house == 11 {
                    sc += 3; // Rahu drives worldly ambition in H10/H11
                } else if health_mode || primary_house == 7 || primary_house == 4 {
                    sc -= 4; // Nodal disturbance on Lagna, 7th, or 4th
                }
            }
        }
        if av.sav[house_rashi] >= sav_hi {
            sc += 4;
        } else if av.sav[house_rashi] <= sav_lo {
            sc -= 4;
        }

        // 4. Health-specific stress checks (6/8/12 + Maraka/Badhaka dasha, Sade Sati, Dhaiya, Ashtama Shani)
        if health_mode {
            if planet_activates_houses(md, lagna_rashi, planets, &[6, 8, 12]) {
                sc -= 7;
            }
            if planet_activates_houses(ad, lagna_rashi, planets, &[6, 8, 12]) {
                sc -= 5;
            }
            if planet_activates_houses(md, lagna_rashi, planets, &[2, 7, badhaka_h]) {
                sc -= 4;
            }
            if sade_sati {
                sc -= 6;
            }
            if sat_h_from_moon == 8 {
                sc -= 7;
            } else if sat_h_from_moon == 4 {
                sc -= 5; // Dhaiya / Kantaka Shani
            }
        }

        sc.clamp(18, 98) as u8
    };

    let career = score_domain(10, &[10, 6, 11, 1], 0, 10, false);
    let wealth = score_domain(2, &[2, 11, 5, 9], 4, 2, false);
    let love = score_domain(7, &[7, 5, 11], 5, 9, false);
    let health = score_domain(1, &[1, 5, 9], 0, 6, true);
    let home = score_domain(4, &[4, 2, 11], 1, 4, false);
    let spiritual = score_domain(9, &[9, 12, 5], 4, 20, false);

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

/// Extract planet name from Yogini label like "Mangala (Moon)" -> "Moon"
fn yogini_planet_name(label: &str) -> &str {
    if let (Some(s), Some(e)) = (label.find('('), label.find(')')) {
        if e > s + 1 {
            return &label[s + 1..e];
        }
    }
    label
}

/// Find active dasha period lord at `jd`
fn find_active_dasha_lord(periods: &[DashaPeriod], jd: f64) -> Option<String> {
    for p in periods {
        if jd >= p.start_jd && jd < p.end_jd {
            return Some(p.lord.clone());
        }
    }
    periods.last().map(|p| p.lord.clone())
}

/// Score Jaimini Chara Dasha rashi (house from Lagna + benefic/AK occupancy)
fn chara_rashi_score(chara_label: &str, lagna_rashi: usize, planets: &[PlanetPosition]) -> i32 {
    let r_idx = RASHI_NAMES
        .iter()
        .position(|&n| n == chara_label || chara_label.contains(n))
        .or_else(|| RASHI_SHORT.iter().position(|&s| chara_label.contains(s)));
    let Some(r) = r_idx else {
        return 0;
    };
    let h = ((r + 12 - lagna_rashi) % 12) + 1;
    let mut sc = match h {
        1 | 5 | 9 | 10 | 11 => 3,
        2 | 4 | 7 => 1,
        6 | 8 | 12 => -3,
        _ => 0,
    };
    for p in planets.iter().take(7) {
        if p.rashi == r {
            if p.karaka == "AK" || p.karaka == "AmK" {
                sc += 2;
            }
            if matches!(p.name.as_str(), "Jupiter" | "Venus") {
                sc += 1;
            }
        }
    }
    sc.clamp(-5, 6)
}

/// Compute exact Solar Return JD (Sun sidereal longitude == natal Sun) and Varsha Lagna rashi
/// using the target year's SE 1.50 Delta-T ephemeris and Aryabhatt Lahiri offset when active.
fn compute_solar_return_lagna(
    natal_eph: &swisseph::Ephemeris,
    ayanamsha: &str,
    is_lahiri: bool,
    natal_jd: f64,
    natal_sun_lon: f64,
    natal_lagna_rashi: usize,
    age: i32,
    lat: f64,
    lon: f64,
) -> (f64, usize, Option<swisseph::Ephemeris>) {
    if age <= 0 {
        return (natal_jd, natal_lagna_rashi, None);
    }
    let mut jd = natal_jd + age as f64 * SIDEREAL_YEAR_DAYS;
    let Ok(yr_eph) = make_ephemeris_for_jd(ayanamsha, jd) else {
        return (jd, (natal_lagna_rashi + (age as usize * 3)) % 12, None);
    };
    let eph = &yr_eph;
    for _ in 0..8 {
        let Ok(res) = eph.calc_ut(jd, Body::Sun, CalcFlags::SPEED | CalcFlags::SIDEREAL) else {
            break;
        };
        let ay_off = if is_lahiri {
            aryabhatt_lahiri_ayanamsha_offset_deg(jd)
        } else {
            0.0
        };
        let cur_lon = normalize_deg(res.data[0] - ay_off);
        let speed = res.data[3].max(0.9);
        let mut diff = natal_sun_lon - cur_lon;
        if diff > 180.0 {
            diff -= 360.0;
        }
        if diff < -180.0 {
            diff += 360.0;
        }
        if diff.abs() < 1e-4 {
            break;
        }
        jd += diff / speed;
    }
    let ay_off = if is_lahiri {
        aryabhatt_lahiri_ayanamsha_offset_deg(jd)
    } else {
        0.0
    };
    let v_lagna = eph
        .houses_ex(jd, CalcFlags::SIDEREAL, lat, lon, HouseSystem::WholeSign)
        .map(|h| ((normalize_deg(h.ascmc.ascendant - ay_off) / 30.0).floor() as usize) % 12)
        .unwrap_or((natal_lagna_rashi + (age as usize * 3)) % 12);
    let _ = natal_eph;
    (jd, v_lagna, Some(yr_eph))
}

/// Check classical Gochara Vedha (obstruction) for Jupiter (4) or Saturn (6).
/// `other_bodies` is slice of `(planet_idx, house_from_moon)`.
fn check_gochara_vedha(
    p_idx: usize,
    h_from_moon: usize,
    other_bodies: &[(usize, usize)],
) -> Option<&'static str> {
    let vedha_h = match p_idx {
        4 => match h_from_moon {
            2 => Some(12),
            5 => Some(4),
            7 => Some(3),
            9 => Some(10),
            11 => Some(8),
            _ => None,
        },
        6 => match h_from_moon {
            3 => Some(12),
            6 => Some(9),
            11 => Some(5),
            _ => None,
        },
        _ => None,
    }?;

    for &(other_idx, other_h) in other_bodies {
        if other_idx == p_idx {
            continue;
        }
        // Classical exemption: Sun & Saturn do not cause Vedha to each other
        if (p_idx == 6 && other_idx == 0) || (p_idx == 0 && other_idx == 6) {
            continue;
        }
        if other_h == vedha_h {
            return Some(PLANET_NAMES[other_idx]);
        }
    }
    None
}

pub fn compute_predictions(req: &PredictionRequest) -> Result<PredictionResponse, String> {
    let b = &req.birth_data;
    let use_cal360 = b.effective_dasha_year_mode() == "Calendar360"
        && req.dasha_year_days.is_none_or(|d| (d - 360.0).abs() < 0.01);
    let days_per_year = req
        .dasha_year_days
        .filter(|&d| (350.0..=370.0).contains(&d))
        .unwrap_or_else(|| {
            if b.effective_dasha_year_mode() == "Savana360" {
                360.0
            } else {
                DEFAULT_DAYS_PER_YEAR
            }
        });
    let natal_jd = birth_to_jd_ut(b);
    let is_lahiri = is_lahiri_ayanamsha(&b.ayanamsha);
    let eph = make_ephemeris_for_jd(&b.ayanamsha, natal_jd)?;
    let (natal_lagna, mut natal_planets, _) =
        compute_positions(&eph, natal_jd, b.latitude, b.longitude, &b.node_type)?;
    apply_node_dignity(&mut natal_planets, &b.node_dignity_mode);
    let (natal_sr, natal_ss) =
        compute_sunrise_sunset_mode(&eph, natal_jd, b.tz_offset, b.latitude, b.longitude, b.altitude, &b.sunrise_mode);
    let ay_offset = if is_lahiri {
        aryabhatt_lahiri_ayanamsha_offset_deg(natal_jd)
    } else {
        0.0
    };
    let mc_sid = eph
        .houses_ex2(natal_jd, CalcFlags::SIDEREAL, b.latitude, b.longitude, HouseSystem::WholeSign)
        .ok()
        .map(|h| normalize_deg(h.ascmc.mc - ay_offset));
    let natal_shadbala =
        compute_shadbala_with_mc(&natal_lagna, &natal_planets, natal_jd, natal_sr, natal_ss, mc_sid);
    let natal_vims = compute_vimsopaka(&natal_planets);
    let natal_avas = compute_avasthas_full(&natal_lagna, &natal_planets, natal_jd, natal_sr);
    let natal_chalit =
        compute_bhava_chalit(&eph, natal_jd, b.latitude, b.longitude, &natal_lagna, &natal_planets);
    let natal_bhava_bala =
        compute_bhava_bala(&natal_lagna, &natal_planets, &natal_shadbala, &natal_chalit);
    let av = compute_ashtakavarga_with_options(&natal_lagna, &natal_planets, b.sav_include_lagna);
    let (sav_hi, sav_lo): (u16, u16) = if av.sav_total > 350 { (34, 28) } else { (30, 24) };
    let natal_moon = &natal_planets[1];
    let all_dashas = crate::dashas::compute_all_dashas(b, &natal_lagna, &natal_planets);
    let vim_mahas = all_dashas
        .iter()
        .find(|d| d.system_name.contains("Vimshottari"))
        .map(|d| d.mahadashas.as_slice())
        .unwrap_or(&[]);
    let lookup_md_ad = |target_jd: f64| -> (String, String) {
        if use_cal360 {
            if let Some(pair) = find_active_vim_md_ad(vim_mahas, target_jd) {
                return pair;
            }
        }
        active_vimshottari_for_birth(b, natal_jd, natal_moon.longitude, target_jd, days_per_year, use_cal360)
    };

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
    let day_eph = make_ephemeris_for_jd(&b.ayanamsha, day_jd)?;
    let (sr_jd, ss_jd) = compute_sunrise_sunset_mode(&day_eph, day_jd, b.tz_offset, b.latitude, b.longitude, b.altitude, &b.sunrise_mode);
    let (day_lagna, day_planets, ayanamsa) =
        compute_positions(&day_eph, day_jd, b.latitude, b.longitude, &b.node_type)?;
    let day_panchanga = compute_panchanga_with_masa_mode(
        day_jd,
        b.tz_offset,
        sr_jd,
        ss_jd,
        day_planets[0].longitude,
        day_planets[1].longitude,
        ayanamsa,
        req.target_year,
        &b.masa_mode,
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
    let (focus_md, focus_ad) = lookup_md_ad(day_jd);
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
        let m_lon = sid_lon(&day_eph, jd, Body::Moon, is_lahiri)?;
        let s_lon = sid_lon(&day_eph, jd, Body::Sun, is_lahiri)?;
        let m_rashi = (m_lon / 30.0).floor() as usize % 12;
        let m_nak = (m_lon / (360.0 / 27.0)).floor() as usize % 27;
        let h_from_moon = ((m_rashi + 12 - natal_moon.rashi) % 12) + 1;
        let tara_idx = ((m_nak + 27 - natal_moon.nakshatra) % 27) % 9;
        let tara_good = matches!(tara_idx, 1 | 3 | 5 | 7 | 8);
        let chandra_good = matches!(h_from_moon, 1 | 3 | 6 | 7 | 10 | 11);
        let sav_b = av.sav[m_rashi];
        let moon_bav = av.bav[1].bindus[m_rashi];
        let (md, ad) = lookup_md_ad(jd);
        let md_theme = dasha_lord_theme(&md);
        let (md_bonus, md_role) = natal_dasha_lord_score_cached(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let (ad_bonus, _) = natal_dasha_lord_score_cached(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let rel_bonus = md_ad_relation_score(&md, &ad, natal_lagna.rashi, &natal_planets);

        let mut score: i32 = 50 + md_bonus / 2 + ad_bonus / 4 + rel_bonus / 2;
        score += if tara_good { 13 } else { -11 };
        score += if chandra_good { 12 } else { -7 };
        if h_from_moon == 8 { score -= 14; } // Chandrashtama
        if sav_b >= sav_hi { score += 6; } else if sav_b <= sav_lo { score -= 5; }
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
            compute_sunrise_sunset_mode(&day_eph, jd, b.tz_offset, b.latitude, b.longitude, b.altitude, &b.sunrise_mode)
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
        let sun_lon_m = sid_lon(&day_eph, jd, Body::Sun, is_lahiri)?;
        let jup_lon_m = sid_lon(&day_eph, jd, Body::Jupiter, is_lahiri)?;
        let sat_lon_m = sid_lon(&day_eph, jd, Body::Saturn, is_lahiri)?;
        let sun_r = (sun_lon_m / 30.0).floor() as usize % 12;
        let jup_r = (jup_lon_m / 30.0).floor() as usize % 12;
        let sat_r = (sat_lon_m / 30.0).floor() as usize % 12;

        let sun_h = ((sun_r + 12 - natal_moon.rashi) % 12) + 1;
        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;

        let (md, ad) = lookup_md_ad(jd);
        let md_theme = dasha_lord_theme(&md);
        let (md_bonus, md_role) = natal_dasha_lord_score_cached(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let (ad_bonus, _) = natal_dasha_lord_score_cached(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let rel_bonus = md_ad_relation_score(&md, &ad, natal_lagna.rashi, &natal_planets);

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
        if av.sav[sun_r] >= sav_hi { sc += 3; } else if av.sav[sun_r] <= sav_lo { sc -= 2; }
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
            &natal_bhava_bala,
            &av,
            jup_r,
            sat_r,
            None,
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
    // 4. 100-YEAR LIFE CHART (Age 0..100, Quarterly Integration + True Varshaphala + Vedha + Multi-Dasha)
    // -----------------------------------------------------------------------
    let node_body = if b.node_type == "True" {
        Body::TrueNode
    } else {
        Body::MeanNode
    };
    let yogini_mahas = all_dashas
        .iter()
        .find(|d| d.system_name.contains("Yogini"))
        .map(|d| d.mahadashas.as_slice())
        .unwrap_or(&[]);
    let chara_mahas = all_dashas
        .iter()
        .find(|d| d.system_name.contains("Chara"))
        .map(|d| d.mahadashas.as_slice())
        .unwrap_or(&[]);
    let natal_sun_lon = natal_planets[0].longitude;

    let mut hundred_year = Vec::with_capacity(101);
    for age in 0..=100i32 {
        let yr = b.year + age;
        let (sr_jd_yr, varsha_lagna_r, yr_eph_opt) = compute_solar_return_lagna(
            &eph,
            &b.ayanamsha,
            is_lahiri,
            natal_jd,
            natal_sun_lon,
            natal_lagna.rashi,
            age,
            b.latitude,
            b.longitude,
        );
        let active_yr_eph = yr_eph_opt.as_ref().unwrap_or(&eph);

        // True Tajika Varshaphala Muntha: house from Varsha Lagna + Muntha Lord dignity at Solar Return
        let muntha_r = (natal_lagna.rashi + age as usize) % 12;
        let muntha_h = ((muntha_r + 12 - varsha_lagna_r) % 12) + 1;
        let muntha_lord_idx = RASHI_LORD_IDX[muntha_r];
        let muntha_lord_name = PLANET_NAMES[muntha_lord_idx].to_string();
        let muntha_lord_body = match muntha_lord_idx {
            0 => Body::Sun,
            1 => Body::Moon,
            2 => Body::Mars,
            3 => Body::Mercury,
            4 => Body::Jupiter,
            5 => Body::Venus,
            _ => Body::Saturn,
        };
        let muntha_lord_sr_r = sid_lon(active_yr_eph, sr_jd_yr, muntha_lord_body, is_lahiri)
            .map(|lon| (lon / 30.0).floor() as usize % 12)
            .unwrap_or(natal_planets[muntha_lord_idx].rashi);
        let muntha_lord_sr_h = ((muntha_lord_sr_r + 12 - varsha_lagna_r) % 12) + 1;
        let muntha_lord_dig = varga_planet_dignity(muntha_lord_idx, muntha_lord_sr_r);

        let mut varsha_pts: i32 = if matches!(muntha_h, 1 | 2 | 3 | 5 | 9 | 10 | 11) {
            5
        } else if matches!(muntha_h, 6 | 8 | 12) {
            -5
        } else {
            1
        };
        if matches!(muntha_lord_sr_h, 1 | 4 | 5 | 7 | 9 | 10 | 11) {
            varsha_pts += 2;
        } else if matches!(muntha_lord_sr_h, 6 | 8 | 12) {
            varsha_pts -= 2;
        }
        match muntha_lord_dig.as_str() {
            "Exalted" | "Own Sign" => varsha_pts += 2,
            "Debilitated" => varsha_pts -= 2,
            _ => {}
        }

        // Quarterly center sampling (Q1..Q4 at +12.5%, +37.5%, +62.5%, +87.5% of the solar year)
        let mut q_scores: [i32; 4] = [50; 4];
        let mut sum_dasha = 0i32;
        let mut sum_transits = 0i32;
        let mut sum_av = 0i32;
        let mut sum_conf = 0i32;
        let mut sum_conf_pct = 0i32;

        let mut dom_career = 0i32;
        let mut dom_wealth = 0i32;
        let mut dom_love = 0i32;
        let mut dom_health = 0i32;
        let mut dom_home = 0i32;
        let mut dom_spiritual = 0i32;

        let mut q_mds: Vec<String> = Vec::with_capacity(4);
        let mut q_ads: Vec<String> = Vec::with_capacity(4);
        let mut distinct_ads: Vec<String> = Vec::new();
        let mut q_jup_r: [usize; 4] = [0; 4];
        let mut q_sat_r: [usize; 4] = [0; 4];
        let mut q_rahu_r: [usize; 4] = [0; 4];
        let mut any_sade_sati = false;
        let mut any_dhaiya = false;
        let mut any_ashtama = false;
        let mut any_jup_ret = false;
        let mut any_sat_ret = false;
        let mut any_rahu_ret = false;
        let mut dt_house_counts = [0u8; 13];
        let mut vedha_notes: Vec<String> = Vec::new();
        let mut mid_yogini = String::new();
        let mut mid_chara = String::new();
        let mut mid_md_role = String::new();

        for q in 0..4usize {
            let q_jd = sr_jd_yr + ((q as f64 + 0.5) / 4.0) * SIDEREAL_YEAR_DAYS;

            let sun_lon_q = sid_lon(active_yr_eph, q_jd, Body::Sun, is_lahiri)?;
            let mars_lon_q = sid_lon(active_yr_eph, q_jd, Body::Mars, is_lahiri)?;
            let merc_lon_q = sid_lon(active_yr_eph, q_jd, Body::Mercury, is_lahiri)?;
            let jup_lon_q = sid_lon(active_yr_eph, q_jd, Body::Jupiter, is_lahiri)?;
            let ven_lon_q = sid_lon(active_yr_eph, q_jd, Body::Venus, is_lahiri)?;
            let sat_lon_q = sid_lon(active_yr_eph, q_jd, Body::Saturn, is_lahiri)?;
            let rahu_lon_q = sid_lon(active_yr_eph, q_jd, node_body, is_lahiri)?;

            let sun_r = (sun_lon_q / 30.0).floor() as usize % 12;
            let mars_r = (mars_lon_q / 30.0).floor() as usize % 12;
            let merc_r = (merc_lon_q / 30.0).floor() as usize % 12;
            let jup_r = (jup_lon_q / 30.0).floor() as usize % 12;
            let ven_r = (ven_lon_q / 30.0).floor() as usize % 12;
            let sat_r = (sat_lon_q / 30.0).floor() as usize % 12;
            let rahu_r = (rahu_lon_q / 30.0).floor() as usize % 12;
            let ketu_r = (rahu_r + 6) % 12;

            q_jup_r[q] = jup_r;
            q_sat_r[q] = sat_r;
            q_rahu_r[q] = rahu_r;

            let h_from_moon = |r: usize| ((r + 12 - natal_moon.rashi) % 12) + 1;
            let jup_h = h_from_moon(jup_r);
            let sat_h = h_from_moon(sat_r);
            let rahu_h = h_from_moon(rahu_r);

            let bodies_h: [(usize, usize); 8] = [
                (0, h_from_moon(sun_r)),
                (2, h_from_moon(mars_r)),
                (3, h_from_moon(merc_r)),
                (4, jup_h),
                (5, h_from_moon(ven_r)),
                (6, sat_h),
                (7, rahu_h),
                (8, h_from_moon(ketu_r)),
            ];

            let (md, ad) = lookup_md_ad(q_jd);
            let (md_bonus, md_role) = natal_dasha_lord_score_cached(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
            let (ad_bonus, _) = natal_dasha_lord_score_cached(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
            let rel_bonus = md_ad_relation_score(&md, &ad, natal_lagna.rashi, &natal_planets);
            let dasha_pts = md_bonus + ad_bonus / 2 + rel_bonus;

            if !distinct_ads.contains(&ad) {
                distinct_ads.push(ad.clone());
            }
            q_mds.push(md.clone());
            q_ads.push(ad.clone());
            if q == 1 {
                mid_md_role = md_role;
            }

            // Gochara + Vedha + Dhaiya + Rahu/Ketu + Double Transit
            let sade_sati_q = matches!(sat_h, 12 | 1 | 2);
            let dhaiya_q = sat_h == 4;
            let ashtama_q = sat_h == 8;
            if sade_sati_q { any_sade_sati = true; }
            if dhaiya_q { any_dhaiya = true; }
            if ashtama_q { any_ashtama = true; }
            if age > 0 && jup_r == natal_planets[4].rashi { any_jup_ret = true; }
            if age > 0 && sat_r == natal_planets[6].rashi { any_sat_ret = true; }
            if age > 0 && rahu_r == natal_planets[7].rashi { any_rahu_ret = true; }

            let jup_fav = matches!(jup_h, 2 | 5 | 7 | 9 | 11);
            let sat_fav = matches!(sat_h, 3 | 6 | 11);
            let jup_vedha = if jup_fav { check_gochara_vedha(4, jup_h, &bodies_h) } else { None };
            let sat_vedha = if sat_fav { check_gochara_vedha(6, sat_h, &bodies_h) } else { None };

            if let Some(vb) = jup_vedha {
                let note = format!("Jupiter H{jup_h} Vedha by {vb}");
                if !vedha_notes.contains(&note) {
                    vedha_notes.push(note);
                }
            }
            if let Some(vb) = sat_vedha {
                let note = format!("Saturn H{sat_h} Vedha by {vb}");
                if !vedha_notes.contains(&note) {
                    vedha_notes.push(note);
                }
            }

            let mut transit_pts = 0i32;
            if jup_fav {
                transit_pts += if jup_vedha.is_some() { 4 } else { 10 };
            } else if matches!(jup_h, 6 | 8 | 12) {
                transit_pts -= 5;
            }
            if sat_fav {
                transit_pts += if sat_vedha.is_some() { 3 } else { 8 };
            } else if sade_sati_q {
                transit_pts -= 9;
            } else if ashtama_q {
                transit_pts -= 8;
            } else if dhaiya_q {
                transit_pts -= 6;
            }

            // Rahu/Ketu transit scoring from natal Moon & Lagna
            if matches!(rahu_h, 3 | 6 | 11) {
                transit_pts += 4;
            } else if matches!(rahu_h, 1 | 7 | 8 | 12) {
                transit_pts -= 4;
            }
            if rahu_r == natal_lagna.rashi || ketu_r == natal_lagna.rashi {
                transit_pts -= 2;
            }

            // Double Transit (Jupiter & Saturn simultaneously activating natal Lagna houses)
            let mut key_dt = false;
            for h in 1..=12usize {
                let hr = (natal_lagna.rashi + h - 1) % 12;
                if jupiter_aspects_rashi(jup_r, hr) && saturn_aspects_rashi(sat_r, hr) {
                    dt_house_counts[h] += 1;
                    if matches!(h, 1 | 5 | 7 | 9 | 10 | 11) {
                        key_dt = true;
                    }
                }
            }
            if key_dt {
                transit_pts += 4;
            }

            // Ashtakavarga BAV + SAV
            let jup_bav = av.bav[4].bindus[jup_r];
            let sat_bav = av.bav[6].bindus[sat_r];
            let mut av_pts = 0i32;
            if jup_bav >= 5 { av_pts += 4; } else if jup_bav <= 2 { av_pts -= 4; }
            if sat_bav >= 5 { av_pts += 3; } else if sat_bav <= 2 { av_pts -= 3; }
            if av.sav[jup_r] >= sav_hi { av_pts += 3; } else if av.sav[jup_r] <= sav_lo { av_pts -= 2; }

            // Multi-Dasha Confluence (Vimshottari + Yogini + Chara)
            let yog_lord = find_active_dasha_lord(yogini_mahas, q_jd).unwrap_or_default();
            let chara_lord = find_active_dasha_lord(chara_mahas, q_jd).unwrap_or_default();
            if q == 1 {
                mid_yogini = yog_lord.clone();
                mid_chara = chara_lord.clone();
            }
            let yog_p = yogini_planet_name(&yog_lord);
            let (yog_sc, _) = natal_dasha_lord_score_cached(yog_p, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
            let chara_sc = chara_rashi_score(&chara_lord, natal_lagna.rashi, &natal_planets);

            let vim_pos = dasha_pts >= 4;
            let yog_pos = yog_sc >= 3;
            let chara_pos = chara_sc >= 1;
            let pos_count = (vim_pos as u8) + (yog_pos as u8) + (chara_pos as u8);
            let (conf_pts, conf_pct) = match pos_count {
                3 => (4, 92),
                2 => (2, 74),
                1 => (-1, 52),
                _ => (-3, 34),
            };

            let q_sc = (48 + dasha_pts + transit_pts + av_pts + varsha_pts + conf_pts).clamp(18, 99);
            q_scores[q] = q_sc;
            sum_dasha += dasha_pts;
            sum_transits += transit_pts;
            sum_av += av_pts;
            sum_conf += conf_pts;
            sum_conf_pct += conf_pct;

            let q_dom = compute_domain_scores(
                q_sc,
                &md,
                &ad,
                natal_lagna.rashi,
                &natal_planets,
                &natal_shadbala,
                &natal_bhava_bala,
                &av,
                jup_r,
                sat_r,
                Some(rahu_r),
                sade_sati_q,
                sat_h,
            );
            dom_career += q_dom.career as i32;
            dom_wealth += q_dom.wealth as i32;
            dom_love += q_dom.love as i32;
            dom_health += q_dom.health as i32;
            dom_home += q_dom.home as i32;
            dom_spiritual += q_dom.spiritual as i32;
        }

        let score = ((q_scores.iter().sum::<i32>() as f64 / 4.0).round() as i32).clamp(18, 99) as u8;
        let score_min = *q_scores.iter().min().unwrap_or(&50) as u8;
        let score_max = *q_scores.iter().max().unwrap_or(&50) as u8;
        let breakdown = ScoreBreakdown {
            base: 48,
            dasha: (sum_dasha as f64 / 4.0).round() as i32,
            transits: (sum_transits as f64 / 4.0).round() as i32,
            ashtakavarga: (sum_av as f64 / 4.0).round() as i32,
            varshaphala: varsha_pts,
            yogas_confluence: (sum_conf as f64 / 4.0).round() as i32,
        };
        let confluence_score = ((sum_conf_pct as f64 / 4.0).round() as i32).clamp(20, 99) as u8;

        // Dominant signs & dashas across the 4 quarters (prefer Q2 if tied)
        let mode_usize = |arr: [usize; 4]| -> usize {
            let mut best = arr[1];
            let mut best_c = 0;
            for &v in &arr {
                let c = arr.iter().filter(|&&x| x == v).count();
                if c > best_c {
                    best_c = c;
                    best = v;
                }
            }
            best
        };
        let jup_r = mode_usize(q_jup_r);
        let sat_r = mode_usize(q_sat_r);
        let rahu_r = mode_usize(q_rahu_r);
        let jup_h = ((jup_r + 12 - natal_moon.rashi) % 12) + 1;
        let sat_h = ((sat_r + 12 - natal_moon.rashi) % 12) + 1;
        let rahu_h = ((rahu_r + 12 - natal_moon.rashi) % 12) + 1;
        let jup_bav = av.bav[4].bindus[jup_r];
        let sat_bav = av.bav[6].bindus[sat_r];

        let md = q_mds[1].clone();
        let ad = q_ads[1].clone();
        let md_theme = dasha_lord_theme(&md);

        let double_transit_houses: Vec<usize> = (1..=12usize)
            .filter(|&h| dt_house_counts[h] >= 2)
            .collect();

        let mut milestones = Vec::new();
        if any_sade_sati {
            milestones.push(
                match sat_h {
                    12 => "Sade Sati (Rising)",
                    1 => "Sade Sati (Peak)",
                    2 => "Sade Sati (Setting)",
                    _ => "Sade Sati (Transition)",
                }
                .to_string(),
            );
        } else if any_ashtama {
            milestones.push("Ashtama Shani".to_string());
        } else if any_dhaiya {
            milestones.push("Dhaiya (Kantaka Shani)".to_string());
        }
        if any_jup_ret {
            milestones.push("Jupiter Return".to_string());
        }
        if any_sat_ret {
            milestones.push("Saturn Return".to_string());
        }
        if any_rahu_ret {
            milestones.push("Rahu Return".to_string());
        }
        if double_transit_houses.iter().any(|h| matches!(h, 1 | 5 | 7 | 9 | 10 | 11)) {
            let hs: Vec<String> = double_transit_houses.iter().map(|h| format!("H{h}")).collect();
            milestones.push(format!("Double Transit ({})", hs.join("/")));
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

        let ad_span = if distinct_ads.len() > 1 {
            distinct_ads.join(" → ")
        } else {
            ad.clone()
        };

        let summary = format!(
            "Age {age} ({yr}): {md} ({mid_md_role}) / {ad_span} brings {md_theme}. Jupiter H{jup_h} ({}, BAV {jup_bav}), Saturn H{sat_h} ({}, BAV {sat_bav}), Rahu H{rahu_h} ({}); Varsha Lagna {} with Muntha in H{muntha_h} ({}). {}",
            RASHI_SHORT[jup_r],
            RASHI_SHORT[sat_r],
            RASHI_SHORT[rahu_r],
            RASHI_SHORT[varsha_lagna_r],
            RASHI_SHORT[muntha_r],
            if !milestones.is_empty() {
                format!("Key cycles: {}.", milestones.join(", "))
            } else if score >= 75 {
                "Excellent window for major milestones, career elevation, and prosperity.".to_string()
            } else {
                "Focus on steady foundations and aligned long-term choices.".to_string()
            }
        );

        let c_avg = (dom_career as f64 / 4.0).round() as u8;
        let w_avg = (dom_wealth as f64 / 4.0).round() as u8;
        let l_avg = (dom_love as f64 / 4.0).round() as u8;
        let h_avg = (dom_health as f64 / 4.0).round() as u8;
        let ho_avg = (dom_home as f64 / 4.0).round() as u8;
        let sp_avg = (dom_spiritual as f64 / 4.0).round() as u8;
        let pairs = [
            ("Career & Status", c_avg),
            ("Wealth & Finance", w_avg),
            ("Love & Marriage", l_avg),
            ("Health & Vitality", h_avg),
            ("Home & Property", ho_avg),
            ("Spiritual & Travel", sp_avg),
        ];
        let domains = DomainScores {
            career: c_avg,
            wealth: w_avg,
            love: l_avg,
            health: h_avg,
            home: ho_avg,
            spiritual: sp_avg,
            best_domain: pairs.iter().max_by_key(|(_, v)| *v).map(|(n, _)| (*n).to_string()).unwrap_or_default(),
            caution_domain: pairs.iter().min_by_key(|(_, v)| *v).map(|(n, _)| (*n).to_string()).unwrap_or_default(),
        };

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
            sade_sati: any_sade_sati,
            milestones,
            score,
            phase_label: phase_label.to_string(),
            summary,
            domains,
            score_min,
            score_max,
            breakdown,
            antardashas: distinct_ads,
            rahu_rashi: RASHI_SHORT[rahu_r].to_string(),
            rahu_house: rahu_h,
            varsha_lagna: RASHI_SHORT[varsha_lagna_r].to_string(),
            muntha_house: muntha_h,
            muntha_lord: muntha_lord_name,
            dhaiya: any_dhaiya || any_ashtama,
            double_transit_houses,
            vedha_notes,
            yogini_dasha: mid_yogini,
            chara_dasha: mid_chara,
            confluence_score,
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
        let m_lon = sid_lon(&day_eph, jd, Body::Moon, is_lahiri)?;
        let s_lon = sid_lon(&day_eph, jd, Body::Sun, is_lahiri)?;
        let m_rashi = (m_lon / 30.0).floor() as usize % 12;
        let m_nak = (m_lon / (360.0 / 27.0)).floor() as usize % 27;
        let h_from_moon = ((m_rashi + 12 - natal_moon.rashi) % 12) + 1;
        let tara_idx = ((m_nak + 27 - natal_moon.nakshatra) % 27) % 9;
        let tara_good = matches!(tara_idx, 1 | 3 | 5 | 7 | 8);
        let chandra_good = matches!(h_from_moon, 1 | 3 | 6 | 7 | 10 | 11);
        let chandrashtama = h_from_moon == 8;
        let moon_bav = av.bav[1].bindus[m_rashi];
        let sav_b = av.sav[m_rashi];

        let (md, ad) = lookup_md_ad(jd);
        let (md_bonus, _) = natal_dasha_lord_score_cached(&md, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let (ad_bonus, _) = natal_dasha_lord_score_cached(&ad, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);

        let mut sc: i32 = 50 + md_bonus / 2 + ad_bonus / 4;
        sc += if tara_good { 13 } else { -11 };
        sc += if chandra_good { 12 } else { -7 };
        if chandrashtama { sc -= 14; }
        if sav_b >= sav_hi { sc += 5; } else if sav_b <= sav_lo { sc -= 5; }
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
    // 6. EXACT TURNING POINTS (Next 15 Years: MD/AD Switches + Exact Sade Sati Ingresses)
    // -----------------------------------------------------------------------
    let vim_mahas = &all_dashas[0].mahadashas;
    let horizon_jd = day_jd + 15.0 * DEFAULT_DAYS_PER_YEAR;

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
        let (mb, _) = natal_dasha_lord_score_cached(md_l, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let (ab, _) = natal_dasha_lord_score_cached(ad_l, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let rel = md_ad_relation_score(md_l, ad_l, natal_lagna.rashi, &natal_planets);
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

        let (_, new_role) = natal_dasha_lord_score_cached(ad_now, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);
        let (_, md_role) = natal_dasha_lord_score_cached(md_now, natal_lagna.rashi, &natal_planets, &natal_shadbala, &natal_vims, &natal_avas);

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

    // Add exact binary-searched Sade Sati entry/exit transitions in next 15 years
    let start_yr = req.target_year;
    let sat_is_sade_sati = |check_jd: f64| -> (bool, usize) {
        let r = sid_lon(&day_eph, check_jd, Body::Saturn, is_lahiri)
            .map(|lon| (lon / 30.0).floor() as usize % 12)
            .unwrap_or(0);
        let h = ((r + 12 - natal_moon.rashi) % 12) + 1;
        (matches!(h, 12 | 1 | 2), r)
    };
    let mut scan_jd = day_jd - 30.0;
    let (mut prev_ss, _) = sat_is_sade_sati(scan_jd);
    while scan_jd < horizon_jd {
        let next_jd = (scan_jd + 20.0).min(horizon_jd);
        let (cur_ss, cur_r) = sat_is_sade_sati(next_jd);
        if cur_ss != prev_ss {
            // Bisect to <0.1 day precision for exact Saturn sign ingress
            let mut lo = scan_jd;
            let mut hi = next_jd;
            for _ in 0..8 {
                let mid = 0.5 * (lo + hi);
                if sat_is_sade_sati(mid).0 == prev_ss {
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            let exact_date = jd_to_local_datetime(hi, b.tz_offset)[..10].to_string();
            let (md_t, ad_t) = lookup_md_ad(hi);
            let base_c = combo_score(&md_t, &ad_t);
            if !prev_ss && cur_ss {
                turning_points.push(TurningPoint {
                    date: exact_date,
                    category: "Saturn Cycle".to_string(),
                    title: "Sade Sati Begins".to_string(),
                    impact: "Caution Shift".to_string(),
                    before_score: base_c,
                    after_score: base_c.saturating_sub(10).max(20),
                    detail: format!(
                        "Saturn enters {} (12th from natal Moon) — exact start of 7.5-year Sade Sati cycle.",
                        RASHI_SHORT[cur_r]
                    ),
                });
            } else {
                let cur_h = ((cur_r + 12 - natal_moon.rashi) % 12) + 1;
                let (exit_title, exit_detail) = if cur_h == 11 {
                    (
                        "Sade Sati Pause (Retrograde Exit)".to_string(),
                        format!(
                            "Saturn retrogrades into {} (temporarily exiting 12th from natal Moon) — brief breather before re-entry.",
                            RASHI_SHORT[cur_r]
                        ),
                    )
                } else {
                    (
                        "Sade Sati Ends — Relief & Rise".to_string(),
                        format!(
                            "Saturn enters {} (exiting 2nd from natal Moon) — exact end of Sade Sati pressure.",
                            RASHI_SHORT[cur_r]
                        ),
                    )
                };
                turning_points.push(TurningPoint {
                    date: exact_date,
                    category: "Saturn Cycle".to_string(),
                    title: exit_title,
                    impact: "Upswing".to_string(),
                    before_score: base_c.saturating_sub(10).max(20),
                    after_score: (base_c + 8).min(98),
                    detail: exit_detail,
                });
            }
            prev_ss = cur_ss;
        }
        scan_jd = next_jd;
    }
    turning_points.sort_by(|a, b| a.date.cmp(&b.date));

    // -----------------------------------------------------------------------
    // 7. DOUBLE TRANSIT WINDOWS (Jupiter + Saturn activating key Lagna houses)
    // -----------------------------------------------------------------------
    let mut double_transits: Vec<DoubleTransitWindow> = Vec::new();
    for yr in start_yr..=(start_yr + 11) {
        let jd = swisseph::date::julday(yr, 6, 15, 12.0, CalendarType::Gregorian);
        let dt_eph = make_ephemeris_for_jd(&b.ayanamsha, jd)?;
        let j_lon = sid_lon(&dt_eph, jd, Body::Jupiter, is_lahiri)?;
        let s_lon = sid_lon(&dt_eph, jd, Body::Saturn, is_lahiri)?;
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hundred_year_chart_accuracy_and_invariants() {
        let req = PredictionRequest {
            birth_data: BirthData {
                name: "Test Native".into(),
                year: 1990,
                month: 5,
                day: 15,
                hour: 10,
                minute: 30,
                second: 0,
                tz_offset: 5.5,
                latitude: 28.6139,
                longitude: 77.2090,
                altitude: 216.0,
                place: "New Delhi".into(),
                ayanamsha: "Lahiri".into(),
                node_type: "Mean".into(),
                horary_seed: None,
                ..Default::default()
            },
            target_year: 2026,
            target_month: 6,
            target_day: 15,
            dasha_year_days: Some(365.2425),
        };

        let res = compute_predictions(&req).expect("predictions should succeed");
        assert_eq!(res.hundred_year.len(), 101);

        // Verify true Varshaphala Muntha is NOT just (age % 12) + 1
        let differs_from_naive = res
            .hundred_year
            .iter()
            .skip(1)
            .any(|y| y.muntha_house != ((y.age as usize) % 12) + 1);
        assert!(differs_from_naive, "Muntha house should use Varsha Lagna, not Natal Lagna");

        // Verify quarterly min <= score <= max, Rahu populated, Yogini/Chara populated
        for y in &res.hundred_year {
            assert!(y.score_min <= y.score && y.score <= y.score_max);
            assert!(!y.rahu_rashi.is_empty());
            assert!(!y.varsha_lagna.is_empty());
            assert!(!y.yogini_dasha.is_empty());
            assert!(
                RASHI_NAMES.iter().any(|&rn| rn == y.chara_dasha),
                "Expected Jaimini Chara Dasha rashi name, got: {}",
                y.chara_dasha
            );
            assert!(y.confluence_score >= 20 && y.confluence_score <= 99);
            assert!(!y.antardashas.is_empty());
        }

        // Verify at least some years show multiple antardashas (quarterly sampling works)
        assert!(res.hundred_year.iter().any(|y| y.antardashas.len() > 1));

        // Verify any Sade Sati turning point is not hardcoded to YYYY-01-01
        for tp in &res.turning_points {
            if tp.category == "Saturn Cycle" {
                assert!(!tp.date.ends_with("-01-01"), "Sade Sati date should be exact ingress: {}", tp.date);
            }
        }
    }

    #[test]
    fn aryabhatt_default_predictions_and_transits_parity() {
        let b = BirthData {
            name: "Aryabhatt Parity".into(),
            year: 1995,
            month: 5,
            day: 14,
            hour: 10,
            minute: 30,
            second: 0,
            tz_offset: 5.5,
            latitude: 23.6739,
            longitude: 86.9524,
            altitude: 97.0,
            place: "Asansol, India".into(),
            ..Default::default()
        };
        let chart = crate::calculate_chart(&b).expect("chart calc failed");
        assert_eq!(chart.ashtakavarga.sav_total, 386);

        // Krishna Paksha date (2026-12-05) -> Purnimanta masa must match chart at noon on same date
        let target_req = PredictionRequest {
            birth_data: b.clone(),
            target_year: 2026,
            target_month: 12,
            target_day: 5,
            dasha_year_days: Some(360.0),
        };
        let pred = compute_predictions(&target_req).expect("predictions failed");
        assert_eq!(pred.hundred_year.len(), 101);
        for y in &pred.hundred_year {
            assert!(
                RASHI_NAMES.iter().any(|&rn| rn == y.chara_dasha),
                "Chara Dasha must be a Rashi, got {}",
                y.chara_dasha
            );
        }

        // Check active MD/AD on target date matches Calendar360 Vimshottari from calculate_chart
        let noon_jd = swisseph::date::julday(2026, 12, 5, 12.0 - b.tz_offset, CalendarType::Gregorian);
        let expected_pair = find_active_vim_md_ad(&chart.dashas[0].mahadashas, noon_jd)
            .expect("expected active MD/AD in Calendar360");
        assert_eq!(pred.active_dasha, format!("{} / {}", expected_pair.0, expected_pair.1));

        // Compare day_panchanga & compute_transits against calculate_chart at noon on 2026-12-05
        let target_moment_birth = BirthData {
            year: 2026,
            month: 12,
            day: 5,
            hour: 12,
            minute: 0,
            second: 0,
            ..b.clone()
        };
        let moment_chart = crate::calculate_chart(&target_moment_birth).expect("moment chart failed");
        assert_eq!(pred.panchanga.masa, moment_chart.panchanga.masa);
        assert_eq!(pred.panchanga.sunrise, moment_chart.panchanga.sunrise);

        let tr = crate::calculate_transits(&TransitRequest {
            birth_data: b,
            year: 2026,
            month: 12,
            day: 5,
            hour: 12,
            minute: 0,
            tz_offset: 5.5,
            latitude: 23.6739,
            longitude: 86.9524,
        })
        .expect("transits failed");
        assert_eq!(tr.panchanga.masa, moment_chart.panchanga.masa);
        assert_eq!(tr.panchanga.sunrise, moment_chart.panchanga.sunrise);
        for tp in &tr.transit_planets {
            assert_eq!(tp.sav_bindus, chart.ashtakavarga.sav[tp.rashi]);
        }
    }
}
