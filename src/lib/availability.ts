/**
 * Whether new work is taken on (data/availability.json). `state` is null until it is
 * set, and nothing about availability is then added to the site. `nextSlot` is the next free date
 * ("YYYY-MM-DD") or null; scripts/lib/availability.mjs rejects one that has passed.
 */
export type Availability = {
  state: "open" | "full" | null;
  nextSlot: string | null;
};

const slotDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** The banner's text, or null when no banner is shown. */
export function availabilityText({ state, nextSlot }: Availability): string | null {
  if (state === "open") return nextSlot ? `Open for new work from ${slotDate(nextSlot)}` : "Open for new work";
  if (state === "full") return nextSlot ? `Fully booked until ${slotDate(nextSlot)}` : "Fully booked right now";
  return null;
}

/** The FAQ answer, so it can never contradict the banner. */
export function availabilityAnswer({ state, nextSlot }: Availability, quoting: string): string {
  if (state !== "full") return `Yes, remote or in Addis Ababa. ${quoting}`;
  const when = nextSlot ? `My next free slot is ${slotDate(nextSlot)}.` : "Write to me anyway and I’ll tell you when I have a free slot.";
  return `I’m fully booked right now. ${when} ${quoting}`;
}

/** The scrolling band says "Available for Work" unless the banner says otherwise. */
export function marqueeAvailability({ state }: Availability, items: string[]): string[] {
  return state === "full" ? items.filter((item) => item !== "Available for Work") : items;
}
