import { track } from '../analytics/track';
import type { HomeLinkSurface, RunOutcome } from '../analytics/events';

/** 030 (D1) — the itch.io creator page: the one with the Follow button. */
export const HOME_URL = 'https://shmoula.itch.io';
/** Exact wording: "small games that end" is the promise shared by every game there. */
export const HOME_LINK_TEXT = 'More small games that end →';

interface HomeLinkProps {
  surface: HomeLinkSurface;
  outcome: RunOutcome;
  dayReached: number;
}

/**
 * 030 (D1) — the way out of a finished run. Rendered on every screen that ends a
 * run, never in the gear menu, because the end screen is where players close the
 * tab. Opens in a new tab so the result stays on screen. `rel` is `noopener`
 * without `noreferrer` on purpose: itch.io's own referrer stats then show where
 * the visit came from.
 */
export function HomeLink({ surface, outcome, dayReached }: HomeLinkProps) {
  return (
    <a
      href={HOME_URL}
      target="_blank"
      rel="noopener"
      onClick={() => track('home_link_clicked', { surface, outcome, day_reached: dayReached })}
      className="
        self-center inline-block px-2 py-2 rounded
        font-pixel text-body text-farm-gold underline underline-offset-4 text-center leading-relaxed
        hover:text-farm-parchment transition-colors
      "
    >
      {HOME_LINK_TEXT}
    </a>
  );
}
