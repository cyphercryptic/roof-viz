import type { SidingProfile } from '@/types';

/**
 * Siding master catalog: real, currently sold colors verified on manufacturer sites
 * (researched 2026-12-07). Hex values are display approximations only; the image
 * model is driven by the plain-language color description. Only profile/color
 * combinations the manufacturer offers in every listed color are included
 * (e.g. Mastic Dutch lap and Monogram 5" clapboard are partial, so they are left out).
 *
 * Sources:
 *   James Hardie Statement Collection (ColorPlus Technology): https://www.jameshardie.com/statement-collection-colors (official RGB values)
 *   LP Building Solutions LP SmartSide ExpertFinish: https://lpcorp.com/products/siding-trim/colors-inspiration/expertfinish-colors (hex sampled from swatch photos)
 *   LP Building Solutions LP SmartSide ExpertFinish Naturals Collection: https://lpcorp.com/products/siding-trim/colors-inspiration/expertfinish-colors (hex sampled from swatch photos)
 *   CertainTeed Monogram: https://www.certainteed.com/products/siding-products/monogram + Jan 2026 spec sheet (hex sampled from swatches)
 *   Mastic by Ply Gem Carvedwood 44: https://www.plygem.com/mastic/siding/carvedwood-44 (hex from Ply Gem web swatches; White estimated)
 */

export interface SidingMasterProduct {
  brand: string;
  line: string;
  material: string;
  profile: SidingProfile;
  color: string;
  hex: string;
  colorDescription: string;
  description: string;
}

type ColorRow = readonly [color: string, hex: string, colorDescription: string];

const HARDIE_COLORPLUS: readonly ColorRow[] = [
  ["Arctic White", "#E0E0D8", "clean bright white with a faint warm cast"],
  ["Cobble Stone", "#C6BEB0", "light warm greige, pale stone beige"],
  ["Navajo Beige", "#D5C9B2", "light sandy beige"],
  ["Khaki Brown", "#A28F7D", "medium warm khaki tan-brown"],
  ["Monterey Taupe", "#A19A8B", "medium greige taupe with a slight olive undertone"],
  ["Timber Bark", "#7B7064", "medium-dark warm brown-gray, like tree bark"],
  ["Rich Espresso", "#5F5A55", "dark brown-charcoal"],
  ["Mountain Sage", "#706F5E", "muted dark olive sage green-gray"],
  ["Light Mist", "#B6BAB5", "pale cool gray with a hint of green"],
  ["Pearl Gray", "#B2AEA9", "light warm gray"],
  ["Gray Slate", "#898A87", "medium neutral gray"],
  ["Boothbay Blue", "#778184", "muted medium gray-blue"],
  ["Evening Blue", "#5F696D", "dark muted slate blue-gray"],
  ["Deep Ocean", "#49545C", "deep navy-slate blue"],
  ["Aged Pewter", "#7D7974", "medium warm pewter gray"],
  ["Night Gray", "#6A6D6F", "dark cool gray"],
  ["Iron Gray", "#575B59", "deep charcoal gray"],
  ["Countrylane Red", "#714D47", "muted barn red, brick red-brown"],
  ["Midnight Black", "#3D3E3E", "soft black, near-black charcoal"],
];

const LP_EXPERTFINISH: readonly ColorRow[] = [
  ["Sand Dunes", "#C4BBAA", "light warm sandy beige-greige"],
  ["Snowscape White", "#D2CFCA", "soft warm off-white (real board reads brighter than this sample)"],
  ["Desert Stone", "#C1BAAE", "light greige stone"],
  ["Quarry Gray", "#9D9D91", "medium gray with a slight green-khaki undertone"],
  ["Prairie Clay", "#9F9782", "medium khaki taupe"],
  ["Terra Brown", "#9A8872", "medium warm tan-brown"],
  ["Harvest Honey", "#AA8861", "golden honey tan, wheat"],
  ["Timberland Suede", "#796C59", "medium-dark olive-brown suede"],
  ["Garden Sage", "#59614C", "deep olive sage green"],
  ["Redwood Red", "#6E3835", "deep barn red, oxblood"],
  ["Tundra Gray", "#766C65", "warm medium taupe gray-brown"],
  ["Summit Blue", "#697778", "muted gray-teal blue"],
  ["Rapids Blue", "#1F4F63", "deep saturated teal-navy blue"],
  ["Cavern Steel", "#565858", "dark steel charcoal gray"],
  ["Midnight Shadow", "#3C4442", "very dark green-black charcoal"],
  ["Abyss Black", "#1A2322", "near-black"],
];

const LP_NATURALS: readonly ColorRow[] = [
  ["Washed White", "#AEA69C", "whitewashed wood, pale gray-beige stain with visible grain"],
  ["Smoky Slate", "#85827E", "gray weathered-wood stain with visible grain"],
  ["Saffron Cedar", "#7B5433", "warm golden-orange cedar wood stain"],
  ["Weathered Walnut", "#584535", "medium-dark walnut brown wood stain"],
  ["Aged Amber", "#6A442B", "rich reddish amber-brown wood stain"],
  ["Bonsai Black", "#312C26", "dark brown-black wood stain with subtle grain"],
];

const MONOGRAM: readonly ColorRow[] = [
  ["Colonial White", "#EEEAE7", "bright clean white"],
  ["Herringbone", "#E0DACE", "off-white, pale warm gray"],
  ["Sandstone Beige", "#ECE9DE", "very pale cream-beige"],
  ["Heritage Cream", "#F3E8CA", "pale buttery cream"],
  ["Desert Tan", "#DDD0B4", "light tan"],
  ["Savannah Wicker", "#CBBB9C", "light wicker tan-beige"],
  ["Natural Clay", "#B3A797", "light-medium clay taupe"],
  ["Graystone", "#B6B3AD", "light warm gray"],
  ["Sterling Gray", "#C4C4BB", "light silver gray"],
  ["Seagrass", "#A3A395", "pale gray-green"],
  ["Oxford Blue", "#A9B3B7", "pale gray-blue"],
  ["Cypress", "#A3A181", "light olive-sage khaki green"],
  ["Granite Gray", "#9A9288", "medium warm gray"],
  ["Castle Stone", "#928C82", "medium gray-taupe"],
  ["Sparrow", "#847E72", "medium brown-gray"],
  ["Weathered Wood", "#897871", "medium mauve-taupe gray-brown"],
  ["Charcoal Gray", "#7B7C77", "medium-dark neutral gray (lighter than the name suggests)"],
  ["Flagstone", "#7A8388", "medium blue-gray"],
  ["Wedgewood Blue", "#71858D", "medium dusty blue-gray"],
  ["Pacific Blue", "#5C676B", "dark muted slate blue"],
  ["Deep Mineral", "#51575E", "deep blue-charcoal"],
  ["Midnight Blue", "#4F5869", "deep navy blue"],
  ["Slate", "#504F4D", "dark charcoal"],
  ["Tuxedo", "#2E2B2A", "near-black with a warm cast"],
  ["Smoky Gray", "#625E56", "dark warm gray"],
  ["Espresso", "#60534A", "dark coffee brown"],
  ["Sable Brown", "#6C5B4B", "medium-dark brown"],
  ["Brownstone", "#643E31", "deep reddish brown"],
  ["Melrose", "#79382F", "deep brick red"],
  ["Autumn Red", "#924F44", "muted rust red"],
  ["Forest", "#545E50", "deep forest green"],
  ["Olive Grove", "#687652", "medium olive green"],
  ["Spruce", "#757A5F", "muted spruce green-gray"],
  ["Arbor Blend", "#817E66", "multi-tone stained-wood look, greenish gray-brown"],
  ["Cedar Blend", "#7D5742", "multi-tone stained-wood look, warm cedar brown"],
  ["Driftwood Blend", "#8F8985", "multi-tone stained-wood look, weathered driftwood gray"],
  ["Frontier Blend", "#8C735F", "multi-tone stained-wood look, medium brown"],
  ["Natural Blend", "#C7A983", "multi-tone stained-wood look, light natural cedar tan"],
  ["Rustic Blend", "#6D5B50", "multi-tone stained-wood look, dark rustic brown"],
  ["Weathered Blend", "#8B7D74", "multi-tone stained-wood look, weathered gray-brown"],
];

const CARVEDWOOD_44: readonly ColorRow[] = [
  ["White", "#F7F7F4", "pure white"],
  ["Almond", "#E7E2CB", "pale almond cream"],
  ["Cameo", "#FFF6DE", "very pale warm ivory"],
  ["Classic Cream", "#F7F1CC", "pale cream"],
  ["Colonial Yellow", "#FFF5C9", "pale butter yellow"],
  ["Desert Sand", "#D9D2BB", "light sand beige"],
  ["Linen", "#F8F4E5", "off-white linen"],
  ["Sage", "#C3CBB8", "pale sage green"],
  ["Sandtone", "#E0D0B4", "light sandy tan"],
  ["Silver Grey", "#CCD0C7", "pale silver gray"],
  ["Tuscan Olive", "#BBC2AA", "pale olive green-gray"],
  ["Victorian Grey", "#C2C8C4", "pale cool gray"],
  ["Wicker", "#C9BCA7", "light wicker tan"],
  ["Corn Silk", "#DCC28F", "soft golden yellow-tan"],
  ["Everest", "#A1B4B7", "light gray-blue"],
  ["Harbor Grey", "#9AA098", "medium gray with a green tint"],
  ["Pebblestone Clay", "#AAA891", "light khaki clay"],
  ["Scottish Thistle", "#A0AA9A", "muted gray-green"],
  ["Autumn Harvest", "#A58966", "medium golden tan-brown"],
  ["Bayou", "#526E83", "medium-deep slate blue"],
  ["Brunswick", "#3D4B4F", "deep blue-charcoal"],
  ["Deep Granite", "#8B8E8C", "medium neutral gray"],
  ["English Wedgewood", "#79888E", "medium dusty blue-gray"],
  ["Lakeshore Fern", "#717F65", "medium muted fern green"],
  ["Misty Shadow", "#64635B", "dark warm gray"],
  ["Modern Iron", "#444644", "deep charcoal"],
  ["Montana Suede", "#7C7463", "medium-dark taupe brown"],
  ["Quiet Willow", "#828F83", "muted willow green-gray"],
  ["Rugged Canyon", "#958B75", "medium khaki taupe"],
  ["Russet Red", "#8A544A", "muted russet red-brown"],
  ["Vintage Dublin", "#6E786F", "dark muted green-gray"],
];

function line(brand: string, lineName: string, material: string, profile: SidingProfile, palette: readonly ColorRow[], description: string): SidingMasterProduct[] {
  return palette.map(([color, hex, colorDescription]) => ({ brand, line: lineName, material, profile, color, hex, colorDescription, description }));
}

export const SIDING_PRODUCTS: SidingMasterProduct[] = [
  ...line("James Hardie", "HardiePlank Lap Siding", 'fiber-cement', 'lap', HARDIE_COLORPLUS, "James Hardie HardiePlank fiber cement lap siding with a ColorPlus factory finish."),
  ...line("James Hardie", "Hardie Board & Batten", 'fiber-cement', 'board-and-batten', HARDIE_COLORPLUS, "James Hardie HardiePanel vertical siding with HardieTrim battens, ColorPlus factory finish."),
  ...line("James Hardie", "HardieShingle Siding", 'fiber-cement', 'shake', HARDIE_COLORPLUS, "James Hardie HardieShingle fiber cement shingle siding with a ColorPlus factory finish."),
  ...line("LP SmartSide", "SmartSide Lap Siding", 'engineered-wood', 'lap', LP_EXPERTFINISH, "LP SmartSide engineered wood lap siding with an ExpertFinish prefinished color and subtle cedar texture."),
  ...line("LP SmartSide", "SmartSide Board & Batten", 'engineered-wood', 'board-and-batten', LP_EXPERTFINISH, "LP SmartSide engineered wood vertical panel with trim battens (board and batten look), ExpertFinish prefinished color."),
  ...line("LP SmartSide", "SmartSide Cedar Shakes", 'engineered-wood', 'shake', LP_EXPERTFINISH, "LP SmartSide engineered wood cedar-texture shakes, ExpertFinish prefinished color."),
  ...line("LP SmartSide", "SmartSide Naturals Lap Siding", 'engineered-wood', 'lap', LP_NATURALS, "LP SmartSide ExpertFinish Naturals lap siding: a semi-transparent wood-stain look with visible wood grain."),
  ...line("CertainTeed", "Monogram Double 4\" Clapboard", 'vinyl', 'lap', MONOGRAM, "CertainTeed Monogram vinyl siding, double 4 inch clapboard profile with a woodgrain texture."),
  ...line("CertainTeed", "Monogram Double 5\" Dutchlap", 'vinyl', 'dutch-lap', MONOGRAM, "CertainTeed Monogram vinyl siding, double 5 inch Dutch lap profile with a woodgrain texture."),
  ...line("Mastic", "Carvedwood 44 Double 4\" Lap", 'vinyl', 'lap', CARVEDWOOD_44, "Mastic Carvedwood 44 vinyl siding, double 4 inch lap profile with a cedar woodgrain texture."),
];
