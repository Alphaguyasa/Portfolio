import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { verifyAvailability } from "../scripts/lib/availability.mjs";
import AvailabilityBanner from "@/components/AvailabilityBanner";
import { availabilityAnswer, availabilityText, marqueeAvailability, type Availability } from "@/lib/availability";
import { readJson } from "./helpers";

const now = new Date("2026-12-28T09:00:00Z");
const banner = (availability: Availability) =>
  renderToStaticMarkup(<AvailabilityBanner availability={availability} />);

describe("data/availability.json", () => {
  it("is valid today", () => {
    expect(verifyAvailability(readJson("data/availability.json"), new Date())).toEqual([]);
  });

  it("accepts open or full, with no date, today or a later one", () => {
    for (const state of ["open", "full"]) {
      for (const nextSlot of [null, "2026-12-28", "2027-02-01"]) {
        expect(verifyAvailability({ state, nextSlot }, now)).toEqual([]);
      }
    }
  });

  it("rejects a date that has passed", () => {
    expect(verifyAvailability({ state: "full", nextSlot: "2026-12-27" }, now).join()).toMatch(/2026-12-27 has passed/);
  });

  it("rejects an unknown state, a date that does not exist and a date nobody would see", () => {
    expect(verifyAvailability({ state: "maybe", nextSlot: null }, now)).toHaveLength(1);
    expect(verifyAvailability({ state: "open", nextSlot: "2027-02-30" }, now)).toHaveLength(1);
    expect(verifyAvailability({ state: "open", nextSlot: "soon" }, now)).toHaveLength(1);
    expect(verifyAvailability({ state: "open" }, now)).toHaveLength(1);
    expect(verifyAvailability({ state: null, nextSlot: "2027-02-01" }, now)).toHaveLength(1);
  });
});

describe("the banner", () => {
  it("shows nothing until a state is set", () => {
    expect(banner({ state: null, nextSlot: null })).toBe("");
  });

  it("says open or full, with the date when there is one, and links to the contact form", () => {
    expect(banner({ state: "open", nextSlot: null })).toContain("Open for new work");
    expect(banner({ state: "full", nextSlot: "2027-02-01" })).toContain("Fully booked until February 1, 2027");
    expect(banner({ state: "open", nextSlot: null })).toContain('href="#contact"');
    expect(availabilityText({ state: "open", nextSlot: "2027-02-01" })).toBe("Open for new work from February 1, 2027");
  });

  it("is never contradicted by the FAQ answer or the scrolling band", () => {
    const items = ["Available for Work", "Remote Friendly"];
    expect(availabilityAnswer({ state: "full", nextSlot: null }, "Q.")).toMatch(/^I’m fully booked/);
    expect(availabilityAnswer({ state: "open", nextSlot: null }, "Q.")).toBe("Yes, remote or in Addis Ababa. Q.");
    expect(marqueeAvailability({ state: "full", nextSlot: null }, items)).toEqual(["Remote Friendly"]);
    expect(marqueeAvailability({ state: null, nextSlot: null }, items)).toEqual(items);
  });
});
