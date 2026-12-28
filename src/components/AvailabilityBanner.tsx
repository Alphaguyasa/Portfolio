import { availabilityText, type Availability } from "@/lib/availability";

/** One line under the hero title; renders nothing until data/availability.json is set. */
export default function AvailabilityBanner({ availability }: { availability: Availability }) {
  const text = availabilityText(availability);
  if (!text) return null;
  return (
    <a
      href="#contact"
      className="mt-4 inline-flex items-center gap-2.5 rounded-[40px] bg-white px-5 py-2.5 font-sans text-base font-semibold text-ink ring-1 ring-hairline hover:text-accent"
    >
      <span
        aria-hidden
        className={`size-2.5 rounded-full ${availability.state === "open" ? "bg-accent" : "bg-ink"}`}
      />
      {text}
    </a>
  );
}
