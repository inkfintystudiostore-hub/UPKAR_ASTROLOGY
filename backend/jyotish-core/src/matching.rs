use crate::constants::*;
use crate::models::{BirthData, KootaScore, MatchResult};

/// Full 36-point Ashtakoota (Guna Milan) + Manglik comparison between Partner A (Bride/Person 1) and Partner B (Groom/Person 2)
pub fn compute_match(person_a: &BirthData, person_b: &BirthData) -> Result<MatchResult, String> {
    let chart_a = crate::calculate_chart(person_a)?;
    let chart_b = crate::calculate_chart(person_b)?;

    let m_a = &chart_a.planets[1];
    let m_b = &chart_b.planets[1];

    let r_a = m_a.rashi;
    let r_b = m_b.rashi;
    let n_a = m_a.nakshatra;
    let n_b = m_b.nakshatra;

    // 1. Varna (Max 1): Brahmin=3 (Water: 3,7,11), Kshatriya=2 (Fire: 0,4,8), Vaishya=1 (Earth: 1,5,9), Shudra=0 (Air: 2,6,10)
    let varna = |r: usize| match r % 4 {
        3 => 3,
        0 => 2,
        1 => 1,
        _ => 0,
    };
    let v_score = if varna(r_b) >= varna(r_a) { 1.0 } else { 0.0 };

    // 2. Vashya (Max 2): 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
    // Classical degree splits: Sagittarius 0-15 Manava / 15-30 Chatushpada; Capricorn 0-15 Chatushpada / 15-30 Jalachara
    let vashya_grp = |r: usize, deg: f64| match r {
        0 | 1 => 0,                                       // Aries, Taurus -> Chatushpada
        2 | 5 | 6 | 10 => 1,                              // Gemini, Virgo, Libra, Aquarius -> Manava
        3 | 11 => 2,                                      // Cancer, Pisces -> Jalachara
        4 => 3,                                           // Leo -> Vanachara
        7 => 4,                                           // Scorpio -> Keeta
        8 => if deg < 15.0 { 1 } else { 0 },              // Sagittarius split
        _ => if deg < 15.0 { 0 } else { 2 },              // Capricorn split
    };
    let vg_a = vashya_grp(r_a, m_a.degree_in_rashi);
    let vg_b = vashya_grp(r_b, m_b.degree_in_rashi);
    // Classical 5x5 Vashya score matrix [Chatushpada, Manava, Jalachara, Vanachara, Keeta]
    const VASHYA_MATRIX: [[f64; 5]; 5] = [
        [2.0, 1.0, 1.0, 0.0, 1.0], // Chatushpada
        [1.0, 2.0, 0.5, 0.0, 1.0], // Manava
        [1.0, 0.5, 2.0, 1.0, 1.0], // Jalachara
        [0.0, 0.0, 1.0, 2.0, 0.0], // Vanachara
        [1.0, 1.0, 1.0, 0.0, 2.0], // Keeta
    ];
    let vashya_score = VASHYA_MATRIX[vg_a][vg_b];

    // 3. Tara (Max 3): count from A to B and B to A mod 9; auspicious = 1,2,4,6,8,0 (1-indexed: 1,2,4,6,8,9)
    let t1 = ((n_b + 27 - n_a) % 27) % 9;
    let t2 = ((n_a + 27 - n_b) % 27) % 9;
    let good_tara = |t: usize| matches!(t, 0 | 1 | 3 | 5 | 7 | 8);
    let tara_score = match (good_tara(t1), good_tara(t2)) {
        (true, true) => 3.0,
        (true, false) | (false, true) => 1.5,
        (false, false) => 0.0,
    };

    // 4. Yoni (Max 4): 14 animal types mapped over 27 nakshatras
    let yoni_id: [usize; 27] = [
        0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1,
    ];
    let enemies = [(0, 8), (1, 13), (2, 11), (3, 12), (4, 10), (5, 6), (7, 9)];
    let ya = yoni_id[n_a];
    let yb = yoni_id[n_b];
    let is_yoni_enemy = enemies.iter().any(|&(x, y)| (ya == x && yb == y) || (ya == y && yb == x));
    let yoni_score = if ya == yb {
        4.0
    } else if is_yoni_enemy {
        0.0
    } else {
        2.0
    };

    // 5. Graha Maitri (Max 5): friendship between Moon sign lords
    let la = RASHI_LORD_IDX[r_a];
    let lb = RASHI_LORD_IDX[r_b];
    let maitri_score = if la == lb {
        5.0
    } else {
        match (NAISARGIKA_MAITRI[la][lb], NAISARGIKA_MAITRI[lb][la]) {
            (1, 1) => 5.0,
            (1, 0) | (0, 1) => 4.0,
            (0, 0) => 3.0,
            (1, -1) | (-1, 1) => 1.0,
            (0, -1) | (-1, 0) => 0.5,
            _ => 0.0,
        }
    };

    // 6. Gana (Max 6): 0=Deva, 1=Manushya, 2=Rakshasa
    let gana_tbl: [usize; 27] = [
        0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
    ];
    let ga = gana_tbl[n_a];
    let gb = gana_tbl[n_b];
    let gana_score = match (ga, gb) {
        (x, y) if x == y => 6.0,
        (0, 1) | (1, 0) => 5.0,
        (1, 2) | (2, 1) => 0.0,
        _ => 1.0,
    };

    // 7. Bhakoot (Max 7): relative sign distance; 2/12, 5/9, 6/8 give 0 unless lords are same/friends
    let dist = ((r_b + 12 - r_a) % 12) + 1;
    let bhakoot_bad = matches!(dist, 2 | 12 | 5 | 9 | 6 | 8);
    let bhakoot_score = if !bhakoot_bad || maitri_score >= 4.0 {
        7.0
    } else {
        0.0
    };

    // 8. Nadi (Max 8): 0=Adi, 1=Madhya, 2=Antya
    let nadi_tbl: [usize; 27] = [
        0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2,
    ];
    let nadi_names = ["Adi (Vata)", "Madhya (Pitta)", "Antya (Kapha)"];
    let na = nadi_tbl[n_a];
    let nb = nadi_tbl[n_b];
    let nadi_score = if na != nb { 8.0 } else { 0.0 };

    let kootas = vec![
        KootaScore { name: "Varna".into(), obtained: v_score, max: 1.0, note: "Spiritual & ego alignment".into() },
        KootaScore { name: "Vashya".into(), obtained: vashya_score, max: 2.0, note: "Mutual attraction & harmony".into() },
        KootaScore { name: "Tara".into(), obtained: tara_score, max: 3.0, note: "Destiny & mutual wellbeing".into() },
        KootaScore { name: "Yoni".into(), obtained: yoni_score, max: 4.0, note: "Instinctive & physical compatibility".into() },
        KootaScore { name: "Graha Maitri".into(), obtained: maitri_score, max: 5.0, note: format!("{} & {} planetary friendship", PLANET_NAMES[la], PLANET_NAMES[lb]) },
        KootaScore { name: "Gana".into(), obtained: gana_score, max: 6.0, note: "Temperament & daily nature".into() },
        KootaScore { name: "Bhakoot".into(), obtained: bhakoot_score, max: 7.0, note: format!("Moon signs {}/{} apart", dist, if dist == 1 { 1 } else { 14 - dist }) },
        KootaScore { name: "Nadi".into(), obtained: nadi_score, max: 8.0, note: format!("{} vs {}", nadi_names[na], nadi_names[nb]) },
    ];

    let total_score: f64 = kootas.iter().map(|k| k.obtained).sum();

    // Manglik check
    let manglik_a = matches!(chart_a.planets[2].house, 1 | 2 | 4 | 7 | 8 | 12);
    let manglik_b = matches!(chart_b.planets[2].house, 1 | 2 | 4 | 7 | 8 | 12);
    let manglik_note = match (manglik_a, manglik_b) {
        (false, false) => "Neither chart has Kuja/Manglik Dosha — Clear.".to_string(),
        (true, true) => "Both charts have Kuja Dosha — Mutual cancellation applies.".to_string(),
        (true, false) => format!("{} has Mars in house {} (Manglik); {} is non-Manglik.", person_a.name, chart_a.planets[2].house, person_b.name),
        (false, true) => format!("{} has Mars in house {} (Manglik); {} is non-Manglik.", person_b.name, chart_b.planets[2].house, person_a.name),
    };

    let verdict = if total_score >= 28.0 {
        "Excellent Match"
    } else if total_score >= 22.0 {
        "Very Good Match"
    } else if total_score >= 18.0 {
        "Average / Acceptable Match"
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
    })
}
