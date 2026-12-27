/**
 * What the head's controls (filters, search, "+") add in dark. On the page's
 * canvas a card's surface is 1.08:1, which left them all but invisible: they
 * take the top of the surface scale instead, and a thin line. In light the
 * white card already stands out, so nothing changes there.
 */

/** A control one presses. Not for the current filter, whose own colours `dark:` would override. */
export const RAISED_CONTROL = [
  'dark:bg-secondary dark:shadow-[inset_0_0_0_1px_hsl(var(--foreground)/0.16)]',
  'dark:hover:bg-[color-mix(in_srgb,hsl(var(--foreground))_12%,hsl(var(--secondary)))]',
].join(' ');

/** The search: a field is told by its outline, at 3:1 on the page and on its own fill. */
export const RAISED_FIELD = 'dark:bg-secondary dark:border-muted-foreground/70 dark:focus:border-ring';
