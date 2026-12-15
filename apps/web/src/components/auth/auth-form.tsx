"use client";

/**
 * Sign up and log in (docs/decisions/phase-5.md §2), on the white half of the split screen (auth-frame.tsx):
 * a plain title, Google first when it is set up, then email and password in labelled boxes, and the other
 * page's link at the foot. The pieces stagger in. Errors appear in place under the field they belong to.
 * A topic typed on the landing page rides along (?topic=) into onboarding; a log-in goes back to the page
 * that asked for it (?next=).
 */
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { signIn, signUp } from "@/lib/auth-client";
import { safeNext } from "@/lib/next-path";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { useAuthHeat } from "./auth-frame";
import { withBase } from "@/lib/base-path";

type Mode = "login" | "signup";

export interface AuthFormProps {
  mode: Mode;
  /** Where a log-in goes afterwards (a same-site path). */
  next?: string | null;
  /** The landing page's topic, carried into onboarding and the first video. */
  topic?: string | null;
  /** The pricing card's plan (signup?plan=premium), carried along for onboarding. */
  plan?: string | null;
  /** Google sign-in is set up (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET). */
  google: boolean;
  /** Back from Google with an error. */
  oauthError?: boolean;
}

type Errors = { email?: string; password?: string; form?: string; exists?: boolean };

const EASE = [0.22, 1, 0.36, 1] as const;
/** The form's pieces come in one after another, rising out of a soft blur. */
const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } };
const ITEM = {
  hidden: { opacity: 0, y: 12, filter: "blur(6px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.5, ease: EASE } },
};
const MIN_PASSWORD = 8;

/** A display name from the email, so sign-up needs only two fields ("sam.smith@…" → "Sam"). */
function nameFromEmail(email: string): string {
  const first = email.split("@")[0]?.split(/[._+-]/)[0] ?? "";
  return first ? first[0]!.toUpperCase() + first.slice(1) : "Strix creator";
}

function query(params: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function AuthForm({ mode, next, topic, plan, google, oauthError }: AuthFormProps) {
  const router = useRouter();
  const setHeat = useAuthHeat();
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLFormElement>();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Errors>(
    oauthError ? { form: "Google sign-in didn't finish. Try again." } : {},
  );
  const [phase, setPhase] = useState<"idle" | "sending" | "in">("idle");

  const signup = mode === "signup";
  const onboarding = `/onboarding${query({ topic, plan })}`;
  const after = signup ? onboarding : safeNext(next);
  const other = signup ? `/login${query({ next, topic, plan })}` : `/signup${query({ topic, plan })}`;

  useEffect(() => {
    setHeat(phase === "idle" ? 0.3 : 1);
  }, [phase, setHeat]);
  useEffect(() => () => setHeat(0.3), [setHeat]);

  function fail(found: Errors) {
    setErrors(found);
    setPhase("idle");
    if (!reduced && scope.current)
      void animate(scope.current, { x: [0, -9, 8, -5, 3, 0] }, { duration: 0.38, ease: "easeOut" });
    // After the fields re-enable.
    requestAnimationFrame(() => (found.email ? emailRef : passwordRef).current?.focus());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phase !== "idle") return;
    const mail = email.trim();
    const local: Errors = {};
    if (!mail) local.email = "Enter your email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))
      local.email = "That doesn't look like an email address.";
    if (!password) local.password = signup ? "Choose a password." : "Enter your password.";
    else if (signup && password.length < MIN_PASSWORD)
      local.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (local.email || local.password) return fail(local);

    setErrors({});
    setPhase("sending");
    let error: { code?: string; message?: string; status?: number } | null;
    try {
      const res = signup
        ? await signUp.email({ email: mail, password, name: nameFromEmail(mail) })
        : await signIn.email({ email: mail, password });
      error = res.error;
    } catch {
      error = { code: "NETWORK" };
    }
    if (!error) {
      setPhase("in");
      router.replace(after);
      router.refresh();
      return;
    }
    const code = error.code ?? "";
    if (code.startsWith("USER_ALREADY_EXISTS"))
      return fail({ email: "This email already has an account.", exists: true });
    if (code === "INVALID_EMAIL") return fail({ email: "That doesn't look like an email address." });
    if (code === "PASSWORD_TOO_SHORT") return fail({ password: `Use at least ${MIN_PASSWORD} characters.` });
    if (code === "PASSWORD_TOO_LONG")
      return fail({ password: "That password is too long (128 characters at most)." });
    if (code === "INVALID_EMAIL_OR_PASSWORD")
      return fail({ password: "That email and password don't match." });
    if (error.status === 429) return fail({ form: "Too many tries. Wait a minute, then try again." });
    if (code === "NETWORK" || error.status === 0)
      return fail({ form: "Can't reach Strix. Check that it's running, then try again." });
    fail({ form: error.message || "That didn't work. Try again." });
  }

  async function withGoogle() {
    setPhase("sending");
    try {
      const res = await signIn.social({
        provider: "google",
        callbackURL: signup ? "/new" : after,
        newUserCallbackURL: onboarding,
        errorCallbackURL: `${signup ? "/signup" : "/login"}${query({ next, topic, plan, error: "google" })}`,
      });
      if (res.error) fail({ form: res.error.message || "Google sign-in didn't start. Try again." });
    } catch {
      fail({ form: "Can't reach Strix. Check that it's running, then try again." });
    }
  }

  const busy = phase !== "idle";
  const button =
    phase === "in"
      ? "Opening Strix"
      : phase === "sending"
        ? signup
          ? "Creating your account"
          : "Logging in"
        : signup
          ? "Create account"
          : "Log in";
  const title = signup ? "Create your account" : "Log in to Strix";
  const line = signup
    ? "Free to start. Paste a product link and Strix plans, makes and posts a month of Shorts."
    : "Welcome back. Your plans and videos are where you left them.";

  return (
    <motion.div className="mx-auto w-full max-w-[400px]" variants={LIST} initial="hidden" animate="show">
      <motion.div variants={ITEM}>
        <h1 className="display text-[30px] leading-[1.1] text-foreground sm:text-[34px]">{title}</h1>
        <p className="mt-2.5 text-[15px] leading-snug text-pretty text-muted-foreground">{line}</p>
      </motion.div>

      {topic && (
        <motion.p
          variants={ITEM}
          className="mt-5 rounded-[14px] bg-orange-soft px-4 py-3 text-[14px] leading-snug text-foreground/85"
        >
          {signup ? "Your first video: " : "Then your video: "}
          <span className="font-semibold text-foreground">{topic}</span>
        </motion.p>
      )}

      {google && (
        <motion.div variants={ITEM}>
          <motion.button
            type="button"
            disabled={busy}
            onClick={withGoogle}
            whileTap={{ scale: 0.98 }}
            className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-full border border-input bg-white text-[15px] font-semibold text-foreground transition-colors hover:border-orange/45 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-60"
          >
            <Image
              src={withBase("/marketing/brands/google.svg")}
              alt=""
              width={18}
              height={18}
              className="size-[18px]"
            />
            Continue with Google
          </motion.button>
          <p className="mt-6 text-center text-[13px] text-muted-foreground">or with email</p>
        </motion.div>
      )}

      <motion.form
        ref={scope}
        onSubmit={submit}
        noValidate
        variants={LIST}
        className={cn("grid gap-5", google ? "mt-5" : "mt-8")}
      >
        <motion.div variants={ITEM}>
          <Field
            ref={emailRef}
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            disabled={busy}
            onChange={(v) => {
              setEmail(v);
              if (errors.email || errors.form)
                setErrors((x) => ({ ...x, email: undefined, form: undefined, exists: undefined }));
            }}
            error={errors.email}
            errorExtra={
              errors.exists ? (
                <Link
                  href={`/login${query({ next, topic, plan })}`}
                  className="ml-1.5 font-semibold text-orange-ink underline-offset-4 hover:underline"
                >
                  Log in instead
                </Link>
              ) : null
            }
            autoFocus
          />
        </motion.div>
        <motion.div variants={ITEM}>
          <Field
            ref={passwordRef}
            label="Password"
            type={show ? "text" : "password"}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder={signup ? `At least ${MIN_PASSWORD} characters` : "Your password"}
            value={password}
            disabled={busy}
            onChange={(v) => {
              setPassword(v);
              if (errors.password || errors.form)
                setErrors((x) => ({ ...x, password: undefined, form: undefined }));
            }}
            error={errors.password}
            trailing={
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-pressed={show}
                aria-label={show ? "Hide the password" : "Show the password"}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-sand hover:text-foreground focus-visible:outline-2 focus-visible:outline-orange"
              >
                <SwapText value={show ? "Hide" : "Show"} />
              </button>
            }
          />
        </motion.div>

        <AnimatePresence initial={false}>
          {errors.form && (
            <motion.p
              role="alert"
              className="overflow-hidden text-[14px] text-destructive"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
            >
              {errors.form}
            </motion.p>
          )}
        </AnimatePresence>

        <motion.button
          type="submit"
          disabled={busy}
          variants={ITEM}
          whileTap={{ scale: 0.98 }}
          className="fire mt-1 h-12 w-full rounded-full text-[15.5px] font-semibold transition-[filter,box-shadow] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:cursor-default"
        >
          <SwapText value={button} />
        </motion.button>
      </motion.form>

      <motion.p variants={ITEM} className="mt-8 text-center text-[14.5px] text-muted-foreground">
        {signup ? "Already have an account? " : "New to Strix? "}
        <Link
          href={other}
          className="font-semibold text-orange-ink underline-offset-4 transition-colors hover:underline"
        >
          {signup ? "Log in" : "Create an account"}
        </Link>
      </motion.p>
    </motion.div>
  );
}

interface FieldProps {
  ref: React.Ref<HTMLInputElement>;
  label: string;
  type: string;
  autoComplete: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  error?: string;
  errorExtra?: React.ReactNode;
  trailing?: React.ReactNode;
  autoFocus?: boolean;
}

/** A labelled field: a rounded box whose border and soft ring turn blue while focused (red with an error). */
function Field({
  ref,
  label,
  type,
  autoComplete,
  placeholder,
  value,
  onChange,
  disabled,
  error,
  errorExtra,
  trailing,
  autoFocus,
}: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="none"
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-12 w-full min-w-0 rounded-[14px] border bg-white px-4 text-[15.5px] text-foreground outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/55 disabled:opacity-70",
            trailing && "pr-20",
            error
              ? "border-destructive ring-4 ring-destructive/12"
              : "border-input hover:border-ink/25 focus:border-orange focus:ring-4 focus:ring-orange/15",
          )}
        />
        {trailing}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            className="overflow-hidden text-[13.5px] text-destructive"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <span className="block pt-2">
              {error}
              {errorExtra}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
