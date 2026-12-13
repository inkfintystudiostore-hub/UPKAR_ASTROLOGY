import React from "react";

const GLOSSARY: Record<string, string> = {
  "Sade Sati": "7.5-year Saturn transit across the 12th, 1st, and 2nd signs from your Moon — a chapter of discipline, restructuring, and karmic maturity.",
  "Dhaiya": "2.5-year Saturn transit in the 4th (Kantaka) or 8th (Ashtama) sign from your Moon — asks for patience, health care, and steady effort.",
  "Mahadasha": "Your major planetary life chapter (6 to 20 years) in the 120-year Vimshottari cycle, setting the overarching theme of that era.",
  "Antardasha": "Sub-period inside your Mahadasha (a few months to ~3 years) that triggers specific events and shifts.",
  "Lagna": "Your Rising Sign (Ascendant) at the exact minute of birth — defines your 12 life houses, personality, and physical vitality.",
  "Navamsha": "The D-9 divisional chart — reveals marriage harmony, inner strength of planets, and how destiny matures in the second half of life.",
  "Ashtakavarga": "8-fold point system (Bindus) measuring how strongly each zodiac sign supports your planets during transits (30+ SAV is strong).",
  "Yogakaraka": "The single most auspicious planet for your Rising Sign because it owns both a Kendra (action) and a Trikona (fortune) house.",
  "Muntha": "Your progressed annual sign in Varshaphala (Solar Return), moving one sign per year to spotlight that birthday year's core focus.",
  "Vedha": "Classical transit obstruction where another planet blocks a favorable Jupiter or Saturn transit from delivering full results.",
  "Nadi Parihara": "Classical exception that cancels Nadi Dosha in matchmaking (such as same Moon sign with different Nakshatra, or different Padas).",
  "Rahu Kaal": "A ~90-minute daily window traditionally avoided for starting new ventures, signings, or auspicious launches.",
  "Abhijit Muhurta": "The auspicious ~48-minute midday window around solar noon — ideal for important starts and decisions.",
};

interface Props {
  term: keyof typeof GLOSSARY | string;
  children?: React.ReactNode;
}

export const GlossaryTerm: React.FC<Props> = ({ term, children }) => {
  const tip = GLOSSARY[term];
  if (!tip) return <>{children ?? term}</>;
  return (
    <span
      title={tip}
      style={{
        borderBottom: "1px dotted var(--accent)",
        cursor: "help",
      }}
    >
      {children ?? term}
    </span>
  );
};
