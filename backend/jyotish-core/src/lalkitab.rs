use crate::models::{
    DivisionalChart, DivisionalPlacement, LalKitabPlanet, LalKitabResult, LalKitabRina,
    PlanetPosition,
};

/// Classical Lal Kitab Varshphal house-shift table (12-year repeating cycle: age_mod_12 -> natal_house 1..12 -> annual_house 1..12)
/// Standard Pt. Roop Chand Joshi Varshphal chart mapping
const LK_VARSHPHAL_TABLE: [[usize; 12]; 12] = [
    // Rem 1 (Age 1, 13, 25, 37...)
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    // Rem 2 (Age 2, 14, 26...)
    [4, 9, 10, 5, 7, 1, 11, 3, 12, 8, 6, 2],
    // Rem 3 (Age 3, 15, 27...)
    [7, 4, 8, 9, 1, 10, 12, 5, 6, 11, 2, 3],
    // Rem 4 (Age 4, 16, 28...)
    [10, 12, 5, 2, 6, 8, 4, 1, 11, 3, 7, 9],
    // Rem 5 (Age 5, 17, 29...)
    [9, 5, 12, 11, 8, 4, 2, 10, 7, 1, 3, 6],
    // Rem 6 (Age 6, 18, 30...)
    [11, 8, 9, 6, 10, 7, 3, 12, 1, 2, 5, 4],
    // Rem 7 (Age 7, 19, 31...)
    [2, 11, 1, 8, 4, 9, 5, 6, 3, 12, 10, 7],
    // Rem 8 (Age 8, 20, 32...)
    [6, 3, 2, 10, 11, 5, 8, 9, 4, 7, 12, 1],
    // Rem 9 (Age 9, 21, 33...)
    [8, 6, 4, 12, 2, 3, 9, 11, 10, 5, 1, 7],
    // Rem 10 (Age 10, 22, 34...)
    [5, 7, 11, 1, 12, 2, 6, 4, 8, 9, 3, 10],
    // Rem 11 (Age 11, 23, 35...)
    [12, 10, 6, 3, 9, 11, 1, 7, 2, 4, 8, 5],
    // Rem 12 (Age 12, 24, 36...)
    [3, 1, 7, 7, 3, 12, 10, 2, 5, 6, 9, 11],
];

pub fn varshphal_house(natal_house: usize, age: usize) -> usize {
    let row = (age.saturating_sub(1)) % 12;
    let col = (natal_house.saturating_sub(1)) % 12;
    LK_VARSHPHAL_TABLE[row][col]
}

fn pakka_ghar_info(p_idx: usize) -> (usize, &'static [usize], &'static [usize]) {
    // (primary_pakka_ghar, exaltation_houses, debilitation_houses)
    match p_idx {
        0 => (1, &[1, 5, 9], &[6, 7, 10]),        // Sun
        1 => (4, &[2, 4], &[8, 10, 11]),          // Moon
        2 => (3, &[1, 3, 8, 10], &[4, 8]),        // Mars
        3 => (7, &[1, 6, 7], &[3, 8, 9, 12]),     // Mercury
        4 => (2, &[2, 4, 5, 9, 12], &[6, 7, 10]), // Jupiter
        5 => (7, &[2, 7, 12], &[1, 6, 9]),        // Venus
        6 => (8, &[7, 8, 10, 11], &[1, 4, 5]),    // Saturn
        7 => (12, &[3, 6], &[1, 5, 8, 9, 12]),    // Rahu
        _ => (6, &[6, 9, 12], &[3, 4, 8]),        // Ketu
    }
}

fn lal_kitab_upaya(p_idx: usize, house: usize) -> String {
    match p_idx {
        0 => format!("Offer water (Arghya) to rising Sun in copper vessel; avoid accepting free gifts for House {} harmony.", house),
        1 => format!("Respect mother/elders and keep silver or water in north-east corner to stabilize Moon in House {}.", house),
        2 => format!("Share sweet food (halwa/jaggery) on Tuesdays and maintain patience with siblings for Mars in House {}.", house),
        3 => format!("Feed green fodder to cows or birds on Wednesdays and keep speech clear for Mercury in House {}.", house),
        4 => format!("Apply saffron/turmeric tilak and honor teachers/elders to strengthen Jupiter in House {}.", house),
        5 => format!("Maintain cleanliness, wear light/clean attire, and offer white sweets on Fridays for Venus in House {}.", house),
        6 => format!("Donate mustard oil or black sesame on Saturdays and avoid arrogance toward workers for Saturn in House {}.", house),
        7 => format!("Keep a small square silver piece and avoid clutter on the roof/staircase to calm Rahu in House {}.", house),
        _ => format!("Feed stray dogs and practice quiet charity at temples to harmonize Ketu in House {}.", house),
    }
}

pub fn compute_lal_kitab(planets: &[PlanetPosition], birth_year: i32) -> LalKitabResult {
    // Current reference year (approximate; frontend can also compute any age via varshphal table)
    let age = (2026 - birth_year).clamp(1, 100) as usize;

    let mut lk_planets = Vec::with_capacity(planets.len());
    let mut chart_placements = Vec::with_capacity(planets.len());

    // Track houses occupied by each planet index (0..9)
    let mut p_house = [1usize; 9];
    for (idx, p) in planets.iter().enumerate().take(9) {
        p_house[idx] = p.house;
    }

    for (idx, p) in planets.iter().enumerate().take(9) {
        let (pakka, good_h, stress_h) = pakka_ghar_info(idx);
        let h = p.house;
        let nature = if h == pakka || good_h.contains(&h) {
            "Benefic (Nek)"
        } else if stress_h.contains(&h) {
            "Challenged (Bad)"
        } else {
            "Neutral / Mixed"
        };
        let vh = varshphal_house(h, age);
        let note = if h == pakka {
            format!("In Pakka Ghar (H{}): naturally stable and protective.", pakka)
        } else if good_h.contains(&h) {
            format!("Strong Lal Kitab house (H{}); supports growth without heavy friction.", h)
        } else if stress_h.contains(&h) {
            format!("Sensitive Lal Kitab house (H{}); benefits from regular practical Upaya.", h)
        } else {
            format!("Balanced placement in H{}; results depend on annual Varshphal (H{}).", h, vh)
        };

        lk_planets.push(LalKitabPlanet {
            id: p.id.clone(),
            name: p.name.clone(),
            abbr: p.abbr.clone(),
            natal_house: h,
            varshphal_house: vh,
            pakka_ghar: pakka,
            nature: nature.to_string(),
            note,
            upaya: lal_kitab_upaya(idx, h),
        });

        // Aries-fixed Kaalpurush chart: House h maps directly to Rashi (h - 1)
        chart_placements.push(DivisionalPlacement {
            id: p.id.clone(),
            abbr: p.abbr.clone(),
            rashi: (h - 1) % 12,
            degree_in_rashi: p.degree_in_rashi,
            retrograde: p.retrograde,
            combust: p.combust,
            dignity: p.dignity.clone(),
            vargottama: p.vargottama,
        });
    }

    // Classical Lal Kitab Karmic Debts (Rinas)
    let has_any = |indices: &[usize], houses: &[usize]| -> bool {
        indices.iter().any(|&pi| houses.contains(&p_house[pi]))
    };

    let rinas = vec![
        LalKitabRina {
            name: "Pitra Rin (Ancestral Debt)".to_string(),
            present: has_any(&[3, 5, 7], &[2, 5, 9, 12]),
            trigger: "Mercury, Venus, or Rahu in Houses 2, 5, 9, or 12".to_string(),
            effect: "Delays in lineage/recognition or recurring family obligations.".to_string(),
            remedy: "Collect small equal contributions from family members and donate to a temple or community kitchen.".to_string(),
        },
        LalKitabRina {
            name: "Swa Rin (Self Debt)".to_string(),
            present: has_any(&[5, 6, 7, 8], &[5]),
            trigger: "Venus, Saturn, Rahu, or Ketu in House 5".to_string(),
            effect: "Self-sabotage in creative decisions or sudden shifts in plans.".to_string(),
            remedy: "Offer coconut or almonds at a place of worship and keep promises strictly.".to_string(),
        },
        LalKitabRina {
            name: "Matri Rin (Mother's Debt)".to_string(),
            present: p_house[8] == 4,
            trigger: "Ketu in House 4".to_string(),
            effect: "Restlessness in domestic peace or property/vehicle matters.".to_string(),
            remedy: "Flow equal-value silver coins or rice in clean running water with family consent.".to_string(),
        },
        LalKitabRina {
            name: "Stri Rin (Spouse Debt)".to_string(),
            present: has_any(&[0, 1, 7], &[2, 7]),
            trigger: "Sun, Moon, or Rahu in Houses 2 or 7".to_string(),
            effect: "Friction in partnerships or sudden expenses around domestic milestones.".to_string(),
            remedy: "Feed cows or donate green/white grains collectively as a family on auspicious days.".to_string(),
        },
        LalKitabRina {
            name: "Rishtedar Rin (Relatives' Debt)".to_string(),
            present: has_any(&[3, 8], &[1, 8]),
            trigger: "Mercury or Ketu in Houses 1 or 8".to_string(),
            effect: "Misunderstandings with extended relatives or unexpected work interruptions.".to_string(),
            remedy: "Contribute to medical aid or food distribution for the needy.".to_string(),
        },
        LalKitabRina {
            name: "Kudrati / Daivi Rin (Nature's Debt)".to_string(),
            present: has_any(&[1, 2], &[6]),
            trigger: "Moon or Mars in House 6".to_string(),
            effect: "Health fluctuations or disputes with peers/neighbors.".to_string(),
            remedy: "Feed birds, dogs, and cows regularly; avoid harming trees or water sources.".to_string(),
        },
    ];

    let chart = DivisionalChart {
        code: "LK".to_string(),
        name: "Lal Kitab Kundli".to_string(),
        sanskrit_name: "Lal Kitab (Aries-Fixed Kaalpurush)".to_string(),
        signification: "Fixed-house Lal Kitab chart with Pakka Ghar & karmic debt diagnostics".to_string(),
        lagna_rashi: 0,
        placements: chart_placements,
    };

    LalKitabResult {
        age,
        chart,
        planets: lk_planets,
        rinas,
    }
}
