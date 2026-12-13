use crate::constants::*;
use crate::models::{
    BalanceItem, BirthData, CharacterProfile, CharacterSection, JaiminiResult, PanchangaInfo,
    PlanetPosition, ShadbalaEntry,
};

struct NakshatraMeta {
    deity: &'static str,
    gana: &'static str,
    nadi: &'static str,
    yoni: &'static str,
    archetype: &'static str,
    summary: &'static str,
    strength: &'static str,
    shadow: &'static str,
}

const NAKSHATRA_DATA: [NakshatraMeta; 27] = [
    NakshatraMeta { deity: "Ashwini Kumaras", gana: "Deva", nadi: "Adi (Vata)", yoni: "Horse", archetype: "The Swift Healer", summary: "Quick-thinking, pioneering, and naturally restorative; drawn to speed, novelty, and helping others recover.", strength: "Rapid initiative & healing instincts", shadow: "Impatience & rushing before finishing" },
    NakshatraMeta { deity: "Yama", gana: "Manushya", nadi: "Madhya (Pitta)", yoni: "Elephant", archetype: "The Bearer of Responsibility", summary: "Deeply creative, intense, and resilient; capable of carrying heavy responsibility and transforming restraint into art.", strength: "Steadfast willpower & creative depth", shadow: "Stubbornness & emotional extremes" },
    NakshatraMeta { deity: "Agni", gana: "Rakshasa", nadi: "Antya (Kapha)", yoni: "Sheep", archetype: "The Purifying Flame", summary: "Sharp, direct, and protective; cuts through illusion with honesty and brings disciplined focus to worthy goals.", strength: "Clarity, courage & protective loyalty", shadow: "Bluntness & quick temper" },
    NakshatraMeta { deity: "Brahma (Prajapati)", gana: "Manushya", nadi: "Antya (Kapha)", yoni: "Serpent", archetype: "The Magnet of Growth", summary: "Charming, artistic, and grounded; naturally attracts beauty, abundance, and fertile creative projects.", strength: "Aesthetic taste, warmth & resource building", shadow: "Possessiveness & indulgence" },
    NakshatraMeta { deity: "Soma (Chandra)", gana: "Deva", nadi: "Madhya (Pitta)", yoni: "Serpent", archetype: "The Curious Seeker", summary: "Restlessly inquisitive, gentle, and perceptive; continually searches for deeper knowledge, experience, and meaning.", strength: "Curiosity, gentleness & mental agility", shadow: "Restlessness & over-thinking choices" },
    NakshatraMeta { deity: "Rudra", gana: "Manushya", nadi: "Adi (Vata)", yoni: "Dog", archetype: "The Storm & Clarity", summary: "Intellectually fierce, empathetic, and transformative; grows strongest through emotional storms into crystal insight.", strength: "Research depth & emotional resilience", shadow: "Over-intensity & brooding" },
    NakshatraMeta { deity: "Aditi", gana: "Deva", nadi: "Adi (Vata)", yoni: "Cat", archetype: "The Return of Light", summary: "Optimistic, philosophical, and nurturing; bounces back from setbacks with grace, generosity, and renewed purpose.", strength: "Resilience, wisdom & nurturing spirit", shadow: "Over-idealism & scattered focus" },
    NakshatraMeta { deity: "Brihaspati", gana: "Deva", nadi: "Madhya (Pitta)", yoni: "Sheep", archetype: "The Nourisher", summary: "Dependable, dharmic, and deeply caring; thrives when mentoring, protecting family, and building lasting institutions.", strength: "Integrity, patience & quiet wisdom", shadow: "Over-caution & carrying others' burdens" },
    NakshatraMeta { deity: "Nagas (Sarpas)", gana: "Rakshasa", nadi: "Antya (Kapha)", yoni: "Cat", archetype: "The Deep Strategist", summary: "Psychologically penetrating, magnetic, and intensely observant; reads unspoken motives with uncanny accuracy.", strength: "Strategic insight & hypnotic focus", shadow: "Guardedness & suspicion" },
    NakshatraMeta { deity: "Pitris (Ancestors)", gana: "Rakshasa", nadi: "Antya (Kapha)", yoni: "Rat", archetype: "The Regal Steward", summary: "Dignified, proud, and lineage-conscious; naturally steps into leadership and honors tradition and self-respect.", strength: "Commanding presence & noble generosity", shadow: "Pride & sensitivity to disrespect" },
    NakshatraMeta { deity: "Bhaga", gana: "Manushya", nadi: "Madhya (Pitta)", yoni: "Rat", archetype: "The Joyful Creator", summary: "Warm, charismatic, and pleasure-loving; brings hospitality, romance, artistic flair, and social ease.", strength: "Charisma, warmth & creative joy", shadow: "Complacency & vanity" },
    NakshatraMeta { deity: "Aryaman", gana: "Manushya", nadi: "Adi (Vata)", yoni: "Cow", archetype: "The Noble Patron", summary: "Reliable, fair-minded, and service-oriented; blends ambition with loyalty to contracts, friendships, and community.", strength: "Dependability, fairness & leadership", shadow: "Over-controlling tendencies" },
    NakshatraMeta { deity: "Savitar", gana: "Deva", nadi: "Adi (Vata)", yoni: "Buffalo", archetype: "The Master Craftsperson", summary: "Dexterous, witty, and resourceful; excels with hands-on skill, precision, problem-solving, and practical artistry.", strength: "Skillful execution & sharp humor", shadow: "Perfectionism & nervous worry" },
    NakshatraMeta { deity: "Vishwakarma", gana: "Rakshasa", nadi: "Madhya (Pitta)", yoni: "Tiger", archetype: "The Radiant Architect", summary: "Eye for design, elegance, and structure; crafts memorable work and stands out through refined individuality.", strength: "Design brilliance & magnetic presence", shadow: "Self-criticism & image consciousness" },
    NakshatraMeta { deity: "Vayu", gana: "Deva", nadi: "Antya (Kapha)", yoni: "Buffalo", archetype: "The Independent Wind", summary: "Flexible, diplomatic, and freedom-loving; adapts smoothly across cultures and excels in trade, networking, and negotiation.", strength: "Diplomacy, adaptability & independence", shadow: "Indecision & restlessness" },
    NakshatraMeta { deity: "Indra-Agni", gana: "Rakshasa", nadi: "Antya (Kapha)", yoni: "Tiger", archetype: "The Determined Achiever", summary: "Goal-driven, focused, and persuasive; pursues long-term ambitions with fierce stamina and transformative drive.", strength: "Single-minded determination & leadership", shadow: "Envy or burnout from over-striving" },
    NakshatraMeta { deity: "Mitra", gana: "Deva", nadi: "Madhya (Pitta)", yoni: "Deer", archetype: "The Devoted Friend", summary: "Loyal, collaborative, and deeply perceptive; bridges worlds with devotion, organizational talent, and quiet strength.", strength: "Loyalty, teamwork & emotional depth", shadow: "Melancholy & self-sacrifice" },
    NakshatraMeta { deity: "Indra", gana: "Rakshasa", nadi: "Adi (Vata)", yoni: "Deer", archetype: "The Elder Protector", summary: "Authoritative, resourceful, and protective of the vulnerable; matures early into responsibility and strategic mastery.", strength: "Executive courage & protective instinct", shadow: "Control issues & isolation" },
    NakshatraMeta { deity: "Nirriti", gana: "Rakshasa", nadi: "Adi (Vata)", yoni: "Dog", archetype: "The Root Investigator", summary: "Fearlessly truth-seeking and philosophical; digs beneath surface appearances to uncover root causes and spiritual truth.", strength: "Fearless honesty & investigative depth", shadow: "Bluntness & sudden upheavals" },
    NakshatraMeta { deity: "Apas (Waters)", gana: "Manushya", nadi: "Madhya (Pitta)", yoni: "Monkey", archetype: "The Invincible Optimist", summary: "Inspiring, persuasive, and resilient; rallies others with conviction, warmth, and an unshakeable belief in victory.", strength: "Persuasion, optimism & poise", shadow: "Overconfidence & inflexibility" },
    NakshatraMeta { deity: "Vishwadevas", gana: "Manushya", nadi: "Antya (Kapha)", yoni: "Mongoose", archetype: "The Unstoppable Victor", summary: "Principled, patient, and universally respected; builds enduring achievements through steady ethics and quiet grit.", strength: "Endurance, ethics & lasting victory", shadow: "Detachment & perfectionism" },
    NakshatraMeta { deity: "Vishnu", gana: "Deva", nadi: "Antya (Kapha)", yoni: "Monkey", archetype: "The Attentive Listener", summary: "Observant, scholarly, and diplomatic; learns deeply by listening and connects people, ideas, and traditions.", strength: "Deep listening, learning & organization", shadow: "Oversensitivity to criticism" },
    NakshatraMeta { deity: "Ashta Vasus", gana: "Rakshasa", nadi: "Madhya (Pitta)", yoni: "Lion", archetype: "The Rhythmic Achiever", summary: "Ambitious, musical, and resourceful; aligns timing with effort to earn material prosperity and wide recognition.", strength: "Timing, versatility & wealth-building", shadow: "Guarded emotions & impatience" },
    NakshatraMeta { deity: "Varuna", gana: "Rakshasa", nadi: "Adi (Vata)", yoni: "Horse", archetype: "The Hundred Healers", summary: "Independent, visionary, and analytical; drawn to science, healing, systems thinking, and unconventional truths.", strength: "Original intellect & healing insight", shadow: "Aloofness & stubborn solitude" },
    NakshatraMeta { deity: "Aja Ekapada", gana: "Manushya", nadi: "Adi (Vata)", yoni: "Lion", archetype: "The Fiery Visionary", summary: "Idealistic, intense, and spiritually passionate; sees both the practical and mystical sides of life clearly.", strength: "Visionary passion & moral courage", shadow: "Cynicism or emotional volatility" },
    NakshatraMeta { deity: "Ahir Budhnya", gana: "Manushya", nadi: "Madhya (Pitta)", yoni: "Cow", archetype: "The Wise Depth", summary: "Calm, compassionate, and self-mastered; brings steady wisdom, generosity, and quiet spiritual gravitas.", strength: "Composure, empathy & deep wisdom", shadow: "Passivity & holding back feelings" },
    NakshatraMeta { deity: "Pushan", gana: "Deva", nadi: "Antya (Kapha)", yoni: "Elephant", archetype: "The Compassionate Guide", summary: "Gentle, imaginative, and protective of travelers and seekers; blends empathy with artistic and spiritual grace.", strength: "Compassion, imagination & hospitality", shadow: "Over-giving & porous boundaries" },
];

const LAGNA_PROFILES: [(&str, &str, &[&str]); 12] = [
    ("Bold Pioneer", "Direct, energetic, and self-reliant; prefers taking initiative and leading from the front.", &["Courageous & action-first", "Fast decision-maker", "Independent spirit"]),
    ("Steadfast Builder", "Grounded, patient, and value-driven; appreciates quality, stability, loyalty, and enduring results.", &["Calm persistence", "Practical financial sense", "Refined aesthetic taste"]),
    ("Curious Communicator", "Versatile, articulate, and intellectually lively; thrives on conversation, learning, and connecting ideas.", &["Quick wit & adaptability", "Strong verbal/written skill", "Multi-faceted interests"]),
    ("Intuitive Protector", "Nurturing, emotionally perceptive, and home-centered; leads with empathy, memory, and quiet tenacity.", &["Deep emotional intelligence", "Protective of loved ones", "Strong intuition"]),
    ("Radiant Leader", "Dignified, warm-hearted, and naturally commanding; brings generosity, creativity, and pride in excellence.", &["Natural authority", "Generous & loyal", "Creative self-expression"]),
    ("Discerning Analyst", "Observant, methodical, and service-minded; excels at refining details, systems, and practical solutions.", &["Sharp analytical eye", "Reliable & organized", "Helpful & grounded"]),
    ("Graceful Diplomat", "Balanced, socially refined, and partnership-oriented; seeks fairness, beauty, and harmonious collaboration.", &["Tact & fairness", "Strong interpersonal charm", "Aesthetic harmony"]),
    ("Intense Transformer", "Private, perceptive, and deeply resilient; possesses investigative depth and formidable inner willpower.", &["Fearless in crises", "Psychological depth", "Unshakeable loyalty"]),
    ("Philosophical Explorer", "Optimistic, candid, and meaning-driven; drawn to higher learning, travel, ethics, and big-picture vision.", &["Broad dharmic vision", "Honest & inspiring", "Lifelong learner"]),
    ("Disciplined Architect", "Ambitious, pragmatic, and patient; climbs steadily toward long-term mastery, status, and tangible legacy.", &["High discipline & grit", "Strategic patience", "Strong sense of duty"]),
    ("Original Humanitarian", "Independent, future-oriented, and principled; thinks outside convention to build systems that help many.", &["Unconventional intellect", "Community & systems thinker", "Calm objectivity"]),
    ("Compassionate Mystic", "Imaginative, empathetic, and spiritually attuned; blends gentle intuition with artistic and healing gifts.", &["Deep compassion", "Rich imagination", "Spiritual sensitivity"]),
];

const MOON_PROFILES: [&str; 12] = [
    "Emotionally quick, passionate, and candid; recovers rapidly from setbacks through decisive action.",
    "Emotionally steady, loyal, and comfort-seeking; flourishes in peaceful, secure, and aesthetically pleasing spaces.",
    "Mentally active, playful, and expressive; processes feelings through conversation, reading, and curiosity.",
    "Deeply sensitive, caring, and protective; Moon in own sign gives strong intuition and devotion to family.",
    "Warm, proud, and big-hearted; needs genuine appreciation and shines brightest when inspiring others.",
    "Thoughtful, modest, and practical; finds emotional peace through order, usefulness, and clear routines.",
    "Harmonious, courteous, and relationship-focused; thrives on partnership, fairness, and refined company.",
    "Emotionally profound, private, and transformative; feels everything deeply and holds remarkable inner grit.",
    "Upbeat, idealistic, and freedom-loving; lifts spirits through philosophy, humor, and expansive horizons.",
    "Composed, responsible, and self-reliant; expresses care through dependable action rather than drama.",
    "Detached, friendly, and progressive; values intellectual companionship and wide humanitarian ideals.",
    "Tender, poetic, and deeply empathetic; absorbs surrounding moods easily and recharges in quiet reflection.",
];

const PADA_FLAVOR: [(&str, &str); 4] = [
    ("Dharma", "adds pioneering spark, candor, and self-starting momentum."),
    ("Artha", "adds grounded practicality, patience, and material steadiness."),
    ("Kama", "adds curiosity, sociability, communication flair, and versatility."),
    ("Moksha", "adds emotional depth, intuition, empathy, and inner reflection."),
];

pub fn compute_character_profile(
    birth: &BirthData,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    panchanga: &PanchangaInfo,
    shadbala: &[ShadbalaEntry],
    jaimini: &JaiminiResult,
) -> CharacterProfile {
    let moon = &planets[1];
    let (l_arch, l_desc, l_traits) = LAGNA_PROFILES[lagna.rashi];
    let lagna_lord_idx = RASHI_LORD_IDX[lagna.rashi];
    let lagna_lord = &planets[lagna_lord_idx];
    let nak = &NAKSHATRA_DATA[moon.nakshatra];

    // 1. Element & Modality balance across Lagna + 9 planets (10 points = exact 10% each, sums to 100%)
    let mut elem_cnt = [0u8; 4]; // Fire, Earth, Air, Water
    let mut mod_cnt = [0u8; 3]; // Movable, Fixed, Dual
    let all_rashis: Vec<usize> = std::iter::once(lagna.rashi)
        .chain(planets.iter().map(|p| p.rashi))
        .collect();
    for &r in &all_rashis {
        elem_cnt[r % 4] += 1;
        mod_cnt[r % 3] += 1;
    }

    let elements = vec![
        BalanceItem { label: "Fire (Agni)".into(), percent: elem_cnt[0] * 10, count: elem_cnt[0] },
        BalanceItem { label: "Earth (Prithvi)".into(), percent: elem_cnt[1] * 10, count: elem_cnt[1] },
        BalanceItem { label: "Air (Vayu)".into(), percent: elem_cnt[2] * 10, count: elem_cnt[2] },
        BalanceItem { label: "Water (Jala)".into(), percent: elem_cnt[3] * 10, count: elem_cnt[3] },
    ];

    // Modality percentages summing cleanly to 100%
    let m0 = mod_cnt[0] * 10;
    let m1 = mod_cnt[1] * 10;
    let m2 = 100u8.saturating_sub(m0 + m1);
    let modalities = vec![
        BalanceItem { label: "Movable (Chara)".into(), percent: m0, count: mod_cnt[0] },
        BalanceItem { label: "Fixed (Sthira)".into(), percent: m1, count: mod_cnt[1] },
        BalanceItem { label: "Dual (Dwiswabhava)".into(), percent: m2, count: mod_cnt[2] },
    ];

    // 2. Dominant planet by Shadbala ratio
    let dom = shadbala
        .iter()
        .max_by(|a, b| a.ratio.partial_cmp(&b.ratio).unwrap_or(std::cmp::Ordering::Equal))
        .map(|s| format!("{} ({:.2}x Shadbala)", s.planet, s.ratio))
        .unwrap_or_else(|| lagna_lord.name.clone());

    // 3. Paksha & Tithi Group psychology
    let is_shukla = panchanga.paksha.starts_with("Shukla");
    let tithi_in_paksha = ((panchanga.tithi_number.saturating_sub(1)) % 15) + 1;
    let (tithi_grp, tithi_desc) = match tithi_in_paksha {
        1 | 6 | 11 => ("Nanda (Joyful)", "brings natural optimism, creative zest, and ability to uplift others"),
        2 | 7 | 12 => ("Bhadra (Auspicious)", "gives composure, reliability, fairness, and constructive habits"),
        3 | 8 | 13 => ("Jaya (Victorious)", "adds competitive drive, courage, and triumph over obstacles"),
        4 | 9 | 14 => ("Rikta (Detached/Sharp)", "grants sharp discernment, unconventional thinking, and resilience through challenge"),
        _ => ("Purna (Complete)", "bestows wholeness, generosity, emotional fullness, and strong culmination of efforts"),
    };
    let paksha_summary = if is_shukla {
        format!(
            "Born in Shukla Paksha (waxing Moon — {} {}), imparting an outward-growing, expressive, and socially vibrant temperament. {} Tithi {tithi_desc}.",
            panchanga.tithi_name,
            if tithi_in_paksha >= 10 { "bright phase" } else { "rising phase" },
            tithi_grp
        )
    } else {
        format!(
            "Born in Krishna Paksha (waning Moon — {}), imparting a reflective, self-reliant, analytical, and quietly mature disposition. {} Tithi {tithi_desc}.",
            panchanga.tithi_name, tithi_grp
        )
    };

    // 4. Vara (Birth Weekday) imprint
    let vara_trait = match panchanga.vara_lord.as_str() {
        "Sun" => "Radiant self-respect, leadership instinct, and desire to make a visible mark.",
        "Moon" => "Receptive, caring, adaptable nature with strong emotional memory and public appeal.",
        "Mars" => "Energetic, courageous, direct temperament that thrives on challenge and action.",
        "Mercury" => "Witty, curious, communicative mind with aptitude for commerce, tech, and learning.",
        "Jupiter" => "Philosophical, generous, ethical outlook drawn to wisdom, teaching, and expansion.",
        "Venus" => "Gracious, artistic, relationship-minded nature drawn to beauty, comfort, and harmony.",
        _ => "Disciplined, patient, realistic temperament built for endurance and long-term mastery.",
    };

    // 5. Lagna occupants modifier
    let in_lagna: Vec<String> = planets
        .iter()
        .filter(|p| p.house == 1)
        .map(|p| p.name.clone())
        .collect();
    let lagna_occ_note = if in_lagna.is_empty() {
        format!(
            "Lagna Lord {} is placed in House {} ({} — {}), coloring your primary life focus.",
            lagna_lord.name, lagna_lord.house, lagna_lord.rashi_name, lagna_lord.dignity
        )
    } else {
        format!(
            "{} occupy the 1st House directly, amplifying your personal magnetism; Lagna Lord {} sits in House {} ({}).",
            in_lagna.join(" & "),
            lagna_lord.name,
            lagna_lord.house,
            lagna_lord.dignity
        )
    };

    // 6. Sections
    let sections = vec![
        CharacterSection {
            title: "Lagna & Outer Personality".into(),
            basis: format!("{} Lagna · Lord {} in H{}", lagna.rashi_name, lagna_lord.name, lagna_lord.house),
            summary: format!("{l_desc} {lagna_occ_note}"),
            traits: l_traits.iter().map(|s| s.to_string()).collect(),
        },
        CharacterSection {
            title: "Chandra Rashi (Mind & Emotions)".into(),
            basis: format!("Moon in {} · House {}", moon.rashi_name, moon.house),
            summary: MOON_PROFILES[moon.rashi].to_string(),
            traits: vec![
                format!("Emotional base: {}", RASHI_SHORT[moon.rashi]),
                format!("Moon dignity: {}", moon.dignity),
                format!("House {} emotional focus", moon.house),
            ],
        },
        CharacterSection {
            title: "Janma Nakshatra & Pada".into(),
            basis: format!("{} Pada {} · Deity: {}", moon.nakshatra_name, moon.pada, nak.deity),
            summary: {
                let (purushartha, desc) = PADA_FLAVOR[(moon.pada.saturating_sub(1) as usize).min(3)];
                let nav_r = crate::vargas::navamsha_rashi(moon.longitude);
                let nav_sign = RASHI_NAMES[nav_r].split(' ').next().unwrap_or("");
                format!(
                    "{} Pada {} ({nav_sign}/{purushartha} Navamsha): {desc}",
                    nak.summary, moon.pada
                )
            },
            traits: vec![
                format!("Archetype: {}", nak.archetype),
                format!("Gana: {} · Nadi: {}", nak.gana, nak.nadi),
                format!("Yoni: {}", nak.yoni),
            ],
        },
        CharacterSection {
            title: "Paksha & Tithi Psychology".into(),
            basis: format!("{} · {} ({})", panchanga.paksha, panchanga.tithi_name, tithi_grp),
            summary: paksha_summary,
            traits: vec![
                if is_shukla { "Outward-growing vitality".into() } else { "Reflective self-reliance".into() },
                format!("{tithi_grp} Tithi group"),
            ],
        },
        CharacterSection {
            title: "Birth Vara & Dominant Planet".into(),
            basis: format!("{} · Strongest: {}", panchanga.vara, dom),
            summary: format!("{vara_trait} Your strongest natal planet by Shadbala is {dom}, which visibly anchors your decisions and reputation."),
            traits: vec![
                format!("Vara Lord: {}", panchanga.vara_lord),
                format!("Dominant Graha: {dom}"),
            ],
        },
        CharacterSection {
            title: "Soul Path (Atmakaraka & Karakamsa)".into(),
            basis: format!("AK: {} · Karakamsa: {}", jaimini.atmakaraka, jaimini.karakamsa_rashi_name),
            summary: format!(
                "With {} as your Jaimini Atmakaraka and Karakamsa in {}, your deepest inner fulfillment comes from mastering {} qualities with integrity and self-awareness.",
                jaimini.atmakaraka,
                jaimini.karakamsa_rashi_name,
                jaimini.atmakaraka
            ),
            traits: vec![
                format!("Soul Significator: {}", jaimini.atmakaraka),
                format!("Karakamsa: {}", jaimini.karakamsa_rashi_name),
            ],
        },
    ];

    // 7. Career Inclinations (based on 10th lord + Lagna + dominant planet)
    let lord10_idx = RASHI_LORD_IDX[(lagna.rashi + 9) % 12];
    let lord10 = &planets[lord10_idx];
    let career_by_planet = |name: &str| match name {
        "Sun" => "Leadership, administration, executive roles, government or independent entrepreneurship",
        "Moon" => "Hospitality, counseling, healthcare, public relations, travel or creative media",
        "Mars" => "Engineering, operations, defense, sports, real estate or high-energy technical leadership",
        "Mercury" => "Software/technology, finance, writing, teaching, analytics, trade or consulting",
        "Jupiter" => "Advisory, law, education, finance, publishing, mentoring or spiritual/ethical leadership",
        "Venus" => "Design, arts, luxury/brand building, architecture, diplomacy or entertainment",
        _ => "Systems architecture, manufacturing, law, long-term infrastructure, research or operations",
    };

    let career_inclinations = vec![
        format!("10th Lord ({} in H{}): {}", lord10.name, lord10.house, career_by_planet(&lord10.name)),
        format!("Lagna Strength ({}): {}", lagna.rashi_name.split(' ').next().unwrap_or(""), l_arch),
        format!("Nakshatra Gift ({}): {}", moon.nakshatra_name, nak.strength),
    ];

    // 8. Relationship Style (7th lord + Venus + Moon)
    let lord7 = &planets[RASHI_LORD_IDX[(lagna.rashi + 6) % 12]];
    let venus = &planets[5];
    let relationship_style = format!(
        "With 7th Lord {} in House {} ({}) and Venus in {} (House {}), you value {} in close bonds. Moon in {} seeks emotional {} and genuine loyalty.",
        lord7.name,
        lord7.house,
        lord7.dignity,
        venus.rashi_name.split(' ').next().unwrap_or(""),
        venus.house,
        if matches!(venus.rashi % 4, 1 | 3) { "depth, stability, and heartfelt devotion" } else { "intellectual rapport, warmth, and shared growth" },
        moon.rashi_name.split(' ').next().unwrap_or(""),
        if is_shukla { "openness" } else { "trust and depth" }
    );

    let strengths = vec![
        nak.strength.to_string(),
        l_traits[0].to_string(),
        l_traits[1].to_string(),
        format!("Strong {} influence ({})", panchanga.vara_lord, panchanga.paksha),
    ];

    let growth_advice = vec![
        format!("Watch for {}: balance it with conscious pacing.", nak.shadow),
        format!(
            "Channel your {} dominance constructively while nurturing underrepresented elements.",
            elements
                .iter()
                .max_by_key(|e| e.count)
                .map(|e| e.label.as_str())
                .unwrap_or("elemental")
        ),
        format!("Honor your {} Atmakaraka lesson through consistent ethics and self-reflection.", jaimini.atmakaraka),
    ];

    let l_arch_lower = l_arch.to_lowercase();
    let article = if l_arch_lower.starts_with(['a', 'e', 'i', 'o', 'u']) {
        "an"
    } else {
        "a"
    };
    let headline_archetype = format!("{l_arch} · {}", nak.archetype);
    let core_essence = format!(
        "{} blends {} Lagna with {} Moon ({} Pada {}) in {}, creating {article} {l_arch_lower} personality anchored by {}.",
        birth.name,
        lagna.rashi_name.split(' ').next().unwrap_or(""),
        moon.rashi_name.split(' ').next().unwrap_or(""),
        moon.nakshatra_name,
        moon.pada,
        panchanga.paksha,
        dom
    );

    CharacterProfile {
        person_name: birth.name.clone(),
        headline_archetype,
        core_essence,
        gana: nak.gana.to_string(),
        nadi: nak.nadi.to_string(),
        yoni: nak.yoni.to_string(),
        nakshatra_deity: nak.deity.to_string(),
        dominant_planet: dom,
        elements,
        modalities,
        sections,
        strengths,
        career_inclinations,
        relationship_style,
        growth_advice,
    }
}
