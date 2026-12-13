use crate::constants::*;
use crate::ephemeris::arudha_pada;
use crate::models::{ArgalaEntry, ArudhaEntry, JaiminiResult, PlanetPosition};
use crate::vargas::navamsha_rashi;

/// Classical Jaimini Rashi Drishti (Sign Aspects)
/// Movable signs aspect all Fixed signs except adjacent.
/// Fixed signs aspect all Movable signs except adjacent.
/// Dual signs aspect all other Dual signs.
pub fn rashi_drishti_targets(rashi: usize) -> Vec<usize> {
    match rashi % 3 {
        // Movable: 0, 3, 6, 9 -> Fixed (1, 4, 7, 10) except (rashi + 1) % 12
        0 => [1, 4, 7, 10]
            .into_iter()
            .filter(|&t| t != (rashi + 1) % 12)
            .collect(),
        // Fixed: 1, 4, 7, 10 -> Movable (0, 3, 6, 9) except (rashi + 11) % 12
        1 => [0, 3, 6, 9]
            .into_iter()
            .filter(|&t| t != (rashi + 11) % 12)
            .collect(),
        // Dual: 2, 5, 8, 11 -> other Duals
        _ => [2, 5, 8, 11].into_iter().filter(|&t| t != rashi).collect(),
    }
}

pub fn compute_jaimini(lagna: &PlanetPosition, planets: &[PlanetPosition]) -> JaiminiResult {
    // 1. All 12 Arudha Padas (A1/AL .. A12/UL)
    let mut arudhas = Vec::with_capacity(12);
    for h in 0..12 {
        let p_rashi = arudha_pada(lagna.rashi, h, planets);
        let code = match h {
            0 => "AL (A1)".to_string(),
            11 => "UL (A12)".to_string(),
            _ => format!("A{}", h + 1),
        };
        let house_from_lagna = ((p_rashi + 12 - lagna.rashi) % 12) + 1;
        arudhas.push(ArudhaEntry {
            code,
            house_num: h + 1,
            rashi: p_rashi,
            rashi_name: RASHI_NAMES[p_rashi].to_string(),
            house_from_lagna,
        });
    }

    // 2. Karakamsa (Navamsha sign of Atmakaraka)
    let ak = planets
        .iter()
        .find(|p| p.karaka == "AK")
        .unwrap_or(&planets[0]);
    let karakamsa_rashi = navamsha_rashi(ak.longitude);
    let karakamsa_planets: Vec<String> = planets
        .iter()
        .filter(|p| navamsha_rashi(p.longitude) == karakamsa_rashi)
        .map(|p| p.name.clone())
        .collect();

    // 3. Argala & Virodhargala on Lagna (2nd/12th, 4th/10th, 11th/3rd, 5th/9th + Viparita 3rd malefics + Ketu reverse)
    let ketu_in_lagna = planets[8].rashi == lagna.rashi;
    let pairs = [
        ("Dhana Argala (2nd)", 1usize, 11usize),
        ("Sukha Argala (4th)", 3, 9),
        ("Labha Argala (11th)", 10, 2),
        ("Putra Argala (5th — Secondary)", 4, 8),
    ];
    let mut argalas = Vec::new();
    for (name, raw_arg_off, raw_vir_off) in pairs {
        // Classical Jaimini: Ketu reverses Argala direction
        let (arg_off, vir_off) = if ketu_in_lagna {
            (raw_vir_off, raw_arg_off)
        } else {
            (raw_arg_off, raw_vir_off)
        };
        let arg_r = (lagna.rashi + arg_off) % 12;
        let vir_r = (lagna.rashi + vir_off) % 12;
        let arg_p: Vec<String> = planets
            .iter()
            .filter(|p| p.rashi == arg_r)
            .map(|p| p.name.clone())
            .collect();
        let vir_p: Vec<String> = planets
            .iter()
            .filter(|p| p.rashi == vir_r)
            .map(|p| p.name.clone())
            .collect();
        let net = if arg_p.is_empty() {
            "None"
        } else if arg_p.len() > vir_p.len() {
            "Unobstructed (Active)"
        } else if arg_p.len() == vir_p.len() {
            "Balanced / Partially Obstructed"
        } else {
            "Obstructed (Virodhargala)"
        };
        argalas.push(ArgalaEntry {
            argala_type: if ketu_in_lagna {
                format!("{name} [Ketu Reversed]")
            } else {
                name.to_string()
            },
            argala_planets: arg_p,
            virodha_planets: vir_p,
            status: net.to_string(),
        });
    }
    // Viparita Argala: 3+ natural malefics in 3rd house create special unobstructed Argala
    let third_r = (lagna.rashi + 2) % 12;
    let malefics_3rd: Vec<String> = [0usize, 2, 6, 7, 8]
        .iter()
        .filter(|&&i| planets[i].rashi == third_r)
        .map(|&i| planets[i].name.clone())
        .collect();
    if malefics_3rd.len() >= 3 {
        argalas.push(ArgalaEntry {
            argala_type: "Viparita Argala (3+ Malefics in 3rd)".to_string(),
            argala_planets: malefics_3rd,
            virodha_planets: Vec::new(),
            status: "Unobstructed (Special)".to_string(),
        });
    }

    // 4. Rashi Drishti on Lagna
    let drishti_signs = rashi_drishti_targets(lagna.rashi);
    let lagna_rashi_drishti: Vec<String> = planets
        .iter()
        .filter(|p| drishti_signs.contains(&p.rashi))
        .map(|p| format!("{} (from {})", p.name, RASHI_SHORT[p.rashi]))
        .collect();

    JaiminiResult {
        atmakaraka: ak.name.clone(),
        karakamsa_rashi,
        karakamsa_rashi_name: RASHI_NAMES[karakamsa_rashi].to_string(),
        karakamsa_planets,
        arudhas,
        argalas,
        lagna_rashi_drishti,
    }
}
