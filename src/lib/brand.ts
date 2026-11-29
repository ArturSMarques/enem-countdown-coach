/**
 * The app's name on screen and in page titles, in one place (decision 5 of
 * docs/PROMPT-RETA-ENEM-V3-MAPA-E-INTERFACE.md). The manifest and the favicon already say
 * "Reta Enem"; the team decides whether the screens change too. To rename, change it here.
 */
export const APP_NAME = "Reta Final ENEM";

/** Browser tab title of a page, e.g. "Cronograma — Reta Final ENEM". */
export const pageTitle = (page: string) => `${page} — ${APP_NAME}`;
