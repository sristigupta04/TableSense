import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { api } from "../../api";
import { useAuth } from "../../hooks/useAuth";

interface ActivityRecord {
  id: number;
  action: string;
  device: string;
  created_at: string;
}

const REQUEST_TIMEOUT = 15000;

const activityLabels: Record<string, string> = {
  LOGIN_SUCCESS: "Signed in",
  LOGIN_FAILED: "Failed sign-in attempt",
  LOGOUT: "Signed out",
  PROFILE_UPDATED: "Profile updated",
  ACCOUNT_CREATED: "Account created",
  SOCIAL_ACCOUNT_LINKED: "Google account connected",
  PASSWORD_CHANGED: "Password changed",
  SESSION_REVOKED: "Session revoked",
  ALL_SESSIONS_REVOKED: "All sessions revoked",
  INVITATION_CREATED: "Staff invitation created",
};

const securityActions = new Set([
  "PASSWORD_CHANGED",
  "SESSION_REVOKED",
  "ALL_SESSIONS_REVOKED",
  "SOCIAL_ACCOUNT_LINKED",
]);

const panelClass =
  "w-full min-w-0 rounded-card border border-neutral-200 bg-white p-4 sm:p-6";

const inputClass = [
  "!m-0 block min-h-[44px] !w-full min-w-0",
  "!rounded-input !border !border-solid",
  "!border-neutral-200 !bg-white",
  "!px-3 !py-2.5 text-base sm:text-sm",
  "!text-heading placeholder:text-neutral-400",
  "outline-none focus:!border-brand-500",
  "focus:ring-2 focus:ring-brand-100",
].join(" ");

const buttonClass = [
  "!m-0 inline-flex min-h-[44px]",
  "items-center justify-center gap-2",
  "!rounded-button !border !border-solid",
  "!border-neutral-200 !bg-white",
  "!px-4 !py-2.5 text-sm font-medium",
  "!text-heading !shadow-none",
  "enabled:hover:!bg-neutral-50",
  "focus-visible:outline focus-visible:outline-2",
  "focus-visible:outline-offset-2",
  "focus-visible:outline-brand-500",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "motion-reduce:transition-none",
].join(" ");

function getActivityLabel(action: string): string {
  if (
    Object.prototype.hasOwnProperty.call(
      activityLabels,
      action
    )
  ) {
    return activityLabels[action];
  }

  const formatted = action
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();

  if (!formatted) {
    return "Account activity";
  }

  return (
    formatted.charAt(0).toUpperCase() +
    formatted.slice(1)
  );
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getTimestamp(value: string): number {
  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp)
    ? timestamp
    : -Infinity;
}

function getActivityStyle(action: string): string {
  switch (action) {
    case "LOGIN_SUCCESS":
      return "bg-green-50 text-green-700";

    case "LOGIN_FAILED":
      return "bg-red-50 text-red-700";

    case "PASSWORD_CHANGED":
    case "SESSION_REVOKED":
    case "ALL_SESSIONS_REVOKED":
      return "bg-amber-50 text-amber-700";

    case "SOCIAL_ACCOUNT_LINKED":
      return "bg-blue-50 text-blue-700";

    default:
      return "bg-neutral-100 text-neutral-600";
  }
}

function getDeviceName(device: string): string {
  const value = device.trim().toLowerCase();

  if (!value) return "Unknown device";

  if (value.includes("android")) return "Android";
  if (value.includes("iphone")) return "iPhone";
  if (value.includes("ipad")) return "iPad";
  if (value.includes("windows")) return "Windows";

  if (
    value.includes("macintosh") ||
    value.includes("mac os")
  ) {
    return "macOS";
  }

  if (value.includes("cros")) return "ChromeOS";
  if (value.includes("linux")) return "Linux";

  return "Unknown device";
}

function getBrowserName(device: string): string {
  const value = device.toLowerCase();

  if (
    value.includes("edg/") ||
    value.includes("edga/") ||
    value.includes("edgios/") ||
    value.includes("edge/")
  ) {
    return "Microsoft Edge";
  }

  if (
    value.includes("opr/") ||
    value.includes("opera")
  ) {
    return "Opera";
  }

  if (value.includes("samsungbrowser")) {
    return "Samsung Internet";
  }

  if (
    value.includes("firefox") ||
    value.includes("fxios")
  ) {
    return "Firefox";
  }

  if (
    value.includes("chrome") ||
    value.includes("crios")
  ) {
    return "Google Chrome";
  }

  if (value.includes("safari")) {
    return "Safari";
  }

  return "Unknown browser";
}

function isActivityRecord(
  value: unknown
): value is ActivityRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Partial<ActivityRecord>;

  return (
    typeof record.id === "number" &&
    Number.isInteger(record.id) &&
    typeof record.action === "string" &&
    record.action.trim().length > 0 &&
    typeof record.device === "string" &&
    typeof record.created_at === "string"
  );
}

function normalizeActivities(
  response: unknown
): ActivityRecord[] {
  if (!Array.isArray(response)) {
    throw new Error(
      "Unable to read account activity."
    );
  }

  const uniqueRecords = new Map<
    number,
    ActivityRecord
  >();

  for (const item of response) {
    if (!isActivityRecord(item)) {
      throw new Error(
        "Unable to read account activity."
      );
    }

    if (!uniqueRecords.has(item.id)) {
      uniqueRecords.set(item.id, item);
    }
  }

  return Array.from(uniqueRecords.values()).sort(
    (first, second) => {
      const firstTime = getTimestamp(
        first.created_at
      );

      const secondTime = getTimestamp(
        second.created_at
      );

      if (firstTime === secondTime) {
        return second.id - first.id;
      }

      return secondTime > firstTime ? 1 : -1;
    }
  );
}

export default function AccountActivity() {
  const { user, authEnabled } = useAuth();

  if (!user) return null;

  if (!authEnabled) {
    return (
      <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">
        <PageHeading />

        <section className={panelClass}>
          <EmptyActivity
            title="Account activity unavailable"
            description="Account history is currently unavailable."
          />
        </section>
      </main>
    );
  }

  // Remount the history when the active account changes.
  return (
    <ActivityHistory
      key={`${user.username}:${user.role}`}
    />
  );
}

function ActivityHistory() {
  const [activities, setActivities] = useState<
    ActivityRecord[]
  >([]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const requestLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    let active = true;
    let timedOut = false;

    requestLock.current = true;

    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT);

    async function loadActivity() {
      setLoading(true);
      setError("");

      try {
        const response = await api<ActivityRecord[]>(
          "/api/account/activity",
          {
            signal: controller.signal,
          }
        );

        if (!active) return;

        if (controller.signal.aborted) {
          if (timedOut) {
            setError(
              "The request timed out. Please try again."
            );
          }

          return;
        }

        const records = normalizeActivities(
          response
        );

        setActivities(records);
        setLastUpdated(new Date().toISOString());
      } catch {
        if (!active) return;

        setError(
          timedOut
            ? "The request timed out. Please try again."
            : "Unable to load account activity. Please try again."
        );
      } finally {
        window.clearTimeout(timeout);

        if (active) {
          requestLock.current = false;
          setLoading(false);
        }
      }
    }

    void loadActivity();

    return () => {
      active = false;

      controller.abort();

      window.clearTimeout(timeout);

      requestLock.current = false;
    };
  }, [refreshVersion]);

  const activityTypes = useMemo(
    () =>
      Array.from(
        new Set(
          activities.map((item) => item.action)
        )
      ).sort((first, second) =>
        getActivityLabel(first).localeCompare(
          getActivityLabel(second)
        )
      ),
    [activities]
  );

  const searchableActivities = useMemo(
    () =>
      activities.map((item) => ({
        record: item,

        content: [
          getActivityLabel(item.action),
          item.action,
          item.device,
          getDeviceName(item.device),
          getBrowserName(item.device),
          formatDate(item.created_at),
          formatTime(item.created_at),
        ]
          .join(" ")
          .toLowerCase(),
      })),
    [activities]
  );

  const filteredActivities = useMemo(() => {
    const query = search.trim().toLowerCase();

    return searchableActivities
      .filter(({ record, content }) => {
        const matchesFilter =
          filter === "all" ||
          record.action === filter;

        return (
          matchesFilter &&
          content.includes(query)
        );
      })
      .map(({ record }) => record);
  }, [
    searchableActivities,
    search,
    filter,
  ]);

  const summary = useMemo(() => {
    let successfulLogins = 0;
    let failedLogins = 0;
    let securityEvents = 0;

    for (const item of activities) {
      if (item.action === "LOGIN_SUCCESS") {
        successfulLogins++;
      }

      if (item.action === "LOGIN_FAILED") {
        failedLogins++;
      }

      if (securityActions.has(item.action)) {
        securityEvents++;
      }
    }

    return {
      total: activities.length,
      successfulLogins,
      failedLogins,
      securityEvents,
    };
  }, [activities]);

  const hasLoaded = lastUpdated !== null;

  const initialLoading =
    loading && !hasLoaded;

  const initialError =
    Boolean(error) && !hasLoaded;

  const hasFilters =
    search.trim().length > 0 ||
    filter !== "all";

  function refreshActivity() {
    if (
      loading ||
      requestLock.current
    ) {
      return;
    }

    requestLock.current = true;

    setLoading(true);
    setError("");

    setRefreshVersion(
      (previous) => previous + 1
    );
  }

  function resetFilters() {
    setSearch("");
    setFilter("all");
  }

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0 sm:space-y-6">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-4">
        <PageHeading />

        <button
          type="button"
          onClick={refreshActivity}
          disabled={loading}
          aria-busy={loading}
          className={`${buttonClass} w-full sm:w-auto`}
        >
          <RefreshIcon spinning={loading} />

          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <section
        aria-label="Account activity summary"
        aria-busy={initialLoading}
        className="
          grid min-w-0
          grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))]
          gap-3 sm:gap-4
        "
      >
        <SummaryCard
          title="Recorded events"
          value={hasLoaded ? summary.total : null}
          action="HISTORY"
        />

        <SummaryCard
          title="Successful sign-ins"
          value={
            hasLoaded
              ? summary.successfulLogins
              : null
          }
          action="LOGIN_SUCCESS"
        />

        <SummaryCard
          title="Failed sign-ins"
          value={
            hasLoaded
              ? summary.failedLogins
              : null
          }
          action="LOGIN_FAILED"
        />

        <SummaryCard
          title="Security events"
          value={
            hasLoaded
              ? summary.securityEvents
              : null
          }
          action="PASSWORD_CHANGED"
        />
      </section>

      <section
        className={panelClass}
        aria-busy={loading}
      >
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="!m-0 break-words text-base font-semibold text-heading sm:text-lg">
              Activity history
            </h2>

            <p className="!mb-0 !mt-1.5 text-sm leading-relaxed text-muted">
              Recent actions associated with your account.
            </p>
          </div>

          {hasLoaded && (
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted">
              {activities.length}{" "}
              {activities.length === 1
                ? "event"
                : "events"}
            </span>
          )}
        </div>

        {error && hasLoaded && (
          <div
            role="alert"
            className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-100 bg-amber-50 p-3"
          >
            <p className="!m-0 min-w-0 flex-1 break-words text-xs leading-relaxed text-amber-800">
              Refresh failed. Showing previously received
              account activity.
            </p>

            <button
              type="button"
              onClick={refreshActivity}
              disabled={loading}
              className={buttonClass}
            >
              Retry
            </button>
          </div>
        )}

        {hasLoaded && (
          <div className="mt-5 flex min-w-0 flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-[1_1_220px]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
              >
                <SearchIcon />
              </span>

              <input
                type="search"
                aria-label="Search account activity"
                placeholder="Search activity or device..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                className={`${inputClass} !pl-10`}
              />
            </div>

            <div className="min-w-0 flex-[1_1_180px] sm:max-w-[240px]">
              <select
                aria-label="Filter activity type"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value)
                }
                className={inputClass}
              >
                <option value="all">
                  All activity
                </option>

                {filter !== "all" &&
                  !activityTypes.includes(filter) && (
                    <option value={filter}>
                      {getActivityLabel(filter)}
                    </option>
                  )}

                {activityTypes.map((action) => (
                  <option
                    key={action}
                    value={action}
                  >
                    {getActivityLabel(action)}
                  </option>
                ))}
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={`${buttonClass} w-full sm:w-auto`}
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        <div className="mt-5 min-w-0 overflow-hidden rounded-xl border border-neutral-200">
          {initialLoading ? (
            <ActivityLoading />
          ) : initialError ? (
            <ActivityError
              message={error}
              onRetry={refreshActivity}
            />
          ) : filteredActivities.length === 0 ? (
            <EmptyActivity
              title={
                activities.length === 0
                  ? "No account activity"
                  : "No matching activity"
              }
              description={
                activities.length === 0
                  ? "No account activity has been recorded yet."
                  : "Try changing your search or filters."
              }
              onReset={
                hasFilters
                  ? resetFilters
                  : undefined
              }
            />
          ) : (
            <ActivityList
              activities={filteredActivities}
            />
          )}
        </div>

        {hasLoaded && (
          <footer className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
            <p className="!m-0 text-xs leading-relaxed tabular-nums text-muted">
              Showing {filteredActivities.length} of{" "}
              {activities.length} events
            </p>

            {lastUpdated && (
              <p className="!m-0 break-words text-xs text-muted">
                Last refreshed:{" "}
                {formatDate(lastUpdated)},{" "}
                {formatTime(lastUpdated)}
              </p>
            )}
          </footer>
        )}
      </section>

      <p className="!m-0 text-center text-xs leading-relaxed text-muted">
        Dates and times are displayed in your local
        timezone. Counts reflect the activity records
        currently available.
      </p>
    </main>
  );
}

function PageHeading() {
  return (
    <div className="min-w-0 flex-1">
      <h1 className="!m-0 break-words text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
        Account Activity
      </h1>

      <p className="!mb-0 !mt-2 text-sm leading-relaxed text-muted">
        Review your sign-ins and account security activity.
      </p>
    </div>
  );
}

interface SummaryCardProps {
  title: string;
  value: number | null;
  action: string;
}

function SummaryCard({
  title,
  value,
  action,
}: SummaryCardProps) {
  return (
    <article className="flex h-full min-w-0 flex-col rounded-card border border-neutral-200 bg-white p-4 shadow-card sm:p-5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <p className="!m-0 min-w-0 break-words text-xs font-medium leading-relaxed text-muted sm:text-sm">
          {title}
        </p>

        <div
          aria-hidden="true"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${getActivityStyle(
            action
          )}`}
        >
          <ActivityIcon action={action} />
        </div>
      </div>

      <p className="!mb-0 !mt-3 break-words text-2xl font-semibold tabular-nums tracking-tight text-heading sm:text-3xl">
        {value === null
          ? "—"
          : value.toLocaleString("en-IN")}
      </p>
    </article>
  );
}

function ActivityList({
  activities,
}: {
  activities: ActivityRecord[];
}) {
  return (
    <>
      {/* Mobile-friendly activity records. */}
      <ul
        aria-label="Account activity history"
        className="!m-0 list-none divide-y divide-neutral-100 !p-0 lg:hidden"
      >
        {activities.map((item) => (
          <li
            key={item.id}
            className="min-w-0 p-4"
          >
            <div className="flex min-w-0 items-start gap-3">
              <ActivityAvatar
                action={item.action}
              />

              <div className="min-w-0 flex-1">
                <p className="!m-0 break-words text-sm font-medium leading-snug text-heading">
                  {getActivityLabel(
                    item.action
                  )}
                </p>

                <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span>
                    {getDeviceName(item.device)}
                  </span>

                  <span aria-hidden="true">
                    ·
                  </span>

                  <span>
                    {getBrowserName(item.device)}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted">
                  <span>
                    {formatDate(item.created_at)}
                  </span>

                  <span aria-hidden="true">
                    ·
                  </span>

                  <span>
                    {formatTime(item.created_at)}
                  </span>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Detailed table for larger screens. */}
      <div className="hidden w-full min-w-0 overflow-x-auto lg:block">
        <table
          aria-label="Account activity history"
          className="!m-0 w-full min-w-[580px] border-collapse text-left"
        >
          <thead className="bg-neutral-50">
            <tr>
              {[
                "Activity",
                "Device / Browser",
                "Date",
                "Time",
              ].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 text-xs font-medium text-muted xl:px-5"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-neutral-100">
            {activities.map((item) => (
              <tr
                key={item.id}
                className="hover:bg-neutral-50"
              >
                <td className="px-4 py-3.5 xl:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <ActivityAvatar
                      action={item.action}
                    />

                    <span className="break-words text-sm font-medium leading-snug text-heading">
                      {getActivityLabel(
                        item.action
                      )}
                    </span>
                  </div>
                </td>

                <td className="px-4 py-3.5 xl:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-muted"
                    >
                      <DeviceIcon />
                    </span>

                    <div className="min-w-0">
                      <p className="!m-0 break-words text-sm font-medium text-heading">
                        {getDeviceName(
                          item.device
                        )}
                      </p>

                      <p className="!mb-0 !mt-1 break-words text-xs text-muted">
                        {getBrowserName(
                          item.device
                        )}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 text-sm tabular-nums text-muted xl:px-5">
                  {formatDate(item.created_at)}
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 text-sm tabular-nums text-muted xl:px-5">
                  {formatTime(item.created_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ActivityAvatar({
  action,
}: {
  action: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${getActivityStyle(
        action
      )}`}
    >
      <ActivityIcon action={action} />
    </div>
  );
}

function ActivityLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[200px] min-w-0 flex-col items-center justify-center gap-3 px-4 py-8"
    >
      <span
        aria-hidden="true"
        className="h-7 w-7 shrink-0 animate-spin rounded-full border-[3px] border-solid border-brand-100 border-t-brand-500 motion-reduce:animate-none"
      />

      <p className="!m-0 text-center text-sm text-muted">
        Loading account activity...
      </p>
    </div>
  );
}

function EmptyActivity({
  title,
  description,
  onReset,
}: {
  title: string;
  description: string;
  onReset?: () => void;
}) {
  return (
    <div className="flex min-h-[200px] min-w-0 flex-col items-center justify-center gap-3 px-4 py-8 text-center sm:py-10">
      <div
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-muted"
      >
        <ActivityIcon action="HISTORY" />
      </div>

      <h3 className="!m-0 break-words text-base font-semibold text-heading">
        {title}
      </h3>

      <p className="!m-0 max-w-sm break-words text-sm leading-relaxed text-muted">
        {description}
      </p>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className={`${buttonClass} mt-1`}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

function ActivityError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-[220px] min-w-0 flex-col items-center justify-center gap-3 px-4 py-8 text-center">
      <div
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"
      >
        <ActivityIcon action="ERROR" />
      </div>

      <div role="alert">
        <h3 className="!m-0 text-base font-semibold text-heading">
          Unable to load activity
        </h3>

        <p className="!mb-0 !mt-2 max-w-sm break-words text-sm leading-relaxed text-muted">
          {message}
        </p>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className={`${buttonClass} mt-2`}
      >
        Try again
      </button>
    </div>
  );
}

function ActivityIcon({
  action,
}: {
  action: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
    >
      {action === "LOGIN_SUCCESS" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      ) : action === "LOGIN_FAILED" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 9 6 6m0-6-6 6" />
        </>
      ) : action === "LOGOUT" ? (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5M21 12H9" />
        </>
      ) : action === "SOCIAL_ACCOUNT_LINKED" ? (
        <>
          <path d="m10 13 4-4" />
          <path d="M8 16H6a4 4 0 0 1 0-8h4" />
          <path d="M14 8h4a4 4 0 0 1 0 8h-4" />
        </>
      ) : securityActions.has(action) ? (
        <>
          <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      ) : action === "ERROR" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6M12 17h.01" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
    </svg>
  );
}

function RefreshIcon({
  spinning = false,
}: {
  spinning?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 ${
        spinning
          ? "animate-spin motion-reduce:animate-none"
          : ""
      }`}
    >
      <path d="M20 11a8 8 0 1 0-2 6" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function DeviceIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
    >
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M12 17v4M8 21h8" />
    </svg>
  );
}