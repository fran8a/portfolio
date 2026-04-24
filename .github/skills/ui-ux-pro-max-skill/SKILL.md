---
name: ui-ux-pro-max-skill
description: 'Elite UI/UX implementation for React + TypeScript + Tailwind portfolios. Use when: improving visual design, adding animations, polishing accessibility, implementing responsive layouts, refining dark/light theming, adding micro-interactions, improving component aesthetics, creating visual hierarchy, enhancing user experience, fixing spacing/typography, or making the portfolio look professional and modern.'
argument-hint: 'Describe the UI/UX improvement or component to polish'
---

# UI/UX Pro Max Skill

End-to-end workflow for implementing professional, accessible, and visually polished UI/UX in this React + TypeScript + Tailwind CSS (Material Design 3) portfolio.

## When to Use

- Visual polish passes (spacing, typography, color, shadows)
- Adding animations and micro-interactions (hover, focus, scroll, entrance)
- Accessibility audits and fixes (keyboard nav, ARIA, contrast)
- Responsive layout improvements (mobile-first, breakpoints)
- Dark/light theme refinements
- Component redesigns or new section layouts
- Performance-safe visual enhancements

---

## Stack Constraints

| Concern | Rule |
|---|---|
| Colors | Only use `text-*`, `bg-*`, `border-*` utilities mapped to `--color-*` CSS vars in `src/index.css`. Never hardcode hex. |
| Theme | Dark is default. Use `dark:` variants sparingly — prefer CSS vars that already swap per theme. |
| Tailwind | Utility-first. Avoid inline `style={}` unless animating dynamic values (e.g., scroll progress %). |
| TypeScript | Strict mode. No `any`. Use `import type` for type-only imports. |
| i18n | All user-visible strings go through `t('section', 'key')`. Never hardcode UI text. |
| Vite/Node | Do NOT upgrade Vite past 5.x. |

---

## Procedure

### 1. Audit First
Before touching code, answer these questions:
- What is the **visual problem** or **UX gap**? (e.g., "hero feels flat", "cards lack depth", "no entrance animation")
- Which component/section is affected? Check `src/components/`.
- Does the change require new i18n keys? If yes, update both `src/i18n/es.ts` and `src/i18n/en.ts`.
- Does it affect theming? Check `src/index.css` `@theme` block for available tokens.

### 2. Design Decisions Checklist
Before writing code, confirm:
- [ ] **Spacing**: Use Tailwind spacing scale (`p-4`, `gap-6`, `mb-8`, etc.) — no arbitrary `px-[17px]` unless truly needed.
- [ ] **Typography**: Use scale utilities (`text-sm`, `text-xl`, `font-semibold`). Prefer `text-primary` / `text-secondary` color tokens.
- [ ] **Depth**: Shadows use `shadow-md`, `shadow-lg`, or custom shadow tokens. Cards get elevation via shadow + subtle border.
- [ ] **Motion**: Respect `prefers-reduced-motion`. Wrap animations in `@media (prefers-reduced-motion: no-preference)` or use the Tailwind `motion-safe:` variant.
- [ ] **Focus**: Every interactive element must have a visible focus ring (`focus-visible:ring-2 focus-visible:ring-primary`).
- [ ] **Contrast**: Text on backgrounds must meet WCAG AA (4.5:1 for body, 3:1 for large text).

### 3. Animation Patterns (copy-paste safe)

#### Entrance on scroll (CSS only, no lib needed)
```css
/* In src/index.css or component <style> */
@keyframes fade-up {
  from { opacity: 0; transform: translateY(1.5rem); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-fade-up {
  animation: fade-up 0.5s ease-out both;
  @media (prefers-reduced-motion: reduce) { animation: none; }
}
```
Apply with `IntersectionObserver` hook or add to Tailwind config as a custom animation.

#### Hover lift (Tailwind)
```tsx
className="transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg"
```

#### Staggered list entrance
```tsx
// Apply delay via inline style only for dynamic index
style={{ animationDelay: `${index * 80}ms` }}
```

#### Smooth color transitions on theme toggle
```tsx
className="transition-colors duration-300"
```

### 4. Component Quality Bar

Every component/section should meet:

| Criterion | How |
|---|---|
| Responsive | Works from `sm` (640px) through `2xl` (1536px). Use `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`. |
| Keyboard accessible | All interactive elements reachable and operable via Tab + Enter/Space. |
| Screen-reader friendly | Semantic HTML first (`<nav>`, `<section>`, `<article>`, `<h1>`–`<h3>`). Add `aria-label` only when landmark is ambiguous. |
| No layout shift | Images have explicit width/height or `aspect-ratio`. Fonts load with `font-display: swap`. |
| Consistent tokens | Zero hardcoded colors. All from `--color-*` vars. |

### 5. Dark / Light Theme Refinement

Available token categories in `src/index.css`:
- `--color-primary` / `--color-on-primary`
- `--color-surface` / `--color-on-surface`
- `--color-secondary` / `--color-on-secondary`
- `--color-background`
- `--color-outline`

When adding new visual elements, check which token fits semantically. If none fits, add a new `--color-*` variable to the `@theme` block in `src/index.css` (define both dark and light values).

### 6. Validate

After implementation:
- [ ] Run `npm run build` — zero TypeScript errors.
- [ ] Run `npm run lint` — zero ESLint warnings.
- [ ] Visual check in both dark and light mode.
- [ ] Resize to 375px (mobile) and 1440px (desktop) — no overflow, no broken layout.
- [ ] Tab through the changed section — focus order is logical.
- [ ] Toggle `prefers-reduced-motion: reduce` in DevTools — no motion plays.

---

## Reference: CSS Token Map (partial)

| Tailwind class | CSS var | Usage |
|---|---|---|
| `text-primary` | `--color-primary` | Brand accent, CTAs |
| `text-secondary` | `--color-secondary` | Supporting text |
| `bg-surface` | `--color-surface` | Card / panel backgrounds |
| `bg-background` | `--color-background` | Page background |
| `border-outline` | `--color-outline` | Dividers, input borders |

> For the full token list, read `src/index.css` lines under `@theme {}`.

---

## Anti-patterns to Avoid

- **Hardcoded colors**: `text-[#6750A4]` — breaks theme switching.
- **`!important` overrides**: Fight specificity with better selectors, not `!important`.
- **Animation without `prefers-reduced-motion` guard**: Causes accessibility failures.
- **Missing focus styles**: `outline-none` alone (without a replacement ring) blocks keyboard users.
- **Arbitrary spacing**: `p-[13px]` — use scale (`p-3` = 12px or `p-4` = 16px).
- **Hardcoded UI strings**: All text through `t()`, never raw JSX text.
