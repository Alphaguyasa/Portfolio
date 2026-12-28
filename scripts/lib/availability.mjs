/**
 * Checks data/availability.json: a known state, and a next free slot that is a real
 * date which has not passed. A stale date must fail the build, not stay on the site.
 */
const STATES = ["open", "full", null];

export function verifyAvailability(availability, now) {
  const { state, nextSlot } = availability ?? {};
  const errors = [];
  const fail = (message) => errors.push(`availability: ${message}`);

  if (!STATES.includes(state)) fail('state must be "open", "full" or null');
  if (nextSlot === null) return errors;

  const date = /^\d{4}-\d{2}-\d{2}$/.test(nextSlot ?? "") ? new Date(`${nextSlot}T00:00:00Z`) : null;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== nextSlot) {
    fail(`nextSlot must be a real date as YYYY-MM-DD, or null, not ${JSON.stringify(nextSlot)}`);
    return errors;
  }
  if (state === null) fail("nextSlot is set but state is null, so it would never be shown");
  if (nextSlot < now.toISOString().slice(0, 10)) fail(`nextSlot ${nextSlot} has passed; set a new date or null`);
  return errors;
}
