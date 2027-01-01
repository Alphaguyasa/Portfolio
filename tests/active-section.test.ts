import { expect, test } from "vitest";
import { activeSection } from "@/lib/active-section";

const at = (scrollY: number) =>
  activeSection(
    [
      { id: "home", top: 0 - scrollY },
      { id: "about", top: 1700 - scrollY },
      { id: "projects", top: 4000 - scrollY },
    ],
    360,
  );

test("the nav marks the section being read, however tall it is", () => {
  expect(at(0)).toBe("home");
  expect(at(1700)).toBe("about");
  expect(at(4000)).toBe("projects");
  // Nine thousand pixels of projects later, still Projects.
  expect(at(12000)).toBe("projects");
  expect(at(1700)).toBe("about");
});

test("nothing above the line yet: Home", () => {
  expect(activeSection([], 360)).toBe("home");
  expect(activeSection([{ id: "about", top: 900 }], 360)).toBe("home");
});
