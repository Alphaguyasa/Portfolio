import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ContactForm from "@/components/ContactForm";

const html = renderToStaticMarkup(<ContactForm />);

describe("the contact form's honeypot", () => {
  const hidden = html.match(/<div aria-hidden="true" class="[^"]*-left-\[10000px\][^"]*">(.*?)<\/div>/)?.[1] ?? "";
  const input = hidden.match(/<input[^>]*>/)?.[0] ?? "";

  it("cannot be reached with the keyboard", () => {
    expect(input).toContain('tabindex="-1"');
  });

  // A browser that fills it in from a saved address would get a real message dropped.
  it("has no name, id or label a browser fills in from a saved address", () => {
    const name = input.match(/ name="([^"]*)"/)?.[1];
    const id = input.match(/ id="([^"]*)"/)?.[1];
    const label = hidden.match(/<label[^>]*>(.*?)<\/label>/)?.[1];

    for (const text of [name, id, label]) {
      expect(text).toBeTruthy();
      expect(text).not.toMatch(
        /name|company|organi[sz]ation|e-?mail|phone|tel|fax|address|street|city|state|country|zip|post|title|url|website/i,
      );
    }
  });
});
