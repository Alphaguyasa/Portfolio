/**
 * The section a reader is in: the last one whose top has passed `line` (pixels from the top
 * of the window). By position, not by how much of a section shows: Projects is many screens
 * tall, so the share of it in view is always too small to count.
 */
export function activeSection(sections: { id: string; top: number }[], line: number): string {
  const passed = sections.filter(({ top }) => top <= line).sort((a, b) => b.top - a.top);
  return passed[0]?.id ?? "home";
}
