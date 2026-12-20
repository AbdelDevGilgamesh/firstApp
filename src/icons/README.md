# Shared icons

All icons work offline. No image downloads, schema migrations or new dependencies are required.

- `foods.json` maps food keys to aliases, MaterialCommunityIcons glyphs and tint colors. Category values reference the same keys.
- `resolveFood.ts` matches normalized words, longest phrase first, then category, then the meal fallback. A logged entry can have only a name, so always include the base name among aliases.
- `FoodArt.tsx` contains optional original SVG illustrations. For a new illustration add a case for its food key. Otherwise the bundled vector glyph is used.
- `app.json` maps UI roles to Ionicons. Use `appIcons.camera`, for example. The wallet uses the existing custom StarCoin component.
- Use `<FoodIcon name={food.name} category={food.category} size={40} />` beside a visible label. Use CategoryIcon for category filters. Neither changes nutrition data.

Run `node --import tsx scripts/checkIcons.ts` from the project root after changes. The check covers all bundled foods, aliases, categories, UI glyph names and several common false matches.
