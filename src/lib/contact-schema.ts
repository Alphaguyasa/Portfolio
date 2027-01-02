import { budgetOptions, interestOptions, packageById } from "@/data/site";

export type ContactFields = {
  name: string;
  email: string;
  phone: string;
  interest: string;
  budget: string;
  country: string;
  message: string;
};

export const emptyContact: ContactFields = {
  name: "",
  email: "",
  phone: "",
  interest: "",
  budget: "",
  country: "",
  message: "",
};

export type ContactErrors = Partial<Record<keyof ContactFields, string>>;

// Deliberately permissive: enough to catch typos, not enough to reject valid addresses.
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const oneLine = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/**
 * The fields of an untrusted body as clean text: anything that is not a string counts as
 * empty, and the one-line fields hold no line breaks or stray spaces. The name goes into
 * the email's subject and the address into its reply-to, and the mail provider refuses
 * both with a space or a line break in the wrong place.
 */
export function normalizeContact(raw: object): ContactFields {
  const fields = raw as Record<string, unknown>;
  return {
    name: oneLine(fields.name),
    email: oneLine(fields.email),
    phone: oneLine(fields.phone),
    interest: oneLine(fields.interest),
    budget: oneLine(fields.budget),
    country: oneLine(fields.country),
    message: typeof fields.message === "string" ? fields.message.trim() : "",
  };
}

/** Shared by the form and the API route so the client can never post past validation. */
export function validateContact(values: ContactFields): ContactErrors {
  const errors: ContactErrors = {};

  if (!values.name.trim()) errors.name = "Please tell me your name.";
  else if (values.name.trim().length > 120) errors.name = "That name is too long.";

  if (!values.email.trim()) errors.email = "An email address is required.";
  else if (values.email.trim().length > 254 || !emailPattern.test(values.email.trim()))
    errors.email = "That doesn’t look like a valid email address.";

  if (!values.phone.trim()) errors.phone = "A phone number is required.";
  else if (values.phone.trim().length < 6)
    errors.phone = "That phone number looks too short.";
  else if (values.phone.trim().length > 40) errors.phone = "That phone number looks too long.";

  if (!values.interest) errors.interest = "Pick what you’re interested in.";
  else if (!interestOptions.includes(values.interest as never))
    errors.interest = "Pick one of the listed options.";

  if (!values.budget) errors.budget = "Pick a budget range.";
  else if (!budgetOptions.includes(values.budget as never))
    errors.budget = "Pick one of the listed ranges.";

  if (!values.country.trim()) errors.country = "Which country are you in?";
  else if (values.country.trim().length > 80) errors.country = "That country name is too long.";

  if (!values.message.trim()) errors.message = "Tell me a little about the project.";
  else if (values.message.trim().length < 10)
    errors.message = "A sentence or two would help.";
  else if (values.message.length > 5000)
    errors.message = "That message is too long. Please trim it a little.";

  return errors;
}

/** Plain-text body used for both the sent email and the mailto fallback. */
export function formatContactBody(values: ContactFields) {
  return [
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `Phone: ${values.phone}`,
    `Interested in: ${values.interest}`,
    `Budget: ${values.budget}`,
    `Country: ${values.country}`,
    "",
    values.message,
  ].join("\n");
}

/**
 * Fills the interest and an opening line for the package a /services link names.
 * Never overwrites what the visitor has already typed or picked; unknown ids change nothing.
 */
export function prefillFromPackage(values: ContactFields, id: string | null): ContactFields {
  const pkg = packageById(id);
  if (!pkg) return values;
  return {
    ...values,
    interest: values.interest || pkg.interest,
    message: values.message || `I'd like a quote: ${pkg.title}. `,
  };
}

/** The empty fields of `values` filled with what the page's own form already holds. */
export function keepTyped(values: ContactFields, form: FormData | null): ContactFields {
  const kept = { ...values };
  for (const key of Object.keys(kept) as (keyof ContactFields)[]) {
    const typed = form?.get(key);
    if (!kept[key] && typeof typed === "string") kept[key] = typed;
  }
  return kept;
}
