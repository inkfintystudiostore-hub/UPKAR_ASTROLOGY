use crate::constants::*;
use crate::models::{PlanetPosition, YogaItem};

fn house_from(base_rashi: usize, target_rashi: usize) -> usize {
    ((target_rashi + 12 - base_rashi) % 12) + 1
}

fn is_kendra(h: usize) -> bool {
    matches!(h, 1 | 4 | 7 | 10)
}

fn is_trikona(h: usize) -> bool {
    matches!(h, 1 | 5 | 9)
}

fn is_dusthana(h: usize) -> bool {
    matches!(h, 6 | 8 | 12)
}

pub fn detect_yogas(lagna: &PlanetPosition, planets: &[PlanetPosition]) -> Vec<YogaItem> {
    let mut yogas = Vec::new();
    let l_rashi = lagna.rashi;
    let sun = &planets[0];
    let moon = &planets[1];
    let mars = &planets[2];
    let merc = &planets[3];
    let jup = &planets[4];
    let ven = &planets[5];
    let sat = &planets[6];
    let rahu = &planets[7];
    let ketu = &planets[8];

    // 1. Pancha Mahapurusha Yogas (Mars, Mercury, Jupiter, Venus, Saturn in Kendra in Own/Exalted/Moolatrikona)
    let mahapurusha = [
        (2, "Ruchaka Yoga", "Mars in Kendra in Aries, Scorpio, or Capricorn: courage, leadership, authority & vitality."),
        (3, "Bhadra Yoga", "Mercury in Kendra in Gemini or Virgo: sharp intellect, eloquence, business acumen & wit."),
        (4, "Hamsa Yoga", "Jupiter in Kendra in Sagittarius, Pisces, or Cancer: wisdom, dharma, prosperity & respect."),
        (5, "Malavya Yoga", "Venus in Kendra in Taurus, Libra, or Pisces: artistic grace, luxury, harmony & charm."),
        (6, "Shasha Yoga", "Saturn in Kendra in Capricorn, Aquarius, or Libra: discipline, command, longevity & endurance."),
    ];
    for (idx, name, desc) in mahapurusha {
        let p = &planets[idx];
        let strong_sign = matches!(p.dignity.as_str(), "Exalted" | "Moolatrikona" | "Own Sign");
        if is_kendra(p.house) && strong_sign {
            yogas.push(YogaItem {
                name: name.to_string(),
                category: "Mahapurusha".to_string(),
                present: true,
                strength: if p.dignity == "Exalted" { "Strong" } else { "Moderate" }.to_string(),
                planets: vec![p.name.clone()],
                description: desc.to_string(),
            });
        }
    }

    // 2. Gajakesari Yoga (Jupiter in Kendra from Moon; check combustion, debilitation, and dusthana)
    let jup_from_moon = house_from(moon.rashi, jup.rashi);
    if is_kendra(jup_from_moon) {
        let gk_strength = if jup.dignity == "Debilitated" || jup.combust {
            "Mild"
        } else if is_dusthana(jup.house) {
            "Moderate"
        } else {
            "Strong"
        };
        let note_extra = if jup.combust {
            " (tempered by combustion)"
        } else if is_dusthana(jup.house) {
            " (Jupiter in dusthana from Lagna — moderate effect)"
        } else {
            ""
        };
        yogas.push(YogaItem {
            name: "Gajakesari Yoga".to_string(),
            category: "Chandra".to_string(),
            present: true,
            strength: gk_strength.to_string(),
            planets: vec!["Jupiter".into(), "Moon".into()],
            description: format!("Jupiter is in house {jup_from_moon} (Kendra) from Moon{note_extra} — bestows fame, wisdom, eloquence & lasting reputation."),
        });
    }

    // 3. Budhaditya Yoga (Sun + Mercury in same sign)
    if sun.rashi == merc.rashi {
        yogas.push(YogaItem {
            name: "Budhaditya Yoga".to_string(),
            category: "Surya".to_string(),
            present: true,
            strength: if merc.combust { "Mild" } else { "Strong" }.to_string(),
            planets: vec!["Sun".into(), "Mercury".into()],
            description: "Sun and Mercury conjoined — intelligence, analytical skill, reputation & communication prowess.".to_string(),
        });
    }

    // 4. Chandra-Mangala Yoga (Moon + Mars conjunct or mutual 7th)
    let mars_from_moon = house_from(moon.rashi, mars.rashi);
    if mars_from_moon == 1 || mars_from_moon == 7 {
        yogas.push(YogaItem {
            name: "Chandra-Mangala Yoga".to_string(),
            category: "Dhana".to_string(),
            present: true,
            strength: "Moderate".to_string(),
            planets: vec!["Moon".into(), "Mars".into()],
            description: "Moon and Mars in conjunction/opposition — financial drive, enterprise & material resourcefulness.".to_string(),
        });
    }

    // 5. Dharma-Karmadhipati Rajayoga (9th and 10th lords conjunct or in mutual exchange)
    let lord9_idx = RASHI_LORD_IDX[(l_rashi + 8) % 12];
    let lord10_idx = RASHI_LORD_IDX[(l_rashi + 9) % 12];
    if lord9_idx != lord10_idx {
        let l9 = &planets[lord9_idx];
        let l10 = &planets[lord10_idx];
        let exchange = l9.rashi == (l_rashi + 9) % 12 && l10.rashi == (l_rashi + 8) % 12;
        if l9.rashi == l10.rashi || exchange {
            yogas.push(YogaItem {
                name: "Dharma-Karmadhipati Rajayoga".to_string(),
                category: "Rajayoga".to_string(),
                present: true,
                strength: "Strong".to_string(),
                planets: vec![l9.name.clone(), l10.name.clone()],
                description: "9th and 10th house lords connected — classic Rajayoga for career eminence, fortune & righteous leadership.".to_string(),
            });
        }
    }

    // 6. General Kendra-Trikona Rajayoga (Conjunction, Mutual Aspect, or Parivartana Exchange)
    let p_aspects = |p_idx: usize, target_r: usize| -> bool {
        let h = house_from(planets[p_idx].rashi, target_r);
        match p_idx {
            2 => matches!(h, 4 | 7 | 8),
            4 => matches!(h, 5 | 7 | 9),
            6 => matches!(h, 3 | 7 | 10),
            _ => h == 7,
        }
    };
    let kendra_lords: Vec<(usize, usize)> = [0, 3, 6, 9]
        .iter()
        .map(|&o| ((l_rashi + o) % 12, RASHI_LORD_IDX[(l_rashi + o) % 12]))
        .collect();
    let trikona_lords: Vec<(usize, usize)> = [4, 8]
        .iter()
        .map(|&o| ((l_rashi + o) % 12, RASHI_LORD_IDX[(l_rashi + o) % 12]))
        .collect();
    let mut raj_pairs = Vec::new();
    let mut raj_modes = Vec::new();
    for &(kr, kl) in &kendra_lords {
        for &(tr, tl) in &trikona_lords {
            if kl == tl {
                continue;
            }
            let conj = planets[kl].rashi == planets[tl].rashi;
            let exchange = planets[kl].rashi == tr && planets[tl].rashi == kr;
            let mutual_asp = !conj && p_aspects(kl, planets[tl].rashi) && p_aspects(tl, planets[kl].rashi);
            if conj || exchange || mutual_asp {
                let pair = (kl.min(tl), kl.max(tl));
                if !raj_pairs.contains(&pair) {
                    raj_pairs.push(pair);
                    raj_modes.push(if exchange { "Parivartana" } else if conj { "Conjunction" } else { "Mutual Aspect" });
                }
            }
        }
    }
    if !raj_pairs.is_empty() {
        let names: Vec<String> = raj_pairs
            .iter()
            .flat_map(|&(a, b)| [planets[a].name.clone(), planets[b].name.clone()])
            .collect();
        let mode_str = raj_modes.join(", ");
        yogas.push(YogaItem {
            name: "Kendra-Trikona Rajayoga".to_string(),
            category: "Rajayoga".to_string(),
            present: true,
            strength: "Strong".to_string(),
            planets: names,
            description: format!("Kendra and Trikona lords linked via {mode_str} — grants rise in status, influence & success."),
        });
    }

    // 7. Viparita Rajayoga (6th, 8th, or 12th lord in 6th, 8th, or 12th; strength depends on Lagna lord)
    let lagna_lord = &planets[RASHI_LORD_IDX[l_rashi]];
    let lagna_lord_strong = !is_dusthana(lagna_lord.house) && !lagna_lord.combust && lagna_lord.dignity != "Debilitated";
    for &h_off in &[5usize, 7, 11] {
        let lord_idx = RASHI_LORD_IDX[(l_rashi + h_off) % 12];
        let p = &planets[lord_idx];
        if is_dusthana(p.house) {
            let v_name = match h_off {
                5 => "Harsha Viparita Rajayoga",
                7 => "Sarala Viparita Rajayoga",
                _ => "Vimala Viparita Rajayoga",
            };
            yogas.push(YogaItem {
                name: v_name.to_string(),
                category: "Rajayoga".to_string(),
                present: true,
                strength: if lagna_lord_strong { "Moderate" } else { "Mild" }.to_string(),
                planets: vec![p.name.clone()],
                description: format!(
                    "Lord of house {} placed in house {} — turns adversity into unexpected triumph{}.",
                    h_off + 1,
                    p.house,
                    if lagna_lord_strong { "" } else { " (mild while Lagna lord is under stress)" }
                ),
            });
        }
    }

    // 8. Dhana Yoga (2nd and 11th lords connected or in 2/11/5/9)
    let l2 = RASHI_LORD_IDX[(l_rashi + 1) % 12];
    let l11 = RASHI_LORD_IDX[(l_rashi + 10) % 12];
    if l2 != l11 && (planets[l2].rashi == planets[l11].rashi || (planets[l2].house == 11 && planets[l11].house == 2)) {
        yogas.push(YogaItem {
            name: "Dhana Yoga".to_string(),
            category: "Dhana".to_string(),
            present: true,
            strength: "Strong".to_string(),
            planets: vec![planets[l2].name.clone(), planets[l11].name.clone()],
            description: "2nd and 11th lords linked — strong accumulation of wealth and financial stability.".to_string(),
        });
    }

    // 9. Sunapha, Anapha, Durudhara, Kemadruma (planets other than Sun/Rahu/Ketu in 2nd & 12th from Moon)
    let in_2nd_moon: Vec<String> = planets[2..7]
        .iter()
        .filter(|p| house_from(moon.rashi, p.rashi) == 2)
        .map(|p| p.name.clone())
        .collect();
    let in_12th_moon: Vec<String> = planets[2..7]
        .iter()
        .filter(|p| house_from(moon.rashi, p.rashi) == 12)
        .map(|p| p.name.clone())
        .collect();
    if !in_2nd_moon.is_empty() && !in_12th_moon.is_empty() {
        let mut both = in_2nd_moon.clone();
        both.extend(in_12th_moon.clone());
        yogas.push(YogaItem {
            name: "Durudhara Yoga".to_string(),
            category: "Chandra".to_string(),
            present: true,
            strength: "Strong".to_string(),
            planets: both,
            description: "Planets flanking both 2nd and 12th from Moon — balanced mind, wealth, generosity & comforts.".to_string(),
        });
    } else if !in_2nd_moon.is_empty() {
        yogas.push(YogaItem {
            name: "Sunapha Yoga".to_string(),
            category: "Chandra".to_string(),
            present: true,
            strength: "Moderate".to_string(),
            planets: in_2nd_moon,
            description: "Planet(s) in 2nd from Moon — self-earned prosperity, intellect & good standing.".to_string(),
        });
    } else if !in_12th_moon.is_empty() {
        yogas.push(YogaItem {
            name: "Anapha Yoga".to_string(),
            category: "Chandra".to_string(),
            present: true,
            strength: "Moderate".to_string(),
            planets: in_12th_moon,
            description: "Planet(s) in 12th from Moon — dignified bearing, eloquence, spiritual bent & reputation.".to_string(),
        });
    } else {
        let moon_kendra_support = planets[2..7].iter().any(|p| is_kendra(house_from(moon.rashi, p.rashi)));
        if !moon_kendra_support {
            yogas.push(YogaItem {
                name: "Kemadruma Yoga".to_string(),
                category: "Dosha".to_string(),
                present: true,
                strength: "Afflicted".to_string(),
                planets: vec!["Moon".into()],
                description: "No planets in 2nd/12th or Kendras from Moon — emotional solitude or periods of struggle (check cancellations).".to_string(),
            });
        }
    }

    // 10. Adhi Yoga (Benefics Mercury, Jupiter, Venus in 6, 7, 8 from Moon)
    let adhi_planets: Vec<String> = [3usize, 4, 5]
        .iter()
        .filter(|&&i| matches!(house_from(moon.rashi, planets[i].rashi), 6 | 7 | 8))
        .map(|&i| planets[i].name.clone())
        .collect();
    if adhi_planets.len() >= 2 {
        yogas.push(YogaItem {
            name: "Adhi Yoga".to_string(),
            category: "Chandra".to_string(),
            present: true,
            strength: if adhi_planets.len() == 3 { "Strong" } else { "Moderate" }.to_string(),
            planets: adhi_planets,
            description: "Benefics in 6th/7th/8th from Moon — leadership, trustworthiness, prosperity & victory over rivals.".to_string(),
        });
    }

    // 11. Neecha Bhanga Rajayoga
    for i in 0..7 {
        let p = &planets[i];
        if p.dignity == "Debilitated" {
            let sign_lord = &planets[RASHI_LORD_IDX[p.rashi]];
            let exalt_sign_lord = &planets[RASHI_LORD_IDX[EXALTATION_SIGN[i]]];
            let planet_exalted_in_deb_sign = (0..7)
                .find(|&k| EXALTATION_SIGN[k] == p.rashi)
                .map(|k| &planets[k]);

            let in_kendra = |pl: &PlanetPosition| {
                is_kendra(pl.house) || is_kendra(house_from(moon.rashi, pl.rashi))
            };

            let mut cancellers: Vec<String> = Vec::new();
            if in_kendra(sign_lord) {
                cancellers.push(sign_lord.name.clone());
            }
            if in_kendra(exalt_sign_lord) && !cancellers.contains(&exalt_sign_lord.name) {
                cancellers.push(exalt_sign_lord.name.clone());
            }
            if let Some(ex_p) = planet_exalted_in_deb_sign {
                if in_kendra(ex_p) && !cancellers.contains(&ex_p.name) {
                    cancellers.push(ex_p.name.clone());
                }
            }

            if !cancellers.is_empty() {
                let mut involved = vec![p.name.clone()];
                involved.extend(cancellers.clone());
                yogas.push(YogaItem {
                    name: format!("Neecha Bhanga Rajayoga ({})", p.name),
                    category: "Rajayoga".to_string(),
                    present: true,
                    strength: "Strong".to_string(),
                    planets: involved,
                    description: format!(
                        "Debilitation of {} is cancelled via Kendra placement of {} — rises high after early challenges.",
                        p.name,
                        cancellers.join(" & ")
                    ),
                });
            }
        }
    }

    // 12. Parivartana Yoga (Mutual sign exchange between any two of Sun..Saturn)
    for i in 0..7 {
        for j in (i + 1)..7 {
            if RASHI_LORD_IDX[planets[i].rashi] == j && RASHI_LORD_IDX[planets[j].rashi] == i {
                let kind = if is_dusthana(planets[i].house) || is_dusthana(planets[j].house) {
                    "Dainya Parivartana"
                } else {
                    "Maha Parivartana"
                };
                yogas.push(YogaItem {
                    name: format!("{kind} Yoga"),
                    category: "Special".to_string(),
                    present: true,
                    strength: "Strong".to_string(),
                    planets: vec![planets[i].name.clone(), planets[j].name.clone()],
                    description: format!("{} and {} exchange signs — powerful mutual reinforcement of houses {} and {}.", planets[i].name, planets[j].name, planets[i].house, planets[j].house),
                });
            }
        }
    }

    // 13. Manglik / Kuja Dosha (Mars in 1, 2, 4, 7, 8, 12 from Lagna)
    if matches!(mars.house, 1 | 2 | 4 | 7 | 8 | 12) {
        let strong_mars = matches!(mars.dignity.as_str(), "Own Sign" | "Exalted" | "Moolatrikona");
        yogas.push(YogaItem {
            name: "Kuja (Manglik) Dosha".to_string(),
            category: "Dosha".to_string(),
            present: true,
            strength: if strong_mars { "Mild" } else { "Afflicted" }.to_string(),
            planets: vec!["Mars".into()],
            description: format!("Mars in house {} from Lagna — indicates fiery energy in partnerships{}.", mars.house, if strong_mars { " (mitigated by strong dignity)" } else { "" }),
        });
    }

    // 14. Kaal Sarp Dosha (all 7 planets hemmed strictly on one side of Rahu-Ketu axis)
    let r_lon = rahu.longitude;
    let k_lon = ketu.longitude;
    let all_r_to_k = planets[0..7].iter().all(|p| {
        let d = normalize_deg(p.longitude - r_lon);
        d > 0.0 && d < 180.0
    });
    let all_k_to_r = planets[0..7].iter().all(|p| {
        let d = normalize_deg(p.longitude - k_lon);
        d > 0.0 && d < 180.0
    });
    if all_r_to_k || all_k_to_r {
        yogas.push(YogaItem {
            name: "Kaal Sarp Dosha".to_string(),
            category: "Dosha".to_string(),
            present: true,
            strength: "Afflicted".to_string(),
            planets: vec!["Rahu".into(), "Ketu".into()],
            description: "All seven classical planets lie on one side of the Rahu-Ketu axis — intense karmic focus and sudden turning points.".to_string(),
        });
    }

    // 15. Guru-Chandal Yoga (Jupiter + Rahu)
    if jup.rashi == rahu.rashi {
        yogas.push(YogaItem {
            name: "Guru-Chandal Yoga".to_string(),
            category: "Dosha".to_string(),
            present: true,
            strength: "Afflicted".to_string(),
            planets: vec!["Jupiter".into(), "Rahu".into()],
            description: "Jupiter conjoined with Rahu — unconventional wisdom, questioning of dogma, requires ethical grounding.".to_string(),
        });
    }

    // 16. Pitra / Grahan Dosha (Sun or Moon with Rahu/Ketu)
    if sun.rashi == rahu.rashi || sun.rashi == ketu.rashi {
        yogas.push(YogaItem {
            name: "Surya Grahan / Pitra Dosha".to_string(),
            category: "Dosha".to_string(),
            present: true,
            strength: "Mild".to_string(),
            planets: vec!["Sun".into(), if sun.rashi == rahu.rashi { "Rahu" } else { "Ketu" }.into()],
            description: "Sun conjoined with lunar node — karmic themes around authority, vitality & ancestral lineage.".to_string(),
        });
    }
    if moon.rashi == rahu.rashi || moon.rashi == ketu.rashi {
        yogas.push(YogaItem {
            name: "Chandra Grahan Dosha".to_string(),
            category: "Dosha".to_string(),
            present: true,
            strength: "Mild".to_string(),
            planets: vec!["Moon".into(), if moon.rashi == rahu.rashi { "Rahu" } else { "Ketu" }.into()],
            description: "Moon conjoined with lunar node — heightened emotional sensitivity, intuition & need for mental grounding.".to_string(),
        });
    }

    let _ = (ven, sat, is_trikona(1));
    yogas
}
