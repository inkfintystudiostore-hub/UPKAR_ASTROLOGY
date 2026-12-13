use crate::constants::{normalize_deg, planet_dignity, varga_planet_dignity};
use crate::models::{DivisionalChart, DivisionalPlacement, PlanetPosition};

pub fn navamsha_rashi(lon: f64) -> usize {
    varga_rashi(lon, 9)
}

/// Classical Parashara / Jagannatha Hora divisional sign calculation
pub fn varga_rashi(lon: f64, d: u32) -> usize {
    let lon = normalize_deg(lon);
    let rashi = (lon / 30.0).floor() as usize % 12;
    let deg = lon % 30.0;
    let is_odd = rashi % 2 == 0; // 0=Aries(odd), 1=Taurus(even)

    match d {
        1 => rashi,
        // D2 Hora (Parashara): Odd -> 0-15 Leo(4), 15-30 Cancer(3); Even -> 0-15 Cancer(3), 15-30 Leo(4)
        2 => {
            let first_half = deg < 15.0;
            if is_odd {
                if first_half { 4 } else { 3 }
            } else if first_half {
                3
            } else {
                4
            }
        }
        // D3 Drekkana: 1st -> same, 2nd -> 5th (+4), 3rd -> 9th (+8)
        3 => {
            let part = ((deg / 10.0).floor() as usize).min(2);
            (rashi + part * 4) % 12
        }
        // D4 Chaturthamsha: 0, +3, +6, +9
        4 => {
            let part = ((deg / 7.5).floor() as usize).min(3);
            (rashi + part * 3) % 12
        }
        // D5 Panchamsha: Odd -> Ari,Aqu,Sag,Gem,Lib; Even -> Tau,Vir,Pis,Cap,Sco
        5 => {
            let part = ((deg / 6.0).floor() as usize).min(4);
            if is_odd {
                [0, 10, 8, 2, 6][part]
            } else {
                [1, 5, 11, 9, 7][part]
            }
        }
        // D6 Shashthamsha: Odd -> from Aries, Even -> from Libra
        6 => {
            let part = ((deg / 5.0).floor() as usize).min(5);
            let start = if is_odd { 0 } else { 6 };
            (start + part) % 12
        }
        // D7 Saptamsha: Odd -> from same sign, Even -> from 7th sign
        7 => {
            let part = ((deg / (30.0 / 7.0)).floor() as usize).min(6);
            let start = if is_odd { rashi } else { (rashi + 6) % 12 };
            (start + part) % 12
        }
        // D8 Ashtamsha: Movable -> Aries, Fixed -> Sagittarius, Dual -> Leo
        8 => {
            let part = ((deg / 3.75).floor() as usize).min(7);
            let start = match rashi % 3 {
                0 => 0,
                1 => 8,
                _ => 4,
            };
            (start + part) % 12
        }
        // D9 Navamsha: Fire -> Ari(0), Earth -> Cap(9), Air -> Lib(6), Water -> Can(3)
        9 => {
            let part = ((deg / (30.0 / 9.0)).floor() as usize).min(8);
            let start = match rashi % 4 {
                0 => 0,
                1 => 9,
                2 => 6,
                _ => 3,
            };
            (start + part) % 12
        }
        // D10 Dashamsha: Odd -> from same sign, Even -> from 9th sign
        10 => {
            let part = ((deg / 3.0).floor() as usize).min(9);
            let start = if is_odd { rashi } else { (rashi + 8) % 12 };
            (start + part) % 12
        }
        // D11 Rudramsha (Ekadashamsha): reverse from Aries
        11 => {
            let part = ((deg / (30.0 / 11.0)).floor() as usize).min(10);
            let start = (12 - rashi) % 12;
            (start + part) % 12
        }
        // D12 Dwadashamsha: from same sign
        12 => {
            let part = ((deg / 2.5).floor() as usize).min(11);
            (rashi + part) % 12
        }
        // D16 Shodashamsha: Movable -> Ari(0), Fixed -> Leo(4), Dual -> Sag(8)
        16 => {
            let part = ((deg / (30.0 / 16.0)).floor() as usize).min(15);
            let start = match rashi % 3 {
                0 => 0,
                1 => 4,
                _ => 8,
            };
            (start + part) % 12
        }
        // D20 Vimshamsha: Movable -> Ari(0), Fixed -> Sag(8), Dual -> Leo(4)
        20 => {
            let part = ((deg / 1.5).floor() as usize).min(19);
            let start = match rashi % 3 {
                0 => 0,
                1 => 8,
                _ => 4,
            };
            (start + part) % 12
        }
        // D24 Chaturvimshamsha (Siddhamsha): Odd -> Leo(4), Even -> Cancer(3)
        24 => {
            let part = ((deg / 1.25).floor() as usize).min(23);
            let start = if is_odd { 4 } else { 3 };
            (start + part) % 12
        }
        // D27 Saptavimshamsha (Bhamsha): Fire -> Ari(0), Earth -> Can(3), Air -> Lib(6), Water -> Cap(9)
        27 => {
            let part = ((deg / (30.0 / 27.0)).floor() as usize).min(26);
            let start = (rashi % 4) * 3;
            (start + part) % 12
        }
        // D30 Trimshamsha (Parashara unequal segments)
        30 => {
            if is_odd {
                if deg < 5.0 {
                    0 // Aries (Mars)
                } else if deg < 10.0 {
                    10 // Aquarius (Saturn)
                } else if deg < 18.0 {
                    8 // Sagittarius (Jupiter)
                } else if deg < 25.0 {
                    2 // Gemini (Mercury)
                } else {
                    6 // Libra (Venus)
                }
            } else if deg < 5.0 {
                1 // Taurus (Venus)
            } else if deg < 12.0 {
                5 // Virgo (Mercury)
            } else if deg < 20.0 {
                11 // Pisces (Jupiter)
            } else if deg < 25.0 {
                9 // Capricorn (Saturn)
            } else {
                7 // Scorpio (Mars)
            }
        }
        // D40 Khavedamsha: Odd -> Aries(0), Even -> Libra(6)
        40 => {
            let part = ((deg / 0.75).floor() as usize).min(39);
            let start = if is_odd { 0 } else { 6 };
            (start + part) % 12
        }
        // D45 Akshavedamsha: Movable -> Ari(0), Fixed -> Leo(4), Dual -> Sag(8)
        45 => {
            let part = ((deg / (30.0 / 45.0)).floor() as usize).min(44);
            let start = match rashi % 3 {
                0 => 0,
                1 => 4,
                _ => 8,
            };
            (start + part) % 12
        }
        // D60 Shashtiamsha: from same sign
        60 => {
            let part = ((deg / 0.5).floor() as usize).min(59);
            (rashi + part) % 12
        }
        _ => rashi,
    }
}

pub fn build_all_vargas(lagna: &PlanetPosition, planets: &[PlanetPosition]) -> Vec<DivisionalChart> {
    let specs: [(u32, &str, &str, &str); 20] = [
        (1, "Rashi", "Rashi (D-1)", "Overall life, body, personality & destiny"),
        (2, "Hora", "Hora (D-2)", "Wealth, resources & financial prosperity"),
        (3, "Drekkana", "Drekkana (D-3)", "Siblings, courage, initiative & vitality"),
        (4, "Chaturthamsha", "Chaturthamsha (D-4)", "Property, home, fixed assets & fortune"),
        (5, "Panchamsha", "Panchamsha (D-5)", "Fame, authority & spiritual merit"),
        (6, "Shashthamsha", "Shashthamsha (D-6)", "Health, recovery & overcoming obstacles"),
        (7, "Saptamsha", "Saptamsha (D-7)", "Children, progeny & creative legacy"),
        (8, "Ashtamsha", "Ashtamsha (D-8)", "Longevity, sudden events & transformation"),
        (9, "Navamsha", "Navamsha (D-9)", "Marriage, dharma, inner strength & fruit of karma"),
        (10, "Dashamsha", "Dashamsha (D-10)", "Career, profession, status & achievements"),
        (11, "Rudramsha", "Rudramsha (D-11)", "Gains, victory & protection from strife"),
        (12, "Dwadashamsha", "Dwadashamsha (D-12)", "Parents, lineage & ancestral karma"),
        (16, "Shodashamsha", "Shodashamsha (D-16)", "Vehicles, comforts & inner happiness"),
        (20, "Vimshamsha", "Vimshamsha (D-20)", "Spiritual practice, devotion & upasana"),
        (24, "Chaturvimshamsha", "Siddhamsha (D-24)", "Education, learning & academic mastery"),
        (27, "Saptavimshamsha", "Bhamsha (D-27)", "Physical strength, stamina & weaknesses"),
        (30, "Trimshamsha", "Trimshamsha (D-30)", "Evils, misfortunes & subconscious patterns"),
        (40, "Khavedamsha", "Khavedamsha (D-40)", "Auspicious/inauspicious maternal karma"),
        (45, "Akshavedamsha", "Akshavedamsha (D-45)", "Character, conduct & paternal karma"),
        (60, "Shashtiamsha", "Shashtiamsha (D-60)", "Past-life karma & finest micro-destiny"),
    ];

    specs
        .iter()
        .map(|&(d, name, sanskrit, sig)| {
            let lagna_r = varga_rashi(lagna.longitude, d);
            let mut placements = Vec::with_capacity(planets.len() + 1);
            placements.push(DivisionalPlacement {
                id: "Asc".to_string(),
                abbr: "As".to_string(),
                rashi: lagna_r,
                degree_in_rashi: lagna.degree_in_rashi,
                retrograde: false,
                combust: false,
                dignity: "Lagna".to_string(),
                vargottama: lagna.vargottama,
            });
            for (i, p) in planets.iter().enumerate() {
                let r = varga_rashi(p.longitude, d);
                let dig = if d == 1 {
                    planet_dignity(i, r, p.degree_in_rashi)
                } else {
                    varga_planet_dignity(i, r)
                };
                placements.push(DivisionalPlacement {
                    id: p.id.clone(),
                    abbr: p.abbr.clone(),
                    rashi: r,
                    degree_in_rashi: p.degree_in_rashi,
                    retrograde: p.retrograde,
                    combust: p.combust,
                    dignity: dig,
                    vargottama: p.vargottama,
                });
            }
            DivisionalChart {
                code: format!("D{d}"),
                name: name.to_string(),
                sanskrit_name: sanskrit.to_string(),
                signification: sig.to_string(),
                lagna_rashi: lagna_r,
                placements,
            }
        })
        .collect()
}
