# Portfolio — Agent Instructions

React + TypeScript portfolio with dark/light theming and ES/EN i18n.

## Commands

```bash
npm run dev      # Dev server at http://localhost:5173
npm run build    # Type-check (tsc -b) then bundle
npm run lint     # ESLint (flat config, v9+)
npm run preview  # Preview production build
```

> **Node.js requirement:** Vite 5 is pinned; `npm run dev` requires Node ≥ 20.19 or ≥ 22.12. Current project uses Node 22.11 — do NOT upgrade `vite` beyond `^5.x`.

## Architecture

```
src/
├── components/
│   ├── Layout/    # UI chrome: ThemeToggle, LanguageToggle, ScrollProgress, Footer
│   └── Sections/  # Page sections: Hero, About, Skills, Projects, Education, Contact
├── context/       # ThemeContext, LanguageContext (React Context + custom hooks)
├── hooks/         # useScrollProgress (scroll event listener)
├── i18n/          # es.ts (source of truth + Translations type), en.ts (mirrors structure)
└── index.css      # Tailwind @theme block with 50+ Material Design 3 CSS variables
```

`App.tsx` composes: `ThemeProvider → LanguageProvider → [Layout chrome] → <main>[Sections]`

## Key Conventions

### Components
- Named exports, arrow functions, PascalCase files matching export name.
- Consume global state via `useTheme()` and `useLanguage()` — never import context directly.
- Sections use semantic `<section id="sectionName">` for scroll navigation.

### i18n
- **`es.ts` is the source of truth** — the `Translations` type is inferred from it.
- `en.ts` imports `Translations` from `es.ts` and must mirror the exact same keys.
- To add a translation key: add to both `es.ts` and `en.ts` under the same section object.
- Access in components: `const { t, language } = useLanguage(); t('section', 'key')`
- Missing key fallback returns the string `"section.key"` (no crash).

### Theming
- Theme is `'dark' | 'light'`; dark is the default.
- Toggle adds/removes class on `document.documentElement` — **not persisted to localStorage**.
- All colors are CSS custom properties (`--color-*`) defined in `src/index.css` under `@theme`.
- Use Tailwind color utilities that map to these tokens (e.g., `text-primary`, `bg-surface`), not hardcoded hex values.

### TypeScript
- Strict mode is fully enabled (`strict: true`, `noUnusedLocals`, `noUnusedParameters`).
- Use `import type` for type-only imports.
- Target: ES2023, module resolution: bundler.

## Pitfalls

- **Do not upgrade `vite` past 5.x** — Vite 6+ (and rolldown) require Node ≥ 22.12, which is not available in this environment.
- Adding a new section requires: a component in `Sections/`, entries in both `i18n/es.ts` and `i18n/en.ts`, and importing it in `App.tsx`.
- Footer links currently use `href="#"` as placeholders — replace with real URLs when adding social/contact links.
- ESLint uses the **flat config format** (`eslint.config.js`) — do not use `.eslintrc` format.
