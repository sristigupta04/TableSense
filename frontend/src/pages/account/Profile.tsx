import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { getDefaultRoute } from "../../config/navigation";

function ProfileField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <p className="!m-0 text-xs font-medium text-neutral-500">
        {label}
      </p>

      <div className="min-h-[44px] break-words rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-medium text-neutral-900">
        {value}
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, authEnabled, ready } = useAuth();

  if (!ready) {
    return (
      <div className="p-10 text-center text-sm text-neutral-500">
        Loading your profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-10 text-center">
        <p>Account information unavailable.</p>
        <Link to="/login">Return to login</Link>
      </div>
    );
  }

  const initials =
    user.username.charAt(0).toUpperCase() || "?";

  const roleLabel =
    user.role === "manager"
      ? "Restaurant Manager"
      : "Restaurant Waiter";

  return (
    <main className="!m-0 mx-auto w-full min-w-0 !max-w-none space-y-6 !p-0">
      <header>
        <p className="!m-0 text-xs font-semibold uppercase tracking-wider text-orange-600">
          Account
        </p>

        <h1 className="!mb-0 !mt-2 text-3xl font-bold">
          My Profile
        </h1>

        <p className="!mb-0 !mt-2 text-sm text-neutral-500">
          View your current account information.
        </p>
      </header>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div className="h-28 bg-gradient-to-r from-orange-500 to-orange-300" />

        <div className="px-6 pb-6">
          <div className="-mt-10 flex flex-wrap items-end gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-white bg-orange-100 text-3xl font-bold text-orange-700">
              {initials}
            </div>

            <div className="min-w-0 pb-2">
              <h2 className="!m-0 break-words text-xl font-semibold">
                {user.username}
              </h2>

              <p className="!mb-0 !mt-1 text-sm text-neutral-500">
                {roleLabel}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold capitalize text-orange-700">
              {user.role}
            </span>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-6">
        <h2 className="!m-0 text-lg font-semibold">
          Account information
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <ProfileField
            label="Username"
            value={user.username}
          />

          <ProfileField
            label="Account role"
            value={roleLabel}
          />

          <ProfileField
            label="Application"
            value="TableSense"
          />

          <ProfileField
            label="Authentication mode"
            value={
              authEnabled
                ? "Authentication enabled"
                : "Development mode"
            }
          />
        </div>

        <p className="!mb-0 !mt-5 text-xs text-neutral-500">
          Account information is supplied by the authentication
          provider. Role permissions cannot be edited here.
        </p>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-6">
        <div>
          <h2 className="!m-0 font-semibold">
            Your workspace
          </h2>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Return to your restaurant dashboard.
          </p>
        </div>

        <Link
          to={getDefaultRoute(user.role)}
          className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold !text-white !no-underline"
        >
          Open Dashboard
        </Link>
      </section>
    </main>
  );
}