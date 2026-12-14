"use client";

/**
 * Sign up and log in (docs/decisions/phase-5.md §2). The email and password are typed straight onto the
 * page in big type, like the Make prompt; an orange line grows under the field in use. Errors appear in
 * place under the field they belong to. A topic typed on the landing page rides along (?topic=) into
 * onboarding; a log-in goes back to the page that asked for it (?next=).
 */
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { signIn, signUp } from "@/lib/auth-client";
import { safeNext } from "@/lib/next-path";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { useAuthHeat } from "./auth-frame";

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
  const [errors, setErrors] = useState<Errors>(oauthError ? { form: "Google sign-in didn't finish. Try again." } : {});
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
    if (!reduced && scope.current) void animate(scope.current, { x: [0, -9, 8, -5, 3, 0] }, { duration: 0.38, ease: "easeOut" });
    // After the fields re-enable.
    requestAnimationFrame(() => (found.email ? emailRef : passwordRef).current?.focus());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phase !== "idle") return;
    const mail = email.trim();
    const local: Errors = {};
    if (!mail) local.email = "Enter your email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) local.email = "That doesn't look like an email address.";
    if (!password) local.password = signup ? "Choose a password." : "Enter your password.";
    else if (signup && password.length < MIN_PASSWORD) local.password = `Use at least ${MIN_PASSWORD} characters.`;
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
    if (code.startsWith("USER_ALREADY_EXISTS")) return fail({ email: "This email already has an account.", exists: true });
    if (code === "INVALID_EMAIL") return fail({ email: "That doesn't look like an email address." });
    if (code === "PASSWORD_TOO_SHORT") return fail({ password: `Use at least ${MIN_PASSWORD} characters.` });
    if (code === "PASSWORD_TOO_LONG") return fail({ password: "That password is too long (128 characters at most)." });
    if (code === "INVALID_EMAIL_OR_PASSWORD") return fail({ password: "That email and password don't match." });
    if (error.status === 429) return fail({ form: "Too many tries. Wait a minute, then try again." });
    if (code === "NETWORK" || error.status === 0) return fail({ form: "Can't reach Strix. Check that it's running, then try again." });
    fail({ form: error.message || "That didn't work. Try again." });
  }

  async function withGoogle() {
    setPhase("sending");
    try {
      const res = await signIn.social({
        provider: "google",
        callbackURL: signup ? "/home" : after,
        newUserCallbackURL: onboarding,
        errorCallbackURL: `${signup ? "/signup" : "/login"}${query({ next, topic, plan, error: "google" })}`,
      });
      if (res.error) fail({ form: res.error.message || "Google sign-in didn't start. Try again." });
    } catch {
      fail({ form: "Can't reach Strix. Check that it's running, then try again." });
    }
  }

  const headline = signup ? "Start making videos." : "Welcome back.";
  const busy = phase !== "idle";
  const button = phase === "in" ? "Opening Strix" : phase === "sending" ? (signup ? "Creating your account" : "Logging in") : signup ? "Create account" : "Log in";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-88px)] w-full max-w-[1120px] flex-col justify-center px-6 pt-8 pb-28 sm:px-10">
      <h1 className="display fire-text pb-2 text-[clamp(48px,7.6vw,108px)] leading-[0.95]" aria-label={headline}>
        {headline.split(" ").map((word, i) => (
          <motion.span
            key={`${mode}-${i}`}
            aria-hidden
            className="inline-block pr-[0.22em]"
            initial={{ opacity: 0, y: "0.45em", filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.5, delay: 0.06 + i * 0.07, ease: EASE }}
          >
            {word}
          </motion.span>
        ))}
      </h1>

      {topic && (
        <motion.p
          className="mt-4 max-w-[640px] text-[17px] text-muted-foreground"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25, ease: EASE }}
        >
          {signup ? "Your first video is about " : "Then your video about "}
          <span className="text-foreground">{topic}</span>
        </motion.p>
      )}

      <motion.form
        ref={scope}
        onSubmit={submit}
        noValidate
        className="mt-12 grid w-full max-w-[560px] gap-8"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.2, ease: EASE }}
      >
        <Field
          ref={emailRef}
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          disabled={busy}
          onChange={(v) => {
            setEmail(v);
            if (errors.email || errors.form) setErrors((x) => ({ ...x, email: undefined, form: undefined, exists: undefined }));
          }}
          error={errors.email}
          errorExtra={
            errors.exists ? (
              <Link href={`/login${query({ next, topic, plan })}`} className="ml-1.5 font-medium text-orange-ink underline-offset-4 hover:underline">
                Log in instead
              </Link>
            ) : null
          }
          autoFocus
        />
        <Field
          ref={passwordRef}
          label="Password"
          type={show ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          value={password}
          disabled={busy}
          onChange={(v) => {
            setPassword(v);
            if (errors.password || errors.form) setErrors((x) => ({ ...x, password: undefined, form: undefined }));
          }}
          error={errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-pressed={show}
              aria-label={show ? "Hide the password" : "Show the password"}
              className="mb-2 shrink-0 rounded-md px-2 py-1 text-[14px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-orange"
            >
              <SwapText value={show ? "Hide" : "Show"} />
            </button>
          }
        />

        <AnimatePresence initial={false}>
          {errors.form && (
            <motion.p
              role="alert"
              className="overflow-hidden text-[15px] text-destructive"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
            >
              {errors.form}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center gap-3">
          <motion.button
            type="submit"
            disabled={busy}
            whileTap={{ scale: 0.97 }}
            className="fire h-[52px] min-w-[200px] rounded-full px-8 text-[16px] font-semibold transition-[filter,box-shadow] hover:brightness-110 disabled:cursor-default"
          >
            <SwapText value={button} />
          </motion.button>
          {google && (
            <motion.button
              type="button"
              disabled={busy}
              onClick={withGoogle}
              whileTap={{ scale: 0.97 }}
              className="h-[52px] rounded-full border border-input bg-card px-6 text-[15px] font-medium shadow-card transition-colors hover:border-orange/50 hover:bg-accent disabled:opacity-60"
            >
              Continue with Google
            </motion.button>
          )}
        </div>

        <p className="text-[15px] text-muted-foreground">
          {signup ? "Have an account? " : "New to Strix? "}
          <Link href={other} className="font-medium text-foreground underline decoration-orange/70 decoration-2 underline-offset-[5px] transition-colors hover:decoration-orange">
            {signup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </motion.form>
    </div>
  );
}

interface FieldProps {
  ref: React.Ref<HTMLInputElement>;
  label: string;
  type: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  error?: string;
  errorExtra?: React.ReactNode;
  trailing?: React.ReactNode;
  autoFocus?: boolean;
}

/** One field typed onto the page: a quiet label, big type, and an orange line that grows in while focused (red with an error). */
function Field({ ref, label, type, autoComplete, value, onChange, disabled, error, errorExtra, trailing, autoFocus }: FieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const lit = focused || Boolean(error);
  return (
    <div>
      <label htmlFor={id} className="text-[14px] text-muted-foreground">
        {label}
      </label>
      <div className="relative flex items-end gap-2">
        <input
          ref={ref}
          id={id}
          type={type}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="none"
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="display h-[62px] w-full min-w-0 bg-transparent text-[clamp(24px,2.6vw,32px)] font-semibold text-foreground outline-none placeholder:text-muted-foreground/40 disabled:opacity-70"
        />
        {trailing}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-ink/15" />
        <motion.span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left rounded-full"
          initial={false}
          animate={{
            scaleX: lit ? 1 : 0,
            backgroundColor: error ? "#D42A1E" : "#2350ff",
          }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
        />
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            className={cn("overflow-hidden text-[15px] text-destructive")}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <span className="block pt-2.5">
              {error}
              {errorExtra}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
