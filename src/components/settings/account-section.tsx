// Account section on Settings page. Read-only profile info + sign-out button.

import { LogOut } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { signOutAction } from "@/lib/auth-actions";

export function AccountSection({
  user,
}: {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    initials: string;
    hue: number;
  };
}) {
  return (
    <section>
      <header className="mb-6 flex items-center gap-3">
        <h2 className="text-base font-semibold text-text">Account</h2>
        <span className="h-px flex-1 bg-border-soft" aria-hidden />
      </header>

      <div className="flex items-center gap-3">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <Avatar initials={user.initials} hue={user.hue} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">
            {user.name ?? "Unknown"}
          </p>
          {user.email && (
            <p className="truncate text-xs text-text-muted">{user.email}</p>
          )}
        </div>
      </div>

      <form action={signOutAction} className="mt-6">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3 py-1.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart"
        >
          <LogOut size={13} />
          <span>Sign out</span>
        </button>
      </form>
    </section>
  );
}
