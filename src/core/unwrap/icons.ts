// A small picture for each notebook item, so the unwrap shows rice as rice. Emoji, because every phone
// already has them: no download, no AI, works offline. Rules are checked in order, so put the more
// specific words first ("palm oil" before "oil", "tin tomato" before "tomato").

const RULES: Array<[RegExp, string]> = [
  // Containers first: "Jerican for oil" is a jerrican, not oil
  [/jerrican|jerican|\bkeg\b/, '🛢️'],
  // Food items common in Nigerian markets
  [/tin tomato|tomato paste|tinned/, '🥫'],
  [/indomie|noodle/, '🍜'],
  [/spaghetti|pasta|macaroni/, '🍝'],
  [/rice/, '🍚'],
  [/beans|\bewa\b/, '🫘'],
  [/maize|corn|agbado/, '🌽'],
  [/garri|gari/, '🥣'],
  [/semo|semovita|poundo|wheat|flour|elubo|amala/, '🥣'],
  [/egusi|melon/, '🍈'],
  [/ogbono|groundnut|peanut|nuts/, '🥜'],
  [/palm oil|groundnut oil|vegetable oil|kings oil|\boil\b|g\/oil/, '🫗'],
  [/maggi|knorr|seasoning|cube/, '🍲'],
  [/salt/, '🧂'],
  [/sugar|sweet|candy/, '🍬'],
  [/egg/, '🥚'],
  [/milk|\bpeak\b|\bdano\b|cowbell/, '🥛'],
  [/bournvita|\bmilo\b|cocoa|\btea\b|coffee|nescafe/, '☕'],
  [/bread|agege/, '🍞'],
  [/yam|potato/, '🍠'],
  [/plantain|banana/, '🍌'],
  [/tatashe|tatashi|bell pepper/, '🫑'],
  [/pepper|\bata\b/, '🌶️'],
  [/tomato/, '🍅'],
  [/onion/, '🧅'],
  [/garlic/, '🧄'],
  [/ginger/, '🫚'],
  [/crayfish|shrimp|prawn/, '🦐'],
  [/stock ?fish|fish|titus|panla/, '🐟'],
  [/chicken|turkey/, '🍗'],
  [/meat|beef|goat|ponmo|shaki/, '🥩'],
  [/okazi|oha|ugu|vegetable|ewedu|efo|bitter ?leaf|spinach/, '🥬'],
  [/spice|curry|thyme|thickner|thickener/, '🌿'],
  [/water|pure water|sachet/, '💧'],
  [/beer|stout|guinness/, '🍺'],
  [/coke|fanta|sprite|malt|drink|juice|soda|pepsi/, '🥤'],
  // Household and personal care
  [/soap|detergent|omo|klin|sunlight/, '🧼'],
  [/tissue|toilet roll/, '🧻'],
  [/cream|lotion|vaseline|perfume/, '🧴'],
  [/drug|medicine|paracetamol|tablet/, '💊'],
  [/cloth|shirt|fabric|ankara|wear/, '👕'],
  [/shoe|slipper|sandal/, '👟'],
  [/handbag|purse/, '👜'],
  // Phones and gadgets
  [/earpod|earphone|headphone|headset|airpod/, '🎧'],
  [/cable|charger|usb|cord/, '🔌'],
  [/power ?bank|battery/, '🔋'],
  [/speaker|radio/, '🔊'],
  [/screen ?guard|screen protector|phone|tecno|infinix|itel|samsung|nokia|iphone|conrix/, '📱'],
  [/eyepiece|glasses|spectacle/, '👓'],
  // Auto parts (spare parts shops)
  [/tyre|tire|wheel/, '🛞'],
  [/spare|filter|brake|plug|bolt|engine oil|gear/, '🔧'],
  // Shop running costs
  [/\brent|rentage|shop space/, '🏠'],
  [/transport|okada|keke|\bbus\b|fare\b|delivery/, '🚌'],
  [/match|lighter/, '🔥'],
  [/light|nepa|electric|prepaid|power bill/, '💡'],
  [/fuel|petrol|diesel|generator/, '⛽'],
  [/restock|stock|goods|market/, '📦'],
  [/nylon|selophine|cellophane|\bbags?\b/, '🛍️'],
  [/basket/, '🧺'],
  [/\bkeys?\b|padlock|\block\b/, '🔑'],
  [/table|chair|counter|bench/, '🪑'],
  [/grinding|machine|engine/, '⚙️'],
  [/salary|wage|worker|labour|labor/, '👷'],
  [/\bbook|notebook|\bpens?\b|biro/, '📒'],
  [/cement|\bblocks?\b|\bsand\b/, '🧱'],
]

/** The picture for an item, or a basket (sales) / money with wings (expenses) when we do not know it. */
export function itemIcon(item: string, kind: 'sale' | 'expense' = 'sale'): string {
  const name = item.toLowerCase()
  for (const [rule, icon] of RULES) if (rule.test(name)) return icon
  return kind === 'expense' ? '💸' : '🛒'
}
