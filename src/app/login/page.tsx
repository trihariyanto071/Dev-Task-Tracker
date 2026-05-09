// Login page. Brand mark + 1-line sub + 2 provider buttons. Theme-aware via
// the inline script in root layout. Server component; sign-in uses a small
// Server Action that calls Auth.js's signIn().

import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { SignInButtons } from "@/components/auth/sign-in-buttons";

const ERROR_COPY: Record<string, string> = {
  AccessDenied: "Sign-in was cancelled.",
  Configuration: "Auth is misconfigured. Check the server env.",
  Default: "Couldn't sign in. Try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; rejected?: string }>;
}) {
  const sp = await searchParams;
  const session = await auth();

  // Already signed in → bounce to next or root (root resolves to active
  // project's board, or /settings#projects if no project exists).
  // sp.next is a runtime query param so we can't type it as a static Route;
  // cast through `as never` to satisfy typedRoutes (Next.js issue #58606).
  if (session?.user) {
    redirect((sp.next ?? "/") as never);
  }

  let errorMessage: string | null = null;
  if (sp.error === "NotAllowed") {
    const email = sp.rejected ? decodeURIComponent(sp.rejected) : null;
    errorMessage = email && email !== "no-email-returned"
      ? `${email} isn't on the team allowlist. Add it to AUTH_ALLOWED_EMAILS in .env, then restart the server.`
      : "Sign-in didn't return an email (check GitHub privacy settings: github.com/settings/emails).";
  } else if (sp.error) {
    errorMessage = ERROR_COPY[sp.error] ?? ERROR_COPY.Default;
  }

  // Server actions: each provider has its own bound to a button below.
  async function signInGithub() {
    "use server";
    await signIn("github", { redirectTo: sp.next ?? "/board" });
  }
  async function signInGoogle() {
    "use server";
    await signIn("google", { redirectTo: sp.next ?? "/board" });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
      <section className="w-full max-w-[360px] rounded-lg border border-border bg-surface p-6">
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center gap-2">
          <Logo />
          <h1 className="text-2xl font-semibold tracking-tight text-text">DevTrack</h1>
        </div>

        <p className="mb-6 text-center text-sm text-text-muted">
          Sign in to your team&apos;s tracker.
        </p>

        {errorMessage && (
          <p className="mb-4 rounded border border-priority-high/40 bg-priority-high/5 px-3 py-2 text-center text-xs text-text">
            {errorMessage}
          </p>
        )}

        <SignInButtons signInGithub={signInGithub} signInGoogle={signInGoogle} />

        <p className="mt-6 text-center text-2xs text-text-faint">
          Internal use only.
        </p>
      </section>
    </main>
  );
}

function Logo() {
  return (
    <span
      className="inline-flex h-9 w-9 items-center justify-center rounded-md"
      style={{ background: "var(--accent-soft)" }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
        <path
          d="M12 2 L22 12 L12 22 L2 12 Z"
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
