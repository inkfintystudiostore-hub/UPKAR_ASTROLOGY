use crate::constants::*;
use crate::models::{
    BirthData, ChartCalculationResponse, DoshaCheck, KootaScore, ManglikReport, MatchResult,
    SynastryInsight,
};
use crate::predictions::natal_dasha_lord_score;
use crate::vargas::varga_rashi;

/// Classical 14x14 Parashara / Muhurta Chintamani Yoni compatibility matrix
/// Order: 0=Horse, 1=Elephant, 2=Sheep, 3=Serpent, 4=Dog, 5=Cat, 6=Rat,
///        7=Cow, 8=Buffalo, 9=Tiger, 10=Deer, 11=Monkey, 12=Mongoose, 13=Lion
const YONI_NAMES: [&str; 14] = [
    "Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat",
    "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion",
];

const YONI_MATRIX: [[f64; 14]; 14] = [
    //Ho  El  Sh  Se  Do  Ca  Ra  Co  Bu  Ti  De  Mo  Mg  Li
    [4., 2., 2., 3., 2., 2., 2., 1., 0., 1., 3., 3., 2., 1.], // 0 Horse
    [2., 4., 3., 3., 2., 2., 2., 2., 3., 1., 2., 3., 2., 0.], // 1 Elephant
    [2., 3., 4., 2., 1., 2., 1., 3., 3., 1., 2., 0., 3., 1.], // 2 Sheep
    [3., 3., 2., 4., 2., 1., 1., 1., 1., 2., 2., 2., 0., 2.], // 3 Serpent
    [2., 2., 1., 2., 4., 2., 1., 2., 2., 1., 0., 2., 1., 1.], // 4 Dog
    [2., 2., 2., 1., 2., 4., 0., 2., 2., 1., 3., 3., 2., 1.], // 5 Cat
    [2., 2., 1., 1., 1., 0., 4., 2., 2., 2., 2., 2., 1., 2.], // 6 Rat
    [1., 2., 3., 1., 2., 2., 2., 4., 3., 0., 3., 2., 2., 1.], // 7 Cow
    [0., 3., 3., 1., 2., 2., 2., 3., 4., 1., 2., 2., 2., 1.], // 8 Buffalo
    [1., 1., 1., 2., 1., 1., 2., 0., 1., 4., 1., 1., 2., 1.], // 9 Tiger
    [3., 2., 2., 2., 0., 3., 2., 3., 2., 1., 4., 2., 2., 1.], // 10 Deer
    [3., 3., 0., 2., 2., 3., 2., 2., 2., 1., 2., 4., 3., 2.], // 11 Monkey
    [2., 2., 3., 0., 1., 2., 1., 2., 2., 2., 2., 3., 4., 2.], // 12 Mongoose
    [1., 0., 1., 2., 1., 1., 2., 1., 1., 1., 1., 2., 2., 4.], // 13 Lion
];

fn sign_lords_friendship_score(la: usize, lb: usize) -> f64 {
    if la == lb {
        return 5.0;
    }
    match (NAISARGIKA_MAITRI[la][lb], NAISARGIKA_MAITRI[lb][la]) {
        (1, 1) => 5.0,
        (1, 0) | (0, 1) => 4.0,
        (0, 0) => 3.0,
        (1, -1) | (-1, 1) => 1.0,
        (0, -1) | (-1, 0) => 0.5,
        _ => 0.0,
    }
}

fn eval_manglik(
    chart: &ChartCalculationResponse,
    partner: &ChartCalculationResponse,
) -> ManglikReport {
    let mars = &chart.planets[2];
    let moon = &chart.planets[1];
    let venus = &chart.planets[5];
    let jup = &chart.planets[4];

    let h_lagna = mars.house;
    let h_moon = ((mars.rashi + 12 - moon.rashi) % 12) + 1;
    let h_venus = ((mars.rashi + 12 - venus.rashi) % 12) + 1;

    let is_kuja_h = |h: usize| matches!(h, 1 | 2 | 4 | 7 | 8 | 12);
    let from_lagna = is_kuja_h(h_lagna);
    let from_moon = is_kuja_h(h_moon);
    let from_venus = is_kuja_h(h_venus);

    let count = (from_lagna as u8) + (from_moon as u8) + (from_venus as u8);
    if count == 0 {
        return ManglikReport {
            from_lagna: false,
            from_moon: false,
            from_venus: false,
            mars_house_lagna: h_lagna,
            mars_house_moon: h_moon,
            mars_house_venus: h_venus,
            severity: "None".to_string(),
            cancelled: false,
            cancellation_reasons: Vec::new(),
        };
    }

    let mut reasons = Vec::new();
    // 1. Mars in Own Sign (Aries/Scorpio) or Exalted (Capricorn)
    if matches!(mars.rashi, 0 | 7 | 9) {
        reasons.push(format!("Mars is {} in {}", mars.dignity, RASHI_SHORT[mars.rashi]));
    }
    // 2. Mars in Leo or Aquarius
    if matches!(mars.rashi, 4 | 10) {
        reasons.push(format!("Mars in {} (classical exemption)", RASHI_SHORT[mars.rashi]));
    }
    // 3. Classical house-sign exemptions
    let hs_exempt = (h_lagna == 2 && matches!(mars.rashi, 2 | 5))
        || (h_lagna == 4 && matches!(mars.rashi, 0 | 7))
        || (h_lagna == 7 && matches!(mars.rashi, 3 | 9))
        || (h_lagna == 8 && matches!(mars.rashi, 8 | 11))
        || (h_lagna == 12 && matches!(mars.rashi, 1 | 6));
    if hs_exempt {
        reasons.push(format!("Mars in H{h_lagna} in {} (house-sign Parihara)", RASHI_SHORT[mars.rashi]));
    }
    // 4. Jupiter conjunct or aspecting Mars (1, 5, 7, 9 from Jupiter)
    let jup_to_mars = ((mars.rashi + 12 - jup.rashi) % 12) + 1;
    if matches!(jup_to_mars, 1 | 5 | 7 | 9) {
        reasons.push("Jupiter aspects/conjoins Mars (benefic protection)".to_string());
    }
    // 5. Partner has Saturn, Rahu, or Ketu in 1/4/7/8/12 from Lagna (malefic balance)
    let partner_balance = [6usize, 7, 8]
        .iter()
        .any(|&idx| matches!(partner.planets[idx].house, 1 | 4 | 7 | 8 | 12));
    if partner_balance {
        reasons.push("Partner has Saturn/Rahu/Ketu in H1/4/7/8/12 (cross-chart balance)".to_string());
    }

    let cancelled = !reasons.is_empty();
    let severity = if cancelled {
        "Cancelled".to_string()
    } else if from_lagna && (from_moon || from_venus) {
        if count == 3 {
            "High (Lagna + Moon + Venus)".to_string()
        } else {
            "High".to_string()
        }
    } else if from_lagna {
        "Moderate".to_string()
    } else {
        "Low (Moon/Venus only)".to_string()
    };

    ManglikReport {
        from_lagna,
        from_moon,
        from_venus,
        mars_house_lagna: h_lagna,
        mars_house_moon: h_moon,
        mars_house_venus: h_venus,
        severity,
        cancelled,
        cancellation_reasons: reasons,
    }
}

/// Full 36-point Ashtakoota (Guna Milan) with classical Parihara (cancellations),
/// 3-chart Manglik analysis, and D-9 / 7th House / Darakaraka / Dasha synastry.
/// Convention: person_a = Bride / Partner 1, person_b = Groom / Partner 2.
pub fn compute_match(person_a: &BirthData, person_b: &BirthData) -> Result<MatchResult, String> {
    let chart_a = crate::calculate_chart(person_a)?;
    let chart_b = crate::calculate_chart(person_b)?;

    let m_a = &chart_a.planets[1];
    let m_b = &chart_b.planets[1];

    let r_a = m_a.rashi;
    let r_b = m_b.rashi;
    let n_a = m_a.nakshatra;
    let n_b = m_b.nakshatra;
    let p_a = m_a.pada;
    let p_b = m_b.pada;

    // 1. Varna (Max 1): Brahmin=3 (Water: 3,7,11), Kshatriya=2 (Fire: 0,4,8), Vaishya=1 (Earth: 1,5,9), Shudra=0 (Air: 2,6,10)
    let varna = |r: usize| match r % 4 {
        3 => 3,
        0 => 2,
        1 => 1,
        _ => 0,
    };
    let varna_name = |v: usize| match v {
        3 => "Brahmin",
        2 => "Kshatriya",
        1 => "Vaishya",
        _ => "Shudra",
    };
    let va = varna(r_a);
    let vb = varna(r_b);
    let v_score = if vb >= va { 1.0 } else { 0.0 };

    // 2. Vashya (Max 2): 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
    let vashya_grp = |r: usize, deg: f64| match r {
        0 | 1 => 0,
        2 | 5 | 6 | 10 => 1,
        3 | 11 => 2,
        4 => 3,
        7 => 4,
        8 => if deg < 15.0 { 1 } else { 0 },
        _ => if deg < 15.0 { 0 } else { 2 },
    };
    let vashya_names = ["Chatushpada", "Manava", "Jalachara", "Vanachara", "Keeta"];
    let vg_a = vashya_grp(r_a, m_a.degree_in_rashi);
    let vg_b = vashya_grp(r_b, m_b.degree_in_rashi);
    const VASHYA_MATRIX: [[f64; 5]; 5] = [
        [2.0, 1.0, 1.0, 0.0, 1.0],
        [1.0, 2.0, 0.5, 0.0, 1.0],
        [1.0, 0.5, 2.0, 1.0, 1.0],
        [0.0, 0.0, 1.0, 2.0, 0.0],
        [1.0, 1.0, 1.0, 0.0, 2.0],
    ];
    let vashya_score = VASHYA_MATRIX[vg_a][vg_b];

    // 3. Tara (Max 3)
    let t1 = ((n_b + 27 - n_a) % 27) % 9;
    let t2 = ((n_a + 27 - n_b) % 27) % 9;
    let good_tara = |t: usize| matches!(t, 0 | 1 | 3 | 5 | 7 | 8);
    let tara_score = match (good_tara(t1), good_tara(t2)) {
        (true, true) => 3.0,
        (true, false) | (false, true) => 1.5,
        (false, false) => 0.0,
    };

    // 4. Yoni (Max 4): Full 14x14 classical animal matrix (0, 1, 2, 3, 4)
    let yoni_id: [usize; 27] = [
        0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1,
    ];
    let ya = yoni_id[n_a];
    let yb = yoni_id[n_b];
    let yoni_score = YONI_MATRIX[ya][yb];
    let yoni_tier = match yoni_score as u8 {
        4 => "Same Yoni (Peak)",
        3 => "Friendly",
        2 => "Neutral",
        1 => "Unfriendly",
        _ => "Sworn Enemy",
    };

    // 5. Graha Maitri (Max 5): friendship between Moon sign lords
    let la = RASHI_LORD_IDX[r_a];
    let lb = RASHI_LORD_IDX[r_b];
    let maitri_score = sign_lords_friendship_score(la, lb);

    // D-9 Moon sign lord friendship (used for classical Dosha cancellations & synastry)
    let d9_ma_r = varga_rashi(m_a.longitude, 9);
    let d9_mb_r = varga_rashi(m_b.longitude, 9);
    let d9_maitri = sign_lords_friendship_score(RASHI_LORD_IDX[d9_ma_r], RASHI_LORD_IDX[d9_mb_r]);

    // 6. Gana (Max 6): 0=Deva, 1=Manushya, 2=Rakshasa (Bride=A, Groom=B)
    let gana_tbl: [usize; 27] = [
        0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
    ];
    let gana_names = ["Deva", "Manushya", "Rakshasa"];
    let ga = gana_tbl[n_a];
    let gb = gana_tbl[n_b];
    let gana_score = match (ga, gb) {
        (x, y) if x == y => 6.0,
        (1, 0) => 6.0, // Bride Manushya + Groom Deva
        (0, 1) => 5.0, // Bride Deva + Groom Manushya
        (0, 2) => 1.0, // Bride Deva + Groom Rakshasa
        _ => 0.0,      // Rakshasa + Manushya or Bride Rakshasa + Groom Deva
    };
    let gana_dosha = gana_score <= 1.0;
    let gana_cancelled = gana_dosha && (maitri_score >= 5.0 || d9_maitri >= 5.0);

    // 8. Nadi (Max 8) — computed before Bhakoot because Bhakoot Parihara checks Nadi!
    let nadi_tbl: [usize; 27] = [
        0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2,
    ];
    let nadi_names = ["Adi (Vata)", "Madhya (Pitta)", "Antya (Kapha)"];
    let na = nadi_tbl[n_a];
    let nb = nadi_tbl[n_b];
    let same_nadi = na == nb;
    let mut nadi_cancel_reason: Option<&str> = None;
    if same_nadi {
        if r_a == r_b && n_a != n_b {
            nadi_cancel_reason = Some("Same Rashi, different Nakshatra (Parihara)");
        } else if n_a == n_b && r_a != r_b {
            nadi_cancel_reason = Some("Same Nakshatra, different Rashi (Parihara)");
        } else if n_a == n_b && p_a != p_b && !((p_a == 1 && p_b == 4) || (p_a == 4 && p_b == 1)) {
            nadi_cancel_reason = Some("Same Nakshatra, compatible different Padas (Parihara)");
        }
    }
    let nadi_cancelled = same_nadi && nadi_cancel_reason.is_some();
    let active_nadi_dosha = same_nadi && !nadi_cancelled;
    let nadi_score = if !same_nadi || nadi_cancelled { 8.0 } else { 0.0 };

    // 7. Bhakoot (Max 7): 2/12 Dwirdwadasha, 5/9 Navapanchama, 6/8 Shadashtaka
    // Classical Parihara: mutual friend Moon lords (5/5) or D-9 Moon lords (5/5) AND no active Nadi Dosha
    let dist = ((r_b + 12 - r_a) % 12) + 1;
    let bhakoot_bad = matches!(dist, 2 | 12 | 5 | 9 | 6 | 8);
    let bhakoot_type = match dist {
        2 | 12 => "2/12 Dwirdwadasha",
        5 | 9 => "5/9 Navapanchama",
        6 | 8 => "6/8 Shadashtaka",
        _ => "Harmonious",
    };
    let bhakoot_cancelled = bhakoot_bad && !active_nadi_dosha && (maitri_score >= 5.0 || d9_maitri >= 5.0);
    let bhakoot_score = if !bhakoot_bad || bhakoot_cancelled { 7.0 } else { 0.0 };

    let mut dosha_checks = Vec::new();
    dosha_checks.push(DoshaCheck {
        name: "Nadi Dosha".into(),
        present: same_nadi,
        cancelled: nadi_cancelled,
        detail: if !same_nadi {
            format!("Clear ({} vs {})", nadi_names[na], nadi_names[nb])
        } else if let Some(reason) = nadi_cancel_reason {
            format!("Cancelled — {reason}")
        } else if maitri_score >= 5.0 {
            format!("Present ({}) — partially softened by strong Graha Maitri", nadi_names[na])
        } else {
            format!("Active ({} / {}) — genetic & health constitution mismatch", nadi_names[na], nadi_names[nb])
        },
    });
    dosha_checks.push(DoshaCheck {
        name: "Bhakoot Dosha".into(),
        present: bhakoot_bad,
        cancelled: bhakoot_cancelled,
        detail: if !bhakoot_bad {
            format!("Clear ({}/{} Moon signs)", dist, if dist == 1 { 1 } else { 14 - dist })
        } else if bhakoot_cancelled {
            format!("Cancelled ({bhakoot_type}) — Moon/D-9 lords are mutual friends & Nadi clear")
        } else {
            format!("Active ({bhakoot_type}) — emotional/financial rhythm requires conscious alignment")
        },
    });
    dosha_checks.push(DoshaCheck {
        name: "Gana Dosha".into(),
        present: gana_dosha,
        cancelled: gana_cancelled,
        detail: if !gana_dosha {
            format!("Clear ({} + {})", gana_names[ga], gana_names[gb])
        } else if gana_cancelled {
            format!("Mitigated ({} + {}) — strong Moon/D-9 lord friendship eases temperament gap", gana_names[ga], gana_names[gb])
        } else {
            format!("Active ({} + {}) — distinct daily temperament & conflict style", gana_names[ga], gana_names[gb])
        },
    });

    let kootas = vec![
        KootaScore {
            name: "Varna".into(),
            obtained: v_score,
            max: 1.0,
            note: format!("{} ({}) vs {} ({})", person_a.name, varna_name(va), person_b.name, varna_name(vb)),
        },
        KootaScore {
            name: "Vashya".into(),
            obtained: vashya_score,
            max: 2.0,
            note: format!("{} vs {}", vashya_names[vg_a], vashya_names[vg_b]),
        },
        KootaScore {
            name: "Tara".into(),
            obtained: tara_score,
            max: 3.0,
            note: "Destiny & mutual wellbeing".into(),
        },
        KootaScore {
            name: "Yoni".into(),
            obtained: yoni_score,
            max: 4.0,
            note: format!("{} vs {} ({yoni_tier})", YONI_NAMES[ya], YONI_NAMES[yb]),
        },
        KootaScore {
            name: "Graha Maitri".into(),
            obtained: maitri_score,
            max: 5.0,
            note: format!("{} & {} planetary friendship", PLANET_NAMES[la], PLANET_NAMES[lb]),
        },
        KootaScore {
            name: "Gana".into(),
            obtained: gana_score,
            max: 6.0,
            note: format!(
                "{} vs {}{}",
                gana_names[ga],
                gana_names[gb],
                if gana_cancelled { " (Mitigated)" } else { "" }
            ),
        },
        KootaScore {
            name: "Bhakoot".into(),
            obtained: bhakoot_score,
            max: 7.0,
            note: format!(
                "Moon signs {}/{} apart{}",
                dist,
                if dist == 1 { 1 } else { 14 - dist },
                if bhakoot_cancelled {
                    format!(" ({bhakoot_type} — Cancelled)")
                } else if bhakoot_bad {
                    format!(" ({bhakoot_type})")
                } else {
                    String::new()
                }
            ),
        },
        KootaScore {
            name: "Nadi".into(),
            obtained: nadi_score,
            max: 8.0,
            note: format!(
                "{} vs {}{}",
                nadi_names[na],
                nadi_names[nb],
                if nadi_cancelled { " (Parihara Cancelled)" } else { "" }
            ),
        },
    ];

    let total_score: f64 = kootas.iter().map(|k| k.obtained).sum();

    // 3-Chart Manglik / Kuja Dosha + Classical Bhanga
    let manglik_report_a = eval_manglik(&chart_a, &chart_b);
    let manglik_report_b = eval_manglik(&chart_b, &chart_a);
    let manglik_a = (manglik_report_a.from_lagna || manglik_report_a.from_moon || manglik_report_a.from_venus)
        && !manglik_report_a.cancelled;
    let manglik_b = (manglik_report_b.from_lagna || manglik_report_b.from_moon || manglik_report_b.from_venus)
        && !manglik_report_b.cancelled;

    let manglik_note = match (manglik_a, manglik_b) {
        (false, false) => {
            if manglik_report_a.cancelled || manglik_report_b.cancelled {
                "Kuja Dosha present in chart(s) but cancelled by classical Parihara — Clear.".to_string()
            } else {
                "Neither chart has active Kuja/Manglik Dosha (Lagna, Moon, Venus) — Clear.".to_string()
            }
        }
        (true, true) => "Both charts have active Kuja Dosha — Mutual cancellation applies.".to_string(),
        (true, false) => format!(
            "{} has {} Manglik Dosha (Mars H{} Lagna, H{} Moon, H{} Venus); {} is clear.",
            person_a.name,
            manglik_report_a.severity,
            manglik_report_a.mars_house_lagna,
            manglik_report_a.mars_house_moon,
            manglik_report_a.mars_house_venus,
            person_b.name
        ),
        (false, true) => format!(
            "{} has {} Manglik Dosha (Mars H{} Lagna, H{} Moon, H{} Venus); {} is clear.",
            person_b.name,
            manglik_report_b.severity,
            manglik_report_b.mars_house_lagna,
            manglik_report_b.mars_house_moon,
            manglik_report_b.mars_house_venus,
            person_a.name
        ),
    };

    // Beyond Ashtakoota: Holistic Synastry (D-9, 7th House/Venus, Darakaraka, Lagna Resonance, Dasha Alignment)
    let mut synastry_insights = Vec::new();
    let mut d9_7th_pts = 0i32;
    let mut cross_pts = 0i32;

    // 1. Navamsha (D-9) Compatibility
    let d9_la_r = varga_rashi(chart_a.lagna.longitude, 9);
    let d9_lb_r = varga_rashi(chart_b.lagna.longitude, 9);
    let d9_l_dist = ((d9_lb_r + 12 - d9_la_r) % 12) + 1;
    let d9_good = d9_maitri >= 4.0 || matches!(d9_l_dist, 1 | 5 | 7 | 9 | 3 | 11);
    if d9_maitri >= 4.0 { d9_7th_pts += 5; }
    if matches!(d9_l_dist, 1 | 5 | 7 | 9) { d9_7th_pts += 5; } else if matches!(d9_l_dist, 6 | 8) { d9_7th_pts -= 3; }
    synastry_insights.push(SynastryInsight {
        category: "Navamsha (D-9) Harmony".into(),
        status: if d9_good && d9_maitri >= 4.0 { "Strong" } else if d9_good { "Supportive" } else { "Mixed" }.into(),
        detail: format!(
            "D-9 Lagnas {} & {} ({}/{} apart); D-9 Moon lords {} & {} ({:.1}/5 friendship).",
            RASHI_SHORT[d9_la_r],
            RASHI_SHORT[d9_lb_r],
            d9_l_dist,
            if d9_l_dist == 1 { 1 } else { 14 - d9_l_dist },
            PLANET_NAMES[RASHI_LORD_IDX[d9_ma_r]],
            PLANET_NAMES[RASHI_LORD_IDX[d9_mb_r]],
            d9_maitri
        ),
    });

    // 2. 7th House & Venus / Jupiter Marriage Promise
    let seventh_strength = |ch: &ChartCalculationResponse| -> (i32, String) {
        let h7_r = (ch.lagna.rashi + 6) % 12;
        let l7_idx = RASHI_LORD_IDX[h7_r];
        let l7 = &ch.planets[l7_idx];
        let ven = &ch.planets[5];
        let mut s = 0;
        match l7.dignity.as_str() {
            "Exalted" | "Moolatrikona" | "Own Sign" => s += 3,
            "Friend" => s += 1,
            "Debilitated" => s -= 3,
            "Enemy" => s -= 1,
            _ => {}
        }
        if matches!(l7.house, 1 | 4 | 5 | 7 | 9 | 10 | 11) { s += 2; } else if matches!(l7.house, 6 | 8 | 12) { s -= 2; }
        if matches!(ven.dignity.as_str(), "Exalted" | "Own Sign" | "Moolatrikona") { s += 2; } else if ven.dignity == "Debilitated" || ven.combust { s -= 2; }
        (s, format!("7L {} in H{} ({}), Venus {}", l7.name, l7.house, l7.dignity, ven.dignity))
    };
    let (s7_a, s7_a_txt) = seventh_strength(&chart_a);
    let (s7_b, s7_b_txt) = seventh_strength(&chart_b);
    let s7_avg = (s7_a + s7_b) / 2;
    d9_7th_pts += s7_avg.clamp(-4, 6);
    synastry_insights.push(SynastryInsight {
        category: "7th House & Venus Promise".into(),
        status: if s7_avg >= 3 { "Strong" } else if s7_avg >= 0 { "Supportive" } else { "Caution" }.into(),
        detail: format!("{}: {s7_a_txt}. {}: {s7_b_txt}.", person_a.name, person_b.name),
    });

    // 3. Jaimini Darakaraka (DK) Cross-Chart Synastry
    let dk_a = chart_a.planets.iter().find(|p| p.karaka == "DK");
    let dk_b = chart_b.planets.iter().find(|p| p.karaka == "DK");
    let dk_match = match (dk_a, dk_b) {
        (Some(da), Some(db)) => {
            let a_hits_b = da.rashi == chart_b.lagna.rashi
                || da.rashi == chart_b.planets[1].rashi
                || da.rashi == (chart_b.lagna.rashi + 6) % 12;
            let b_hits_a = db.rashi == chart_a.lagna.rashi
                || db.rashi == chart_a.planets[1].rashi
                || db.rashi == (chart_a.lagna.rashi + 6) % 12;
            if a_hits_b || b_hits_a {
                cross_pts += 6;
                ("Strong", format!("{} DK ({} in {}) & {} DK ({} in {}) directly link to partner's Lagna/Moon/7th.", person_a.name, da.name, RASHI_SHORT[da.rashi], person_b.name, db.name, RASHI_SHORT[db.rashi]))
            } else {
                cross_pts += 2;
                ("Supportive", format!("{} DK is {} ({}); {} DK is {} ({}).", person_a.name, da.name, RASHI_SHORT[da.rashi], person_b.name, db.name, RASHI_SHORT[db.rashi]))
            }
        }
        _ => ("Supportive", "Darakaraka planets balanced across charts.".to_string()),
    };
    synastry_insights.push(SynastryInsight {
        category: "Jaimini Darakaraka (DK)".into(),
        status: dk_match.0.into(),
        detail: dk_match.1,
    });

    // 4. Lagna-to-Lagna & Ascendant Resonance
    let lag_dist = ((chart_b.lagna.rashi + 12 - chart_a.lagna.rashi) % 12) + 1;
    let lag_status = if matches!(lag_dist, 1 | 5 | 7 | 9) {
        cross_pts += 5;
        "Strong"
    } else if matches!(lag_dist, 3 | 11 | 4 | 10) {
        cross_pts += 2;
        "Supportive"
    } else {
        cross_pts -= 2;
        "Mixed"
    };
    synastry_insights.push(SynastryInsight {
        category: "Lagna Resonance".into(),
        status: lag_status.into(),
        detail: format!(
            "{} ({}) & {} ({}) Lagnas are {}/{} apart.",
            person_a.name,
            RASHI_SHORT[chart_a.lagna.rashi],
            person_b.name,
            RASHI_SHORT[chart_b.lagna.rashi],
            lag_dist,
            if lag_dist == 1 { 1 } else { 14 - lag_dist }
        ),
    });

    // 5. Current Vimshottari Dasha Alignment
    let (da_sc, _) = natal_dasha_lord_score(
        &chart_a.active_dasha_chain.mahadasha,
        chart_a.lagna.rashi,
        &chart_a.planets,
        &chart_a.shadbala,
    );
    let (db_sc, _) = natal_dasha_lord_score(
        &chart_b.active_dasha_chain.mahadasha,
        chart_b.lagna.rashi,
        &chart_b.planets,
        &chart_b.shadbala,
    );
    let dasha_status = if da_sc >= 3 && db_sc >= 3 {
        cross_pts += 4;
        "Strong"
    } else if da_sc >= 0 || db_sc >= 0 {
        cross_pts += 1;
        "Supportive"
    } else {
        cross_pts -= 2;
        "Caution"
    };
    synastry_insights.push(SynastryInsight {
        category: "Current Dasha Alignment".into(),
        status: dasha_status.into(),
        detail: format!(
            "{} in {}/{} · {} in {}/{}.",
            person_a.name,
            chart_a.active_dasha_chain.mahadasha,
            chart_a.active_dasha_chain.antardasha,
            person_b.name,
            chart_b.active_dasha_chain.mahadasha,
            chart_b.active_dasha_chain.antardasha
        ),
    });

    // Holistic Synastry Score (0..100): Ashtakoota (50) + Manglik/Dosha (15) + D9/7th (20) + Cross/Dasha (15)
    let koota_part = (total_score / 36.0) * 50.0;
    let manglik_part = if manglik_a == manglik_b { 15.0 } else { 5.0 };
    let d9_part = (10 + d9_7th_pts).clamp(0, 20) as f64;
    let cross_part = (7 + cross_pts).clamp(0, 15) as f64;
    let synastry_score = (koota_part + manglik_part + d9_part + cross_part)
        .round()
        .clamp(15.0, 99.0) as u8;

    let verdict = if total_score >= 28.0 && manglik_a == manglik_b {
        "Excellent Match"
    } else if total_score >= 22.0 && manglik_a == manglik_b {
        "Very Good Match"
    } else if total_score >= 18.0 {
        if manglik_a != manglik_b {
            "Good Guna — Check Manglik Mismatch"
        } else {
            "Average / Acceptable Match"
        }
    } else {
        "Challenging Match — Careful Review Advised"
    };

    Ok(MatchResult {
        person_a: chart_a,
        person_b: chart_b,
        kootas,
        total_score,
        max_score: 36.0,
        verdict: verdict.to_string(),
        manglik_a,
        manglik_b,
        manglik_note,
        manglik_report_a,
        manglik_report_b,
        dosha_checks,
        synastry_insights,
        synastry_score,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn yoni_matrix_is_symmetric_and_complete() {
        for i in 0..14 {
            assert_eq!(YONI_MATRIX[i][i], 4.0);
            for j in 0..14 {
                assert_eq!(YONI_MATRIX[i][j], YONI_MATRIX[j][i], "Asymmetric at ({i},{j})");
                assert!((0.0..=4.0).contains(&YONI_MATRIX[i][j]));
            }
        }
        // Verify Friendly (3) and Unfriendly (1) tiers exist
        assert_eq!(YONI_MATRIX[0][3], 3.0);
        assert_eq!(YONI_MATRIX[0][7], 1.0);
        assert_eq!(YONI_MATRIX[0][8], 0.0);
    }

    #[test]
    fn match_includes_dosha_checks_manglik_3chart_and_synastry() {
        let a = BirthData {
            name: "Bride".into(),
            year: 1992,
            month: 4,
            day: 10,
            hour: 8,
            minute: 15,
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
        };
        let b = BirthData {
            name: "Groom".into(),
            year: 1990,
            month: 11,
            day: 22,
            hour: 14,
            minute: 45,
            second: 0,
            tz_offset: 5.5,
            latitude: 19.076,
            longitude: 72.8777,
            altitude: 14.0,
            place: "Mumbai".into(),
            ayanamsha: "Lahiri".into(),
            node_type: "Mean".into(),
            horary_seed: None,
            ..Default::default()
        };
        let res = compute_match(&a, &b).expect("match failed");
        assert_eq!(res.kootas.len(), 8);
        assert_eq!(res.dosha_checks.len(), 3);
        assert_eq!(res.synastry_insights.len(), 5);
        assert!(res.synastry_score >= 15 && res.synastry_score <= 99);
        assert!(!res.manglik_report_a.severity.is_empty());
        assert!(!res.manglik_report_b.severity.is_empty());
    }
}
