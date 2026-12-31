import type { Journey } from "../models.js";

const MARKET_HUB_ALIASES: Record<string, string[]> = {
  koyambedu: ["chennai koyambedu", "koyambedu", "chennai"],
  "chennai koyambedu": ["chennai koyambedu", "koyambedu", "chennai"],
  "gandhi market": ["tiruchirappalli", "trichy", "gandhi market"],
  tiruchirappalli: ["tiruchirappalli", "thiruchirappalli", "trichy"],
  trichy: ["tiruchirappalli", "thiruchirappalli", "trichy"],
  mattuthavani: ["madurai", "mattuthavani"],
  udhagamandalam: ["ooty", "udhagamandalam", "nilgiris", "the nilgiris"],
  ooty: ["ooty", "udhagamandalam", "nilgiris", "the nilgiris"],
  nagercoil: ["nagercoil", "kanniyakumari", "kannyiakumari", "kanyakumari"],
  viluppuram: ["viluppuram", "villupuram"],
  villupuram: ["viluppuram", "villupuram"],
  tiruppur: ["tiruppur", "thiruppur"],
  thiruppur: ["tiruppur", "thiruppur"],
  chengalpattu: ["chengalpattu", "chengalpet"],
  chengalpet: ["chengalpattu", "chengalpet"],
  tenkasi: ["tenkasi", "thenkasi"],
  thenkasi: ["tenkasi", "thenkasi"],
  sivaganga: ["sivaganga", "sivagangai"],
  sivagangai: ["sivaganga", "sivagangai"],
  tiruvallur: ["tiruvallur", "thiruvallur"],
  thiruvallur: ["tiruvallur", "thiruvallur"],
  tiruvannamalai: ["tiruvannamalai", "thiruvannamalai"],
  thiruvannamalai: ["tiruvannamalai", "thiruvannamalai"],
  tirupathur: ["tirupathur", "thirupathur"],
  thirupathur: ["tirupathur", "thirupathur"],
  tiruvarur: ["tiruvarur", "thiruvarur"],
  thiruvarur: ["tiruvarur", "thiruvarur"],
};

function cleanToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(uzhavar\s*sandhai|regulated\s*market|market|mandi|rm)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function extractMarketCoreName(marketName: string): string {
  return cleanToken(marketName);
}

/**
 * Matches a mandi market + district against a journey's destination stops.
 * Does NOT assume all vehicles travelling to a district serve every sub-market in that district.
 */
export function matchMarketToJourneyDestination(
  marketName: string,
  district: string,
  journey: Pick<Journey, "route">,
  pickupLocation?: string,
): boolean {
  const rawMarket = marketName.trim().toLowerCase();
  const coreMarket = extractMarketCoreName(marketName);
  if (!coreMarket && !rawMarket) return false;

  const route = journey.route;
  if (!Array.isArray(route) || route.length < 2) return false;

  const pickupNorm = pickupLocation ? cleanToken(pickupLocation) : "";
  let startIndex = 1;
  if (pickupNorm) {
    const pickupIdx = route.findIndex((stop) => cleanToken(stop).includes(pickupNorm));
    if (pickupIdx < 0) {
      return false;
    }
    startIndex = Math.max(1, pickupIdx + 1);
  }

  const candidateTerms = new Set<string>();
  if (coreMarket) candidateTerms.add(coreMarket);
  const fullClean = marketName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (fullClean) candidateTerms.add(fullClean);

  const hubAliases = MARKET_HUB_ALIASES[coreMarket];
  if (hubAliases) {
    for (const alias of hubAliases) candidateTerms.add(alias);
  }

  const districtClean = cleanToken(district);
  // Only match district aliases when the market itself is the district headquarters
  if (districtClean && coreMarket === districtClean) {
    const distAliases = MARKET_HUB_ALIASES[districtClean];
    if (distAliases) {
      for (const alias of distAliases) candidateTerms.add(alias);
    }
  }

  const destinationStops = route.slice(startIndex);
  return destinationStops.some((stop) => {
    const stopClean = cleanToken(stop);
    const stopFull = stop.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    for (const term of candidateTerms) {
      if (!term) continue;
      if (stopClean === term || stopFull === term) return true;
      // Allow multi-word market names to match stop substrings safely (min 4 chars)
      if (term.length >= 4 && (stopClean.includes(term) || term.includes(stopClean))) {
        if (stopClean.length >= 4) return true;
      }
    }
    return false;
  });
}
