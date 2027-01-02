"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { budgetOptions, interestOptions, site } from "@/data/site";
import {
  emptyContact,
  keepTyped,
  prefillFromPackage,
  validateContact,
  type ContactErrors,
  type ContactFields,
} from "@/lib/contact-schema";
import { contactMailto, contactOutcome, failureNotice } from "@/lib/contact-outcome";

/** Longer than the server waits for the mail provider, so its own answer comes first. */
const ANSWER_LIMIT_MS = 20_000;

const fieldClass =
  "w-full rounded-xl bg-white px-5 py-4.5 font-sans text-[17px] text-ink outline-none";
const labelClass = "mb-2.5 block font-sans text-base font-semibold xl:text-[17px]";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 font-sans text-[15px] text-accent">
      {message}
    </p>
  );
}

export default function ContactForm() {
  const uid = useId();
  const [values, setValues] = useState<ContactFields>(emptyContact);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "mailto" | "error">(
    "idle",
  );
  const [notice, setNotice] = useState("");
  // Honeypot: people never see or reach this field, form-filling bots usually fill it.
  // On the page it must not be called "company" (the API's name for it): browsers fill
  // that in from a saved address, even with autocomplete off, and the visitor's message
  // would be dropped as a bot's.
  const [company, setCompany] = useState("");

  // Until the page's script has arrived the browser would send the form itself: a reload
  // with the whole message in the address, and nothing delivered.
  const [ready, setReady] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // On a slow connection people type before the script has arrived. React starts from empty
  // fields, so the next keystroke anywhere wiped all of it; it is taken over here first.
  // Then the package: "Ask for a quote" on /services links here as /?package=<id>#contact.
  // Read once on mount (not with useSearchParams) so the home page stays fully static.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("package");
    const typed = form.current ? new FormData(form.current) : null;
    // Both are only readable after hydration; this runs once.
    setValues((prev) => prefillFromPackage(keepTyped(prev, typed), id));
    setReady(true);
  }, []);

  // The panel replaces the form and with it the focused button, so focus moves to the
  // panel; otherwise keyboard and screen-reader users are dropped at the top of the page.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (status === "sent" || status === "mailto") panel.current?.focus();
  }, [status]);

  const focusField = (key: string) => document.getElementById(`${uid}-${key}`)?.focus();

  // Move focus to the first problem so keyboard and screen-reader users land on it.
  const showErrors = (found: ContactErrors) => {
    flushSync(() => {
      setErrors(found);
      setStatus("idle");
    });
    focusField(Object.keys(found)[0]);
  };

  const backToForm = (field: string) => {
    flushSync(() => {
      setStatus("idle");
      setNotice("");
    });
    focusField(field);
  };

  const set = (key: keyof ContactFields) => (value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    // Clear a field's error as soon as the visitor starts fixing it.
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const describedBy = (key: keyof ContactFields) =>
    errors[key] ? `${uid}-${key}-error` : undefined;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const found = validateContact(values);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }

    setErrors({});
    setStatus("sending");

    // A weak connection often does not fail, it hangs, and the button would say
    // "Sending…" for minutes with no way to send again.
    const limit = new AbortController();
    const timer = setTimeout(() => limit.abort(), ANSWER_LIMIT_MS);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        signal: limit.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, company }),
      });
      const data: unknown = await response.json().catch(() => ({}));
      const outcome = contactOutcome(response.status, data, site.email);

      if (outcome.kind === "fieldErrors") {
        showErrors(outcome.errors);
        return;
      }
      if (outcome.kind === "error") {
        setStatus("error");
        setNotice(outcome.notice);
        return;
      }
      if (outcome.kind === "mailto") {
        // The values are kept: if no mail app opens, nothing the visitor typed is lost.
        window.location.href = contactMailto(values, site.email);
        setStatus("mailto");
      } else {
        setValues(emptyContact);
        setStatus("sent");
      }
      setNotice(outcome.notice);
    } catch {
      setStatus("error");
      setNotice(failureNotice(site.email));
    } finally {
      clearTimeout(timer);
    }
  }

  if (status === "mailto") {
    return (
      <div
        ref={panel}
        tabIndex={-1}
        role="status"
        className="rounded-[22px] bg-white p-10 text-center outline-none xl:p-14"
      >
        <p className="font-display text-2xl font-bold">One more step</p>
        <p className="mx-auto mt-3 max-w-[420px] font-sans text-base leading-[1.6] text-muted">
          {notice}
        </p>
        <p className="mx-auto mt-3 max-w-[420px] font-sans text-base leading-[1.6] text-muted">
          No mail app? Write to{" "}
          <a href={contactMailto(values, site.email)} className="inline-block font-semibold text-accent underline wrap-anywhere">
            {site.email}
          </a>
          .
        </p>
        <button
          type="button"
          onClick={() => backToForm("message")}
          className="mt-6 rounded-[40px] bg-ink px-7 py-3.5 font-sans text-base font-semibold text-white"
        >
          Back to my message
        </button>
      </div>
    );
  }

  if (status === "sent") {
    return (
      <div
        ref={panel}
        tabIndex={-1}
        role="status"
        className="rounded-[22px] bg-white p-10 text-center outline-none xl:p-14"
      >
        <span aria-hidden className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent font-display text-2xl text-white">
          ✓
        </span>
        <p className="mt-5 font-display text-2xl font-bold">Message sent</p>
        <p className="mx-auto mt-3 max-w-[420px] font-sans text-base leading-[1.6] text-muted">
          {notice}
        </p>
        <button
          type="button"
          onClick={() => backToForm("name")}
          className="mt-6 rounded-[40px] bg-ink px-7 py-3.5 font-sans text-base font-semibold text-white"
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form ref={form} onSubmit={handleSubmit} noValidate className="relative">
      <div className="grid grid-cols-1 gap-5.5 sm:grid-cols-2 sm:gap-x-6.5">
        <div>
          <label className={labelClass} htmlFor={`${uid}-name`}>
            Your Name *
          </label>
          <input
            id={`${uid}-name`}
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Ex. Selam Bekele"
            className={fieldClass}
            value={values.name}
            onChange={(e) => set("name")(e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describedBy("name")}
          />
          <FieldError id={`${uid}-name-error`} message={errors.name} />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${uid}-email`}>
            Email *
          </label>
          <input
            id={`${uid}-email`}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="example@gmail.com"
            className={fieldClass}
            value={values.email}
            onChange={(e) => set("email")(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describedBy("email")}
          />
          <FieldError id={`${uid}-email-error`} message={errors.email} />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${uid}-phone`}>
            Phone *
          </label>
          <input
            id={`${uid}-phone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="Enter Phone Number"
            className={fieldClass}
            value={values.phone}
            onChange={(e) => set("phone")(e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={describedBy("phone")}
          />
          <FieldError id={`${uid}-phone-error`} message={errors.phone} />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${uid}-interest`}>
            I’m Interested in *
          </label>
          <select
            id={`${uid}-interest`}
            name="interest"
            className={`${fieldClass} appearance-none ${values.interest ? "" : "text-[#8A8A8A]"}`}
            value={values.interest}
            onChange={(e) => set("interest")(e.target.value)}
            aria-invalid={Boolean(errors.interest)}
            aria-describedby={describedBy("interest")}
          >
            <option value="">Select</option>
            {interestOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={`${uid}-interest-error`} message={errors.interest} />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${uid}-budget`}>
            Budget Range (USD) *
          </label>
          <select
            id={`${uid}-budget`}
            name="budget"
            className={`${fieldClass} appearance-none ${values.budget ? "" : "text-[#8A8A8A]"}`}
            value={values.budget}
            onChange={(e) => set("budget")(e.target.value)}
            aria-invalid={Boolean(errors.budget)}
            aria-describedby={describedBy("budget")}
          >
            <option value="">Select Range</option>
            {budgetOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <FieldError id={`${uid}-budget-error`} message={errors.budget} />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${uid}-country`}>
            Country *
          </label>
          <input
            id={`${uid}-country`}
            name="country"
            type="text"
            autoComplete="country-name"
            placeholder="Select Country"
            className={fieldClass}
            value={values.country}
            onChange={(e) => set("country")(e.target.value)}
            aria-invalid={Boolean(errors.country)}
            aria-describedby={describedBy("country")}
          />
          <FieldError id={`${uid}-country-error`} message={errors.country} />
        </div>
      </div>

      <div className="mt-5.5">
        <label className={labelClass} htmlFor={`${uid}-message`}>
          Your Message *
        </label>
        <textarea
          id={`${uid}-message`}
          name="message"
          rows={5}
          placeholder="Enter here.."
          className={`${fieldClass} resize-y`}
          value={values.message}
          onChange={(e) => set("message")(e.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={describedBy("message")}
        />
        <FieldError id={`${uid}-message-error`} message={errors.message} />
      </div>

      <div aria-hidden className="absolute -left-[10000px] size-px overflow-hidden">
        <label htmlFor={`${uid}-leave-empty`}>Leave this empty</label>
        <input
          id={`${uid}-leave-empty`}
          name="leave-empty"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={!ready || status === "sending"}
        className="mt-6 rounded-[40px] bg-accent px-8.5 py-4 font-sans text-base font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 xl:text-[17px]"
      >
        {status === "sending" ? "Sending…" : "Send Message"}
      </button>

      {status === "error" && (
        <p role="alert" className="mt-4 font-sans text-base text-accent">
          {notice}
        </p>
      )}
    </form>
  );
}
