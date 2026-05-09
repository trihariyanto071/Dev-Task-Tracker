// Provider buttons for the login page. Two stacked, full-width.
// Each invokes a Server Action passed from the parent page.

import { GithubIcon } from "./github-icon";
import { GoogleIcon } from "./google-icon";

export function SignInButtons({
  signInGithub,
  signInGoogle,
}: {
  signInGithub: () => Promise<void>;
  signInGoogle: () => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-2">
      <form action={signInGithub}>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-2/60 px-4 py-2.5 text-sm font-medium text-text hover:bg-surface-2 transition-colors duration-120 ease-out-quart"
        >
          <GithubIcon />
          <span>Continue with GitHub</span>
        </button>
      </form>

      <form action={signInGoogle}>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text hover:bg-surface-2 transition-colors duration-120 ease-out-quart"
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>
      </form>
    </div>
  );
}
