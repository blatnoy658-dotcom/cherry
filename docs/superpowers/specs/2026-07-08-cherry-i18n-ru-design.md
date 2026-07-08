# Cherry client i18n: Russian + English (2026-07-08)

## Goal

The Cherry client (Remix, `client/`) currently has all UI text hardcoded in English. Add internationalization with Russian as the default language and English as an alternative, switchable from the top navigation and persisted per user via cookie.

## Decisions (confirmed with user)

- **Both languages with a switcher** (not a full replace): RU + EN.
- **Default language: Russian** — first visit with no cookie renders in Russian.
- **Library: remix-i18next** (with `i18next`, `react-i18next`).

## Architecture

New dependencies: `i18next`, `react-i18next`, `remix-i18next`. No fs/http i18next backends — translation dictionaries are imported directly via Vite and passed as `resources` (simplest correct setup for a small internal tool; works identically on server and client).

### New files

| File | Purpose |
|---|---|
| `client/app/locales/ru.ts` | Russian dictionary (default) |
| `client/app/locales/en.ts` | English dictionary (same keys) |
| `client/app/i18n.ts` | Shared config: `supportedLngs: ['ru','en']`, `fallbackLng: 'ru'`, `defaultNS: 'translation'`, resources |
| `client/app/i18next.server.ts` | `RemixI18Next` instance; language detection from a `lng` cookie (created with Remix `createCookie`) |
| `client/app/routes/change-language.tsx` | Resource route (action only): accepts `lng` + `redirectTo`, sets the cookie, redirects back to the current page |

### Modified files

- `client/entry.server.tsx` — per-request `createInstance()`, init with locale from `i18next.server`, wrap app in `I18nextProvider` (standard remix-i18next setup).
- `client/entry.client.tsx` — init i18next with `initReactI18next`, wrap `RemixBrowser` in `I18nextProvider`.
- `client/app/root.tsx` — add loader returning `{ locale }`, call `useChangeLanguage(locale)`, render `<html lang={locale}>`.
- `client/app/components/TopNavigation.tsx` — RU / EN switcher on the right side; each option submits a form to `/change-language` with the current URL as `redirectTo`. Active language visually highlighted.
- All ~23 route modules and ~19 components with user-facing text — replace hardcoded strings with `t('key')` via `useTranslation()`.

## Translation scope

Translated: buttons, headings, table column headers, placeholders, empty-state texts, status badge labels (Passed / Failed / etc. — mapped from enum value to `t('testRun.status.<value>')`), error messages, confirmation texts, page `<title>`s (meta functions get translated titles via loader data using `getFixedT(request)` where needed).

NOT translated: user-entered data (project names, test case titles, step text, property values) and anything coming from the backend API as data.

Key naming: dot-namespaced by area — `nav.*`, `common.*` (shared buttons/labels), `project.*`, `testCase.*`, `testRun.*`, `property.*`, `export.*`, `error.*`.

## Error handling

- Missing key → i18next falls back to Russian (`fallbackLng: 'ru'`), then to the key itself; the UI never renders empty strings.
- Invalid/unknown cookie value → detector falls back to `ru`.
- `change-language` action validates `lng` against `supportedLngs` and sanitizes `redirectTo` to same-origin paths only (must start with `/`).

## Testing / verification

1. `npm run typecheck` passes.
2. On the running dev client (:5173): fresh session (no cookie) renders Russian; switching to EN re-renders in English and survives reload and navigation (cookie persisted); switching back works.
3. Spot-check each major page (projects list, test cases list/detail/edit/new, test runs list/detail/edit/new/export, configuration/properties) in both languages for missed hardcoded strings.
4. `<html lang>` attribute matches the active language.
