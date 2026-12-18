/* Embracing the Elements: catalog + settings. Edit this file, commit, and the site updates.
   Photos live in the images/ folder next to index.html. Set img to the file name only. */
window.SHOP = {
  // Leave both PLACEHOLDER values until Supabase is set up. The site then runs in demo mode (stock saved in this browser only).
  supabaseUrl: 'https://gnfiabiegvwtgljadgca.supabase.co',      // e.g. https://abcd1234.supabase.co
  supabaseKey: 'sb_publishable_w3Kv9tWIJAz9ZNieFlSScQ_ImE8kPSH', // the public "anon" key (safe to publish)
  // Optional email alert to you for each order (Web3Forms, Formspree, etc.). Leave blank to skip.
  notifyUrl: 'https://api.web3forms.com/submit', notifyKey: '1632eec8-812b-47b7-8eca-4b20ba707562',
  pickup: { place: 'PLACEHOLDER pickup spot, Maryland', note: 'We will email you to set a pickup time.' },
  packagingOz: 6,
  // Shipping ESTIMATES from Maryland. Rate = base + perZone*(zone-1) + (lbs-1)*(perLb + perLbZone*(zone-1)).
  // Check against your USPS/UPS prices and adjust; USPS prices change again on Jan 17, 2027.
  carriers: [
    { id: 'usps', name: 'USPS Ground Advantage', days: '2-5 business days', maxLb: 20, base: 10.4, perZone: 0.5, perLb: 0.9, perLbZone: 0.35 },
    { id: 'ups',  name: 'UPS Ground',            days: '1-5 business days', maxLb: 70, base: 12,   perZone: 0.45, perLb: 0.55, perLbZone: 0.18 }
  ]
};
function P(sku, name, cat, price, stock, oz, desc, img) { return { sku, name, cat, price, stock, oz, desc, img: img || '' }; }
window.PRODUCTS = [
  P('soap-sea', 'By the Sea soap', 'Soap', 8, 18, 5, 'Coconut and olive oil bar with shea butter and tussah silk. About 5 oz.', 'by-the-sea-soap.jpg'),
  P('soap-swirl', 'Hummingbird swirl soap', 'Soap', 8, 14, 5, 'Layered swirl bar with a hummingbird imprint.', 'hummingbird-swirl-soap.jpg'),
  P('soap-lavender', 'Lavender oat soap', 'Soap', 8, 20, 5, 'Placeholder: gentle oat bar with lavender.'),
  P('soap-rosemary', 'Rosemary mint soap', 'Soap', 8, 12, 5, 'Placeholder: bright, herbal, and cooling.'),
  P('soap-citrus', 'Citrus zest soap', 'Soap', 8, 4, 5, 'Placeholder: orange peel and sweet citrus.'),
  P('soap-calendula', 'Calendula & honey soap', 'Soap', 8, 16, 5, 'Placeholder: soft bar with calendula petals.'),
  P('soap-charcoal', 'Charcoal clay soap', 'Soap', 9, 10, 5, 'Placeholder: deep-cleansing bar for face and body.'),
  P('balm-lip', 'Beeswax lip balm', 'Balms & lotions', 5, 3, 1, 'Placeholder: beeswax, olive oil, and mint.'),
  P('balm-salve', 'Healing salve', 'Balms & lotions', 14, 8, 3, 'Placeholder: rich balm for dry hands and heels.'),
  P('balm-butter', 'Whipped body butter', 'Balms & lotions', 16, 6, 6, 'Placeholder: shea and cocoa butter in a 4 oz jar.'),
  P('board-round-handle', 'Round-handle serving board', 'Charcuterie boards', 65, 1, 48, 'One-of-a-kind board with a round hanging handle.', 'round-handle-serving-board.jpg'),
  P('board-walnut-inlay', 'Walnut inlay board', 'Cutting boards', 70, 1, 64, 'Walnut board with thin light-wood inlay lines.', 'walnut-inlay-board.jpg'),
  P('board-maple-endgrain', 'Maple end-grain cutting board', 'Cutting boards', 85, 3, 112, 'Placeholder: thick, knife-friendly end-grain board.'),
  P('board-checker', 'Checkerboard cutting board', 'Cutting boards', 60, 4, 64, 'Placeholder: two-tone wood in a checker pattern.'),
  P('board-everyday', 'Everyday kitchen cutting board', 'Cutting boards', 45, 6, 48, 'Placeholder: edge-grain board with juice groove.'),
  P('charc-liveedge', 'Live-edge charcuterie board', 'Charcuterie boards', 55, 3, 56, 'Placeholder: natural edge with a hand-rubbed finish.'),
  P('charc-round', 'Round charcuterie board', 'Charcuterie boards', 40, 5, 40, 'Placeholder: round board with a leather hanging strap.'),
  P('charc-large', 'Large cheese & charcuterie board', 'Charcuterie boards', 75, 2, 96, 'Placeholder: oversized board for entertaining.')
];
