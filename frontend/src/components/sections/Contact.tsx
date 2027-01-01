import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Send, X } from "lucide-react";
import PaperFlight from "@/components/PaperFlight";
import SitePreview, { type Spot } from "@/components/SitePreview";
import { scrollToSection } from "@/lib/smoothscroll";
import { AGENCY_EMAIL, DEMO_EVENT, PLAN_EVENT } from "@/lib/site";
import "./Contact.css";

// Contact is a letter with blanks. Every answer also builds a small website
// next to it, and "Send it" folds that website into a paper plane.

// Backend base URL — set VITE_API_URL in production.
// Defaults to localhost:8080 so `npm run dev` works with no config.
const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8080";

// ---------------------------------------------------------------------------
// Data sent to the backend. business and tables are only used for product demos.
// ---------------------------------------------------------------------------
interface FormData {
  name: string;
  email: string;
  project: string;
  budget: string;
  message: string;
  business: string;
  tables: string;
}
type Key = keyof FormData;
type Menu = "project" | "budget" | "tables";
type Option = { value: string; label: string };

const EMPTY_FORM: FormData = { name: "", email: "", project: "", budget: "", message: "", business: "", tables: "" };
const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const MIN_MESSAGE = 20;

// `value` is what the backend receives; `label` is the button and `say` is how
// it reads inside the letter.
const PROJECT_TYPES = [
  { value: "Landing Page", label: "Landing page", before: "I need a", say: "landing page" },
  { value: "Web Design", label: "Web design", before: "I need", say: "web design" },
  { value: "Web Development", label: "Web development", before: "I need", say: "web development" },
  { value: "E-Commerce", label: "Online store", before: "I need an", say: "online store" },
  { value: "Other", label: "Something else", before: "I need", say: "something else" },
];
// Veltix's own products. Picking one asks for the cafe instead of a budget.
const PRODUCTS = [
  { value: "Tap Thali demo", label: "Tap Thali demo", before: "I'd like a", say: "Tap Thali demo" },
  { value: "Repeat customers (early access)", label: "Repeat customers", before: "I'd like", say: "Repeat customers" },
];
const PROJECTS = [...PROJECT_TYPES, ...PRODUCTS];
const isProduct = (project: string) => PRODUCTS.some((p) => p.value === project);
const PRODUCT_BUDGET = "Product demo"; // the backend needs a budget value
const NO_NOTES = "No extra notes from the visitor.";
const TABLE_OPTIONS: Option[] = ["1 to 8", "9 to 15", "16 to 30", "More than 30"].map((t) => ({ value: t, label: t }));
const NOT_SURE = "Not Sure Yet";
const CUSTOM = "custom";
const BUDGET_OPTIONS: Option[] = [
  { value: "₹10,000 – ₹25,000", label: "₹10k–25k" },
  { value: "₹25,000 – ₹50,000", label: "₹25k–50k" },
  { value: "₹50,000 – ₹1,00,000", label: "₹50k–1L" },
  { value: "₹1,00,000 – ₹2,50,000", label: "₹1L–2.5L" },
  { value: "₹2,50,000+", label: "₹2.5L+" },
  { value: NOT_SURE, label: "Not sure yet" },
  { value: CUSTOM, label: "Custom amount" },
];
const MENUS: Record<Menu, { question: string; options: Option[] }> = {
  project: { question: "What are we building?", options: PROJECTS },
  budget: { question: "What's your budget?", options: BUDGET_OPTIONS },
  tables: { question: "How many tables?", options: TABLE_OPTIONS },
};
const isMenu = (key: Key): key is Menu => key in MENUS;
const labelFor = (list: Option[], v: string) => list.find((o) => o.value === v)?.label ?? v;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

// The blanks in the order they are read.
const orderOf = (f: FormData): Key[] =>
  isProduct(f.project)
    ? ["name", "project", "business", "tables", "email", "message"]
    : ["name", "project", "budget", "email", "message"];

// Why an answer can't be sent yet, or "" when it's fine.
function problem(key: Key, f: FormData): string {
  const v = f[key].trim();
  if (key === "name") return v ? "" : "We'd love to know your name.";
  if (key === "project") return v ? "" : "Pick what we're building.";
  if (key === "budget") return v ? "" : "Pick a budget. \"Not sure yet\" is fine too.";
  if (key === "business") return v ? "" : "What's your cafe or restaurant called?";
  if (key === "tables") return v ? "" : "Pick how many tables you have.";
  if (key === "email") return EMAIL_RE.test(v) ? "" : v ? "That email doesn't look right. Can you check it?" : "Where should we write back?";
  if (isProduct(f.project) && !v) return "";
  if (!v) return "Add a line or two about your business in the P.S.";
  return v.length < MIN_MESSAGE ? `A little more in the P.S., please: at least ${MIN_MESSAGE} characters (${v.length}/${MIN_MESSAGE}).` : "";
}

const GEIST = { fontFamily: "Geist, sans-serif", "--app-font-sans": "Geist, sans-serif" } as React.CSSProperties;

// ---------------------------------------------------------------------------
// A blank you type in. It is exactly as wide as its text, and the text shrinks
// when it is longer than the line (long email addresses on phones).
// ---------------------------------------------------------------------------
interface TypedProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value"> {
  value: string;
  sign?: string;
  look: string;
  field: (el: HTMLInputElement | null) => void;
}
function Typed({ value, sign, look, field, placeholder, ...rest }: TypedProps) {
  const box = useRef<HTMLSpanElement>(null);
  const mirror = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = box.current;
      const line = el?.closest<HTMLElement>(".letter-say");
      if (!el || !line || !mirror.current) return;
      el.style.fontSize = "";
      const em = parseFloat(getComputedStyle(el).fontSize);
      const room = line.clientWidth - em * (sign ? 1.5 : 0.8); // padding and the full stop
      const k = room / mirror.current.offsetWidth;
      if (k < 1) el.style.fontSize = `${Math.max(k, 0.5)}em`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value, sign]);
  return (
    <span ref={box} className={`blank interactive ${sign ? "has-sign" : ""} ${look}`}>
      {sign && <b>{sign}</b>}
      <i ref={mirror} aria-hidden="true">
        {value || placeholder}
      </i>
      <input ref={field} size={1} value={value} placeholder={placeholder} {...rest} />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function Contact() {
  const still = useReducedMotion() ?? false;
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      setOpen(null);
      setWide(mq.matches);
    };
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [amount, setAmount] = useState<string | null>(null); // typed budget; null = a range
  const [plan, setPlan] = useState("");
  const [open, setOpen] = useState<Menu | null>(null);
  const [focus, setFocus] = useState<Key | null>(null);
  const [peek, setPeek] = useState<string | null>(null); // the option under the mouse
  const [wrong, setWrong] = useState<Key | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [flight, setFlight] = useState<"idle" | "fly" | "back">("idle");
  const product = isProduct(form.project);

  const section = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const say = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const els = useRef<Partial<Record<Key, HTMLElement | null>>>({});
  const flightNow = useRef(flight);
  flightNow.current = flight;
  const keep = (key: Key) => (el: HTMLElement | null) => {
    els.current[key] = el;
  };

  // A new enquiry after one was sent: clear the card, keep who they are.
  const startOver = useCallback((next: Partial<FormData> = {}) => {
    if (flightNow.current === "fly") {
      setForm((f) => ({ ...EMPTY_FORM, name: f.name, email: f.email, ...next }));
      setAmount(null);
      setFlight("back");
    } else if (next.project) {
      setForm((f) => ({ ...f, budget: "", business: "", tables: "", ...next }));
      setAmount(null);
    }
  }, []);

  // Pricing buttons tell us which plan the visitor picked.
  useEffect(() => {
    const onPlan = (e: Event) => {
      startOver();
      setPlan((e as CustomEvent<string>).detail);
    };
    // "Get a free demo" in Services picks Tap Thali for the visitor.
    const onDemo = () => {
      setPlan("");
      startOver({ project: PRODUCTS[0].value });
    };
    window.addEventListener(PLAN_EVENT, onPlan);
    window.addEventListener(DEMO_EVENT, onDemo);
    return () => {
      window.removeEventListener(PLAN_EVENT, onPlan);
      window.removeEventListener(DEMO_EVENT, onDemo);
    };
  }, [startOver]);

  // ---------------- Moving between blanks ----------------
  const go = (key: Key) => {
    setPeek(null);
    if (isMenu(key) && !(key === "budget" && amount !== null)) {
      (document.activeElement as HTMLElement | null)?.blur(); // closes the phone keyboard
      setOpen(key);
    } else {
      setOpen(null);
      els.current[key]?.focus({ preventScroll: wide });
    }
  };
  // On to the next empty blank, if there is one.
  const advance = (from: Key, f: FormData) => {
    const order = orderOf(f);
    const next = order.slice(order.indexOf(from) + 1).find((k) => !f[k].trim());
    if (next) return go(next);
    setOpen(null);
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const change = (key: Key, value: string) => {
    setError("");
    setWrong(null);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const complain = (key: Key, text: string) => {
    setError(text);
    setWrong(null);
    requestAnimationFrame(() => setWrong(key)); // replays the shake
  };
  const onEnter = (key: Key) => (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const text = problem(key, form);
    if (text) return complain(key, text);
    advance(key, form);
  };

  const pick = (menu: Menu, value: string) => {
    setError("");
    setWrong(null);
    setPeek(null);
    if (menu === "budget" && value === CUSTOM) {
      // The blank turns into a field. flushSync, so the phone keyboard may open.
      flushSync(() => {
        setAmount("");
        setForm((f) => ({ ...f, budget: "" }));
        setOpen(null);
      });
      els.current.budget?.focus({ preventScroll: wide });
      return;
    }
    const next = { ...form, [menu]: value };
    if (menu === "project" && isProduct(value) !== product) Object.assign(next, { budget: "", business: "", tables: "" });
    flushSync(() => {
      if (menu === "project" && isProduct(value)) setPlan(""); // website plans don't apply here
      if (menu === "budget" || next.budget === "") setAmount(null);
      setForm(next);
      setOpen(null);
    });
    advance(menu, next);
  };

  // ---------------- The open menu ----------------
  useEffect(() => {
    if (!open) return;
    picker.current?.focus({ preventScroll: true });
    // Phones: bring the website into view, above the sheet.
    const top = section.current?.getBoundingClientRect().top ?? 0;
    if (!wide && Math.abs(top) > 24) scrollToSection("#contact");
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        els.current[open]?.focus({ preventScroll: true });
      } else {
        const t = e.target as Node;
        if (picker.current?.contains(t) || els.current[open]?.contains(t)) return;
      }
      setPeek(null);
      setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open, wide]);

  const [spot, setSpot] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const word = open && els.current[open];
    if (!wide || !word || !say.current) return;
    const a = say.current.getBoundingClientRect();
    const b = word.getBoundingClientRect();
    const width = Math.min(620, a.width);
    setSpot({ left: Math.max(0, Math.min(b.left - a.left, a.width - width)), top: b.bottom - a.top + 10 });
  }, [open, wide, form]);

  // ---------------- Sending ----------------
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || flight !== "idle") return;
    for (const key of orderOf(form)) {
      const text = problem(key, form);
      if (text) {
        complain(key, text);
        return go(key);
      }
    }
    setOpen(null);
    setError("");
    setIsSubmitting(true);
    const message = form.message.trim() || NO_NOTES;
    const payload: FormData = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      business: product ? form.business.trim() : "",
      budget: product ? PRODUCT_BUDGET : form.budget,
      message: plan ? `${message}\n\nInterested in: ${plan}` : message,
    };
    try {
      const res = await fetch(`${API_BASE_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) throw new Error(data.error ?? "Something went wrong on our side.");
      takeOff();
    } catch (err) {
      // A TypeError here means the request never reached the server.
      const reason = err instanceof TypeError || !(err instanceof Error) ? "We couldn't reach the server." : err.message;
      setError(`${reason} Your letter is still here: please try again, or email ${AGENCY_EMAIL}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // The whole ending should be on screen: glide to the card, and if it is
  // taller than the screen (phones, long messages) bring it down to size.
  const takeOff = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    const el = card.current;
    const box = section.current;
    if (el && box) {
      if (Math.abs(box.getBoundingClientRect().top) > 24) scrollToSection("#contact");
      const pad = getComputedStyle(box);
      const room = Math.max(wide ? 480 : 520, window.innerHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom));
      if (el.offsetHeight > room) {
        el.style.flex = "none";
        el.style.minHeight = "0";
        el.style.height = `${el.offsetHeight}px`;
        void el.offsetHeight;
        el.style.transition = still ? "none" : "height 0.4s ease";
        el.style.height = `${room}px`;
      }
    }
    setFlight("fly");
  };

  const writeAnother = () => {
    setForm(EMPTY_FORM);
    setAmount(null);
    setPlan("");
    setFlight("back");
  };

  // ---------------- What the letter and the website show ----------------
  const todo = orderOf(form).find((k) => !form[k].trim()) ?? null;
  const now = open ?? focus;
  const at = now ?? todo;
  const look = (key: Key) =>
    [
      form[key].trim() ? "is-full" : "is-empty",
      !now && todo === key ? "is-next" : "",
      open === key ? "is-open" : "",
      wrong === key ? "is-wrong" : "",
    ].join(" ");

  const budgetLabel = (v: string) => (v === CUSTOM ? "" : v.replace("Custom: ", "") && labelFor(BUDGET_OPTIONS, v).replace("Custom: ", ""));
  const project = open === "project" && peek ? peek : form.project;
  const tagBudget = budgetLabel(open === "budget" && peek && peek !== CUSTOM ? peek : form.budget);
  const tagTables = open === "tables" && peek ? peek : form.tables;
  const preview = {
    title: (product && form.business.trim()) || form.name.trim(),
    layout: project,
    tag: product ? tagTables && `${tagTables} tables` : tagBudget,
    button: form.email.trim(),
    text: form.message.trim(),
    next: (at ? ({ name: "title", business: "title", project: "layout", budget: "tag", tables: "tag", email: "button", message: "text" } as const)[at] : null) as Spot,
  };

  const text = (key: "name" | "email" | "business") => ({
    value: form[key],
    look: look(key),
    field: keep(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value),
    onKeyDown: onEnter(key),
    onFocus: () => {
      setOpen(null);
      setFocus(key);
    },
    onBlur: () => setFocus(null),
    enterKeyHint: "next" as const,
  });
  const choice = (key: Menu, label: string) => (
    <button
      ref={keep(key)}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open === key}
      aria-label={`${MENUS[key].question} ${form[key] ? label : ""}`}
      onClick={() => (open === key ? setOpen(null) : go(key))}
      className={`blank interactive ${look(key)}`}
    >
      {label}
    </button>
  );

  const picked = PROJECTS.find((p) => p.value === form.project);
  const unsure = form.budget === NOT_SURE;
  const budgetBlank =
    amount !== null ? (
      <Typed
        sign="₹"
        value={amount}
        look={look("budget")}
        field={keep("budget")}
        inputMode="numeric"
        autoComplete="off"
        maxLength={14}
        enterKeyHint="next"
        aria-label="Your budget in rupees"
        placeholder="amount"
        onChange={(e) => {
          // Digits only, formatted the Indian way (1,00,000)
          const n = e.target.value.replace(/\D/g, "").slice(0, 10);
          const shown = n ? Number(n).toLocaleString("en-IN") : "";
          setAmount(shown);
          change("budget", shown ? `Custom: ₹${shown}` : "");
        }}
        onKeyDown={onEnter("budget")}
        onFocus={() => setFocus("budget")}
        onBlur={() => {
          setFocus(null);
          if (!amount) setAmount(null); // left empty: back to the ranges
        }}
      />
    ) : (
      choice("budget", form.budget ? (unsure ? "not sure yet" : labelFor(BUDGET_OPTIONS, form.budget)) : "budget")
    );

  const menu = open && (
    <>
      <p>{MENUS[open].question}</p>
      <div>
        {MENUS[open].options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => pick(open, o.value)}
            onPointerMove={(e) => e.pointerType === "mouse" && setPeek(o.value)}
            onPointerLeave={() => setPeek(null)}
            className={`interactive ${form[open] === o.value ? "is-on" : ""}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <section
      ref={section}
      id="contact"
      data-offset="0"
      style={GEIST}
      className="relative z-10 flex min-h-[100svh] flex-col overflow-x-clip bg-background px-2 pb-2 pt-[70px] lg:px-3.5 lg:pb-3.5 lg:pt-[92px]"
    >
      <div ref={card} className="letter">
        <div className="letter-top">
          <h2 data-heading>Let's build something.</h2>
          {plan && (
            <span className="letter-plan" data-leave>
              {plan}
              <button type="button" onClick={() => setPlan("")} aria-label={`Remove plan: ${plan}`} className="interactive">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          )}
        </div>

        <div ref={page} className="letter-site">
          <SitePreview {...preview} />
        </div>

        <form className="letter-form" onSubmit={send} noValidate inert={flight === "fly"}>
          <div ref={say} className="letter-say" data-leave>
            Hi Veltix, I'm{" "}
            <span className="keep">
              <Typed {...text("name")} placeholder="your name" aria-label="Your name" autoComplete="name" maxLength={80} />.
            </span>{" "}
            {picked?.before ?? "I need a"} {choice("project", picked?.say ?? "website")}{" "}
            {product ? (
              <>
                for{" "}
                <span className="keep">
                  <Typed {...text("business")} placeholder="your cafe" aria-label="Your cafe or restaurant" autoComplete="organization" maxLength={120} />
                </span>{" "}
                with {choice("tables", form.tables ? form.tables.toLowerCase() : "how many")} tables.
              </>
            ) : (
              <>
                {unsure ? "and on budget I'm" : "for about"} <span className="keep">{budgetBlank}.</span>
              </>
            )}{" "}
            Write back to me at{" "}
            <span className="keep">
              <Typed
                {...text("email")}
                type="email"
                inputMode="email"
                placeholder="you@email.com"
                aria-label="Your email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={200}
              />
              .
            </span>
            {wide && open && (
              <div ref={picker} tabIndex={-1} role="dialog" aria-label={MENUS[open].question} className="picker is-card" style={spot}>
                {menu}
              </div>
            )}
          </div>

          <label className={`letter-ps ${!now && todo === "message" ? "is-next" : ""}`} data-leave>
            <b aria-hidden="true">P.S.</b>
            {/* The hidden copy gives the field its height, so it grows with the text */}
            <i aria-hidden="true">{`${form.message || (wide ? "What does your business do, and what should the site achieve?" : "What does your business do?")}\u200b`}</i>
            <textarea
              ref={keep("message")}
              rows={1}
              value={form.message}
              maxLength={4800}
              onChange={(e) => change("message", e.target.value)}
              onFocus={() => {
                setOpen(null);
                setFocus("message");
              }}
              onBlur={() => setFocus(null)}
              aria-label="P.S. Tell us about your business and the project"
              placeholder={
                product
                  ? "Anything we should know? (optional)"
                  : wide
                    ? "What does your business do, and what should the site achieve?"
                    : "What does your business do?"
              }
              className="interactive"
            />
          </label>

          <div className="letter-send" data-leave>
            {error && !wide && (
              <p role="alert" className="letter-error">
                {error}
              </p>
            )}
            <button type="submit" aria-disabled={isSubmitting} className={`interactive ${isSubmitting ? "is-sending" : ""}`}>
              {isSubmitting || flight === "fly" ? "Sending…" : "Send it"}
              <Send className="h-[22px] w-[22px] text-[#b8f51d]" strokeWidth={2.2} aria-hidden="true" />
            </button>
            {error && wide ? (
              <p role="alert" className="letter-error">
                {error}
              </p>
            ) : (
              <p className="letter-info">
                Replies within 24 hours{" "}
                <a href={`mailto:${AGENCY_EMAIL}`} className="interactive">
                  {AGENCY_EMAIL}
                </a>
              </p>
            )}
          </div>
        </form>

        <PaperFlight
          state={flight}
          still={still}
          wide={wide}
          name={firstName(form.name)}
          email={form.email.trim()}
          card={card}
          page={page}
          onAgain={writeAnother}
          onBack={() => setFlight("idle")}
        />
      </div>

      {/* Phones: the choices come up from the bottom, under the thumb */}
      {!wide &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="sheet"
                ref={picker}
                tabIndex={-1}
                role="dialog"
                aria-label={MENUS[open].question}
                className="picker is-sheet z-[95]"
                style={{ ...GEIST, position: "fixed" }}
                initial={{ y: "105%" }}
                animate={{ y: 0 }}
                exit={{ y: "105%" }}
                transition={still ? { duration: 0 } : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              >
                {menu}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
