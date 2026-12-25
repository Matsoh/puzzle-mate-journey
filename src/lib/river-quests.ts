import type { AdventureState, StationDef, BossDef } from "./adventure";
import { BANKS, GUARDS, freed } from "./river-path";
import type { MonsterName } from "./monsters";

export const VARGOTH = "w2:boss";
export const VARGOTH_ELO = 1640;
export const VARGOTH_XP = 200;
export const DRAGON_LINE = "Du beseiret meg ikke, Tobias. Du befridde meg.";
export const dragon: BossDef = {
  id: VARGOTH,
  name: "Vargoth",
  title: "Elvens vokter",
  kind: "boss",
  figure: "ghost",
  elo: VARGOTH_ELO,
  coins: 500,
  tc: "15+10",
  style: "Borgens siste lenke",
  line: "En del av meg håper du vinner. Den andre delen kommer til å kjempe til siste bonde.",
  winLine: DRAGON_LINE,
  mike: "Before every move, find his strongest reply. A pinned defender may not be defending at all.",
};

function match(
  id: string,
  figure: MonsterName,
  name: string,
  elo: number,
  coins: number,
  style: string,
  line: string,
  mike: string,
): StationDef {
  return {
    id: "w2:" + id,
    kind: "monster",
    name,
    figure,
    title: "Elvespiller",
    elo,
    coins,
    tc: "10+5",
    style,
    line,
    mike,
    winLine:
      id === "knight"
        ? "Jeg husker eden min nå. Jeg skal vokte deg, ikke borgen."
        : "Mitt lys brenner for deg i borgen.",
  };
}
function puzzle(id: string, name: string, elo: number, style: string, mike: string): StationDef {
  return {
    id: "w2:" + id,
    kind: "puzzle",
    name,
    figure: "wizard",
    title: "Elvegåte",
    elo,
    coins: 120,
    tc: "none",
    style,
    line: "Finn hele varianten før du rører den første brikken.",
    winLine: "Enda en rune lyser!",
    mike,
  };
}

// Keep the banks in map order. One seal per bank. The knight's oath specifically needs a real win.
export const COUNCILS = [
  [
    match(
      "ferry",
      "frog",
      "Ferjemannen",
      1580,
      130,
      "Sikter langs åpne linjer",
      "Det koster ett parti å komme over. Vinner du, ror jeg begge veier.",
      "Keep your rooks connected. Look across the entire rank.",
    ),
    puzzle(
      "mist",
      "Lys i tåka",
      1595,
      "Finn tvingende trekk",
      "Calculate checks and captures first.",
    ),
  ],
  [
    match(
      "bell",
      "ghost",
      "Klokkeren",
      1585,
      135,
      "Leter etter mellomtrekk",
      "Det er én klokke igjen under vann. Få den til å ringe.",
      "Before recapturing, look for a stronger move.",
    ),
    match(
      "inn",
      "orc",
      "Verten i dypet",
      1590,
      140,
      "Lokker med brikkeoffer",
      "Ikke alt som ligger på bordet er gratis.",
      "When he offers a piece, check your king first.",
    ),
    puzzle(
      "windows",
      "De fem vinduene",
      1615,
      "Finn forsvaret",
      "Check which pieces have only one defender.",
    ),
  ],
  [
    match(
      "web",
      "ninja",
      "Silkefot",
      1595,
      145,
      "Binder forsvarerne",
      "Trådene mine går helt til kongen din.",
      "Break the pin before it hurts.",
    ),
    match(
      "owl",
      "birb",
      "Nattugla",
      1600,
      150,
      "Jakter i mørke felt",
      "Du ser én trussel. Ser du den andre?",
      "Look for dark-square weaknesses.",
    ),
    puzzle(
      "roots",
      "Under røttene",
      1635,
      "Dobbeltangrep og avdekkere",
      "Try moving a piece that stands in front of another.",
    ),
  ],
  [
    match(
      "foam",
      "blob",
      "Fosseskum",
      1605,
      155,
      "Bytter seg til sluttspill",
      "Hver bonde kan bli en dronning.",
      "Calculate the pawn race before trading.",
    ),
    match(
      "deep",
      "yeti",
      "Dypvokteren",
      1610,
      160,
      "Presser med tårn",
      "Hører du fossen? Den brøler høyest på sjuenderaden.",
      "Use active rooks, even when defending.",
    ),
    puzzle("falls", "Motstrøm", 1650, "Stans fribonden", "Count tempi in the race to promote."),
    puzzle(
      "moon",
      "Månegrottas ekko",
      1660,
      "Angrip kongen",
      "Look for a way to open a file towards his king.",
    ),
  ],
  [
    match(
      "peat",
      "orc",
      "Myrkjempen",
      1615,
      165,
      "Kjemper om sentrum",
      "Står du stille, synker du.",
      "Attack the base of the pawn chain.",
    ),
    match(
      "witch",
      "wizard",
      "Sumpheksa",
      1620,
      170,
      "Skjuler trusler",
      "Et stille trekk kan være det farligste.",
      "If the move seems quiet, ask what changed.",
    ),
    puzzle(
      "venom",
      "Motgiften",
      1680,
      "Forsvar og motspill",
      "Find the threat, then look for a counter-threat.",
    ),
  ],
  [
    match(
      "knight",
      "ninja",
      "Den falne ridderen",
      1625,
      175,
      "Vinn partiet og få en alliert",
      "Du brøt stålet. Bare en seier ved brettet kan bryte eden.",
      "When a knight is pinned, attack it again with a pawn.",
    ),
    match(
      "ash",
      "ghost",
      "Askefyrsten",
      1630,
      180,
      "Presser svake bønder",
      "Selv steiner kan flyttes.",
      "Place your king where it can reach both wings.",
    ),
    puzzle("stone", "Steinens minne", 1710, "Bindinger og spyd", "Find two targets on one line."),
  ],
  [
    match(
      "crown",
      "yeti",
      "Den svarte kronen",
      1635,
      185,
      "Vargoths livvakt",
      "Jeg vokter den siste lenken.",
      "Keep enough time for the endgame.",
    ),
    puzzle(
      "seal",
      "Det siste seglet",
      1740,
      "Borgens vanskeligste kombinasjoner",
      "Calculate until there are no forcing moves left.",
    ),
  ],
];
export const councilBank = (id: string) =>
  COUNCILS.findIndex((row) => row.some((s) => s.id === id));
export const hasSeal = (a: AdventureState, i: number) =>
  i === 5 ? !!a.cleared["w2:knight"] : !!COUNCILS[i]?.some((s) => a.cleared[s.id]);
export const seals = (a: AdventureState) => BANKS.filter((_, i) => hasSeal(a, i)).length;
export const liberated = (a: AdventureState) => a.world > 2 && !!a.cleared[VARGOTH];

// Fixed CC0 Lichess lines. Separate the three chains from ordinary stations.
export const riverSets: Record<string, string[]> = {
  "w2:mist": ["1Ecun", "02DwR", "0UlF5", "0017R", "0xrAo"],
  "w2:windows": ["15agt", "02GU0", "00ieR", "002Uy", "0Lc8R"],
  "w2:roots": ["1Jy67", "0qC49", "13PyB", "00Kia", "04XGp"],
  "w2:falls": ["00X2j", "00CMj", "021wj", "00axT", "00yzd"],
  "w2:moon": ["1Fze1", "00IUW", "1amQa", "0qeMn", "0rTc3"],
  "w2:venom": ["00gyK", "00xHQ", "00hA5", "00qb9", "00HqY"],
  "w2:stone": ["0OTfC", "0XP2X", "0v92j", "00Se9", "1QPyp"],
  "w2:seal": ["1Y2jY", "0cbN7", "00Nay", "14Jg1", "003wQ"],
};
export const RUNES = [
  {
    bank: 0,
    d: 6,
    title: "Elveåndens varsel",
    line: 9,
    clue: "Jeg er bak deg. Se etter brikken som ikke lenger kan slå.",
  },
  {
    bank: 2,
    d: 48,
    title: "Redd Lillekongen",
    line: 0,
    clue: "Den siste tråden holder vennen din fast. Bryt bindingen!",
  },
  {
    bank: 3,
    d: 66,
    title: "Første brospenn",
    line: 10,
    clue: "Finn bindingen og reis den første delen av broen.",
  },
  {
    bank: 3,
    d: 69,
    title: "Andre brospenn",
    line: 5,
    clue: "Lok forsvareren bort. La det andre spennet falle på plass.",
  },
  { bank: 3, d: 72, title: "Siste brospenn", line: 8, clue: "Se hvor fribonden kan lokke tårnet." },
  { bank: 4, d: 123, title: "Sumpens gift", line: 6, clue: "Bryt giften med et tvingende angrep." },
  {
    bank: 5,
    d: 138,
    title: "Den bundne ridderen",
    line: 11,
    clue: "Springeren står mellom løperen og kongen. Finn trekket som utnytter en binding.",
  },
  ...[7, 1, 4].map((line, i) => ({
    bank: 6,
    d: 156,
    title: "Vargoths lenke " + (i + 1) + " av 3",
    line,
    clue: "Finn trekket som utnytter bindingen.",
  })),
];
export const hasRune = (a: AdventureState, index: number) => !!((a.riverRunes ?? 0) & (1 << index));
export const readyBank = (a: AdventureState, i: number) =>
  !!a.riverDock &&
  (a.riverBank ?? 0) >= i &&
  (!GUARDS[i - 1] || freed(a.riverAllies ?? 0, i - 1)) &&
  RUNES.every((r, n) => r.bank !== i || n >= 7 || hasRune(a, n));
export const bankDone = (a: AdventureState, i: number) => readyBank(a, i) && hasSeal(a, i);
export const firstMissing = (a: AdventureState) => BANKS.findIndex((_, i) => !bankDone(a, i));
export const canFaceDragon = (a: AdventureState, elo: number) =>
  a.world === 2 && elo >= VARGOTH_ELO && firstMissing(a) < 0;
export const chainsOff = (a: AdventureState) =>
  a.vargothPhase === 4 && RUNES.every((_, i) => hasRune(a, i));
