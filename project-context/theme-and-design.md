# Theme and Design

## Theme Files

- `src/theme/designSystem.ts`
- `src/theme/appTheme.ts`

`designSystem.ts` contains base colors, header pill colors, Today-specific light/dark tokens, spacing, radii, and typography. `appTheme.ts` maps those tokens into `classicTheme` and `premiumDarkTheme`.

## Theme Modes

Type: `TodayDashboardStyle = 'classic' | 'premiumDark'`.

- Classic/light: warm off-white app background and warm card surfaces.
- Premium Dark: dark blue/black surfaces and readable muted/accent colors.

Storage key: `calorie-tracker.today-dashboard-style`.

## Base Design Tokens

Light base examples:

- App background: `#F6F5EF`
- Surface: `#FFFCF6`
- Text primary: `#20231F`
- Primary: `#2F6DF6`
- Success: `#2F855A`
- Danger: `#C2413A`

Today light tokens include:

- Today background: `#FBFAF5`
- Card base: `#FFFDF8`
- Text primary: `#151922`
- Stat label: `#5B6068`
- Stat unit: `#898A8B`
- Blue card background: `#FCFCFF`
- Green card background: `#F8FEF8`
- Net card background: `#FEFCFA`
- Net card border: `#FEF0EB`

## Header Pills

Tokens: `headerPillColors`.

- Streak pill: light green background, green border, warm flame icon.
- Token pill: warm cream background, gold coin icon.
- Add-token button: blue circular plus.

## Icon System

- Main functional icon system: `@expo/vector-icons`.
- Today and FoodRow currently use Ionicons and MaterialCommunityIcons.
- FontAwesome is loaded for the template font/icon setup in `app/_layout.tsx`.
- PNG assets are used for premium decorative visuals.

Do not install another icon library unless doing an explicit app-wide migration.

## Today Assets

Important PNG assets:

- `assets/images/water-drop.png`
- `assets/images/water-splash-bg.png`
- `assets/images/insight-lightbulb.png`
- `assets/images/insight-leaves.png`
- `assets/images/insight-protein-icon.png`
- `assets/images/insight-carbs-icon.png`
- `assets/images/insight-fat-icon.png`
- `assets/images/macro-insight-icons.png`
- `assets/images/calories-ring-reference.png`

Reference images:

- `references/today-premium-reference.png`
- `references/calorie-summary-card-reference.png`

## Design References

- `outputs/calorie-tracker-design-concept.md`
- `.codex/skills/calorie-tracker-product-design/references/design-concept.md`

Values in design references, such as `1,240 left`, `760 / 2,000 kcal`, and example meals, are design examples only. They must not replace real application data except in explicit preview/fallback contexts.

## Spacing and Shape

Current conventions:

- Small radius: 10
- Medium radius: 14
- Large radius: 18
- XL radius: 24
- Full pill: 999
- Screen horizontal spacing: 20
- Card padding: 18

Today cards often use radii from 18 to 28 depending prominence.

## Shadow and Web Compatibility

Native styles often use `shadowColor`, `shadowOffset`, `shadowOpacity`, `shadowRadius`, and `elevation`.

React Native Web warns about native shadow props. Some code already uses Platform helpers for `boxShadow` and `textShadow`. For future web work:

- Use `Platform.select` for shadows.
- Do not pass `shadow*` props to web styles.
- Use `style.pointerEvents`, not the deprecated `pointerEvents` prop.
- Avoid passing `collapsable={false}` on web.

## Design Rules

- Logging food is the dominant action.
- Use exact nutrition numbers.
- Use soft coaching language.
- Do not use red for missed nutrition targets.
- Coral is a protein/accent/warm color, not an error color.
- Keep daily screens compact and information-dense.
- Support light and Premium Dark themes.
- Preserve accessible contrast and minimum touch targets.
