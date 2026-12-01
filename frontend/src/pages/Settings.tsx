import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { Link } from "react-router-dom";

import { api } from "../api";
import { useAuth } from "../hooks/useAuth";


// Backend settings contract

interface RestaurantSettings {
  service_due_minutes: number;
  clearing_alert_minutes: number;
  escalate_minutes: number;
  tables_per_waiter: number;
  open_hour: number;
  close_hour: number;
}

type SettingKey = keyof RestaurantSettings;

type SettingsDraft = Record<SettingKey, string>;

type FieldErrors = Partial<Record<SettingKey, string>>;

interface Feedback {
  type: "success" | "error";
  message: string;
}

const settingKeys: SettingKey[] = [
  "service_due_minutes",
  "clearing_alert_minutes",
  "escalate_minutes",
  "tables_per_waiter",
  "open_hour",
  "close_hour",
];

const inputClass =
  "!m-0 !h-11 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 text-sm !text-neutral-900 outline-none transition-colors focus:!border-orange-500 focus:!ring-2 focus:!ring-orange-100 disabled:opacity-60";

const buttonClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm font-medium !text-neutral-700 !shadow-none hover:!bg-neutral-100 disabled:opacity-50";


// Settings validation

function isSettings(
  value: unknown
): value is RestaurantSettings {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const settings =
    value as Record<string, unknown>;

  return settingKeys.every((key) => {
    const current = settings[key];

    return (
      typeof current === "number" &&
      Number.isFinite(current)
    );
  });
}

function toDraft(
  settings: RestaurantSettings
): SettingsDraft {
  return {
    service_due_minutes: String(
      settings.service_due_minutes
    ),

    clearing_alert_minutes: String(
      settings.clearing_alert_minutes
    ),

    escalate_minutes: String(
      settings.escalate_minutes
    ),

    tables_per_waiter: String(
      settings.tables_per_waiter
    ),

    open_hour: String(settings.open_hour),
    close_hour: String(settings.close_hour),
  };
}

function toSettings(
  draft: SettingsDraft
): RestaurantSettings {
  return {
    service_due_minutes: Number(
      draft.service_due_minutes
    ),

    clearing_alert_minutes: Number(
      draft.clearing_alert_minutes
    ),

    escalate_minutes: Number(
      draft.escalate_minutes
    ),

    tables_per_waiter: Number(
      draft.tables_per_waiter
    ),

    open_hour: Number(draft.open_hour),
    close_hour: Number(draft.close_hour),
  };
}

function validateSettings(
  draft: SettingsDraft
): FieldErrors {
  const errors: FieldErrors = {};

  for (const key of settingKeys) {
    if (
      draft[key].trim() === "" ||
      !Number.isFinite(Number(draft[key]))
    ) {
      errors[key] = "Enter a valid number.";
    }
  }

  const values = toSettings(draft);

  const positiveFields: SettingKey[] = [
    "service_due_minutes",
    "clearing_alert_minutes",
    "escalate_minutes",
    "tables_per_waiter",
  ];

  for (const key of positiveFields) {
    if (!errors[key] && values[key] <= 0) {
      errors[key] =
        "Value must be greater than zero.";
    }
  }

  if (
    !errors.open_hour &&
    (
      !Number.isInteger(values.open_hour) ||
      values.open_hour < 0 ||
      values.open_hour > 23
    )
  ) {
    errors.open_hour =
      "Opening hour must be a whole number from 0 to 23.";
  }

  if (
    !errors.close_hour &&
    (
      !Number.isInteger(values.close_hour) ||
      values.close_hour < 1 ||
      values.close_hour > 24
    )
  ) {
    errors.close_hour =
      "Closing hour must be a whole number from 1 to 24.";
  }

  if (
    !errors.open_hour &&
    !errors.close_hour &&
    values.close_hour <= values.open_hour
  ) {
    errors.close_hour =
      "Closing time must be after opening time.";
  }

  return errors;
}

function formatHour(hour: number) {
  if (!Number.isInteger(hour)) {
    return "Invalid hour";
  }

  if (hour === 24) {
    return "12:00 AM (next day)";
  }

  return `${hour % 12 || 12}:00 ${
    hour >= 12 ? "PM" : "AM"
  }`;
}

function formatTime(value: string | null) {
  if (!value) return "Not available";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}


// Settings icons

const icons = {
  restaurant: (
    <>
      <path d="M3 9l2-6h14l2 6" />
      <path d="M3 9v3a3 3 0 0 0 6 0V9" />
      <path d="M9 9v3a3 3 0 0 0 6 0V9" />
      <path d="M15 9v3a3 3 0 0 0 6 0V9" />
      <path d="M5 15v6h14v-6M10 21v-5h4v5" />
    </>
  ),

  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </>
  ),

  users: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  save: (
    <>
      <path d="M4 3h13l4 4v14H3V3h1Z" />
      <path d="M7 3v6h10V3M7 21v-8h10v8" />
    </>
  ),

  refresh: (
    <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),

  shield: (
    <>
      <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),

  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),
};

type IconName = keyof typeof icons;

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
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
      className={`shrink-0 ${className}`}
    >
      {icons[name]}
    </svg>
  );
}


// Reusable settings components

function SettingsPanel({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white">

      <div className="flex items-center gap-3 border-b border-neutral-100 p-4 sm:p-5">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Icon name={icon} />
        </div>

        <div className="min-w-0">

          <h2 className="!m-0 text-base font-semibold text-neutral-900">
            {title}
          </h2>

          <p className="!mb-0 !mt-1 text-xs leading-relaxed text-neutral-500">
            {description}
          </p>

        </div>
      </div>

      <div className="p-4 sm:p-5">
        {children}
      </div>

    </section>
  );
}

function NumberField({
  name,
  label,
  description,
  value,
  unit,
  error,
  disabled,
  onChange,
}: {
  name: SettingKey;
  label: string;
  description: string;
  value: string;
  unit: string;
  error?: string;
  disabled?: boolean;
  onChange: (
    key: SettingKey,
    value: string
  ) => void;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_150px]">

      <div>

        <label
          htmlFor={name}
          className="!m-0 block text-sm font-semibold text-neutral-800"
        >
          {label}
        </label>

        <p
          id={`${name}-description`}
          className="!mb-0 !mt-1.5 text-xs leading-relaxed text-neutral-500"
        >
          {description}
        </p>

      </div>

      <div className="min-w-0">

        <div className="relative">

          <input
            id={name}
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={value}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error
                ? `${name}-description ${name}-error`
                : `${name}-description`
            }
            onChange={(event) =>
              onChange(name, event.target.value)
            }
            className={`${inputClass} !pr-12 ${
              error ? "!border-red-400" : ""
            }`}
          />

          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400">
            {unit}
          </span>

        </div>

        {error && (
          <p
            id={`${name}-error`}
            className="!mb-0 !mt-2 text-xs text-red-600"
          >
            {error}
          </p>
        )}

      </div>

    </div>
  );
}

function HourField({
  name,
  label,
  value,
  error,
  disabled,
  onChange,
}: {
  name: "open_hour" | "close_hour";
  label: string;
  value: string;
  error?: string;
  disabled?: boolean;
  onChange: (
    key: SettingKey,
    value: string
  ) => void;
}) {
  const firstHour =
    name === "open_hour" ? 0 : 1;

  const hours = Array.from(
    { length: 24 },
    (_, index) => index + firstHour
  );

  const currentIsSupported = hours.some(
    (hour) => String(hour) === value
  );

  return (
    <div className="min-w-0 space-y-2">

      <label
        htmlFor={name}
        className="!m-0 block text-sm font-semibold text-neutral-800"
      >
        {label}
      </label>

      <select
        id={name}
        value={value}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${name}-error` : undefined
        }
        onChange={(event) =>
          onChange(name, event.target.value)
        }
        className={`${inputClass} ${
          error ? "!border-red-400" : ""
        }`}
      >
        {!currentIsSupported && (
          <option value={value}>
            Select a valid hour
          </option>
        )}

        {hours.map((hour) => (
          <option
            key={hour}
            value={String(hour)}
          >
            {formatHour(hour)}
          </option>
        ))}

      </select>

      {error && (
        <p
          id={`${name}-error`}
          className="!m-0 text-xs text-red-600"
        >
          {error}
        </p>
      )}

    </div>
  );
}


// Main settings page

export function Settings() {
  const { user, authEnabled } = useAuth();

  const canManage =
    !authEnabled ||
    user?.role === "manager";

  const [savedSettings, setSavedSettings] =
    useState<RestaurantSettings | null>(null);

  const [draft, setDraft] =
    useState<SettingsDraft | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const [fieldErrors, setFieldErrors] =
    useState<FieldErrors>({});

  const [lastFetchedAt, setLastFetchedAt] =
    useState<string | null>(null);

  const [lastSavedAt, setLastSavedAt] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  const [requiresReload, setRequiresReload] =
    useState(false);

  const saveLock = useRef(false);

  const saveController =
    useRef<AbortController | null>(null);


  // Retrieve the current saved settings.

  useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }

    let disposed = false;

    const controller = new AbortController();

    const timeout = window.setTimeout(
      () => controller.abort(),
      15000
    );

    async function loadSettings() {
      setLoading(true);
      setFeedback(null);

      try {
        const response = await api<unknown>(
          "/api/settings",
          { signal: controller.signal }
        );

        if (!isSettings(response)) {
          throw new Error(
            "Invalid settings response from the backend."
          );
        }

        if (disposed) return;

        setSavedSettings(response);
        setDraft(toDraft(response));
        setFieldErrors({});
        setRequiresReload(false);
        setLastFetchedAt(new Date().toISOString());

      } catch (err) {
        if (disposed) return;

        setRequiresReload(true);

        setFeedback({
          type: "error",

          message: controller.signal.aborted
            ? "Settings request timed out. Please retry."
            : err instanceof Error
              ? err.message
              : "Unable to retrieve restaurant settings.",
        });

      } finally {
        window.clearTimeout(timeout);

        if (!disposed) {
          setLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      disposed = true;

      controller.abort();

      window.clearTimeout(timeout);
    };
  }, [reloadKey, canManage]);


  // Cancel unfinished save requests when leaving the page.

  useEffect(() => {
    return () => {
      saveController.current?.abort();
    };
  }, []);


  // Identify unsaved changes.

  const dirty =
    draft !== null &&
    savedSettings !== null &&
    settingKeys.some(
      (key) =>
        draft[key] !==
        String(savedSettings[key])
    );

  const busy = loading || saving;


  // Protect unsaved changes during browser refresh.

  useEffect(() => {
    if (!dirty && !saving) return;

    function preventLeaving(
      event: BeforeUnloadEvent
    ) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      preventLeaving
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        preventLeaving
      );
    };
  }, [dirty, saving]);


  function updateField(
    key: SettingKey,
    value: string
  ) {
    if (busy || requiresReload) return;

    setDraft((previous) =>
      previous
        ? {
            ...previous,
            [key]: value,
          }
        : null
    );

    setFieldErrors((previous) => {
      const next = { ...previous };

      delete next[key];

      if (
        key === "open_hour" ||
        key === "close_hour"
      ) {
        delete next.close_hour;
      }

      return next;
    });

    setFeedback(null);
  }


  // Discard unsaved edits without changing the database.

  function discardChanges() {
    if (!savedSettings || busy) return;

    setDraft(toDraft(savedSettings));
    setFieldErrors({});
    setFeedback(null);
  }


  // Reload settings from the server.

  function reloadSettings() {
    if (busy) return;

    if (
      dirty &&
      !window.confirm(
        "Reload settings and discard unsaved changes?"
      )
    ) {
      return;
    }

    setReloadKey(
      (previous) => previous + 1
    );
  }


  // Save only the fields that have changed.

  async function saveSettings(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canManage ||
      !draft ||
      !savedSettings ||
      !dirty ||
      busy ||
      requiresReload ||
      saveLock.current
    ) {
      return;
    }

    const validation =
      validateSettings(draft);

    setFieldErrors(validation);

    if (Object.keys(validation).length > 0) {
      setFeedback({
        type: "error",
        message:
          "Please correct the highlighted settings before saving.",
      });

      return;
    }

    const values = toSettings(draft);

    const changes: Partial<RestaurantSettings> = {};

    for (const key of settingKeys) {
      if (values[key] !== savedSettings[key]) {
        changes[key] = values[key];
      }
    }

    if (Object.keys(changes).length === 0) {
      setDraft(toDraft(savedSettings));
      return;
    }

    saveLock.current = true;

    setSaving(true);
    setFeedback(null);

    const controller = new AbortController();

    saveController.current = controller;

    const timeout = window.setTimeout(
      () => controller.abort(),
      15000
    );

    try {
      const response = await api<unknown>(
        "/api/settings",
        {
          method: "PUT",
          body: changes,
          signal: controller.signal,
        }
      );

      if (!isSettings(response)) {
        throw new Error(
          "The backend returned an unexpected settings response."
        );
      }

      const confirmed = settingKeys.every(
        (key) =>
          changes[key] === undefined ||
          response[key] === changes[key]
      );

      setSavedSettings(response);
      setDraft(toDraft(response));
      setFieldErrors({});

      const timestamp =
        new Date().toISOString();

      setLastFetchedAt(timestamp);

      if (!confirmed) {
        setFeedback({
          type: "error",

          message:
            "The server returned different values. Review the saved settings.",
        });

        return;
      }

      setLastSavedAt(timestamp);
      setRequiresReload(false);

      setFeedback({
        type: "success",
        message:
          "Restaurant settings saved successfully.",
      });

    } catch (err) {
      // A timed-out save may already have reached the server.
      // Reload before attempting another write.

      setRequiresReload(true);

      setFeedback({
        type: "error",

        message: controller.signal.aborted
          ? "Save request timed out. Reload to verify the stored settings before retrying."
          : `${
              err instanceof Error
                ? err.message
                : "Unable to save settings."
            } Reload settings before retrying.`,
      });

    } finally {
      window.clearTimeout(timeout);

      if (
        saveController.current === controller
      ) {
        saveController.current = null;
      }

      saveLock.current = false;

      setSaving(false);
    }
  }


  // Calculate previews without modifying backend values.

  const preview = draft
    ? toSettings(draft)
    : null;

  const validHours =
    draft !== null &&
    draft.open_hour.trim() !== "" &&
    draft.close_hour.trim() !== "" &&
    preview !== null &&
    Number.isInteger(preview.open_hour) &&
    Number.isInteger(preview.close_hour) &&
    preview.open_hour >= 0 &&
    preview.open_hour <= 23 &&
    preview.close_hour <= 24 &&
    preview.close_hour > preview.open_hour;

  const operatingHours =
    preview && validHours
      ? preview.close_hour - preview.open_hour
      : null;


  if (!canManage) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">

        <h2 className="!m-0 text-lg font-semibold">
          Manager access required
        </h2>

        <p className="!mb-0 !mt-2 text-sm text-neutral-500">
          You do not have permission to modify
          restaurant settings.
        </p>

        <Link
          to="/waiter"
          className="mt-4 inline-block text-sm font-semibold !text-orange-600"
        >
          Return to workspace
        </Link>

      </div>
    );
  }


  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Page header */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="!m-0 text-[11px] font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Administration
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Settings
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Configure operating hours, service rules
            and staffing preferences.
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            disabled={busy}
            onClick={reloadSettings}
            className={buttonClass}
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 ${
                loading ? "animate-spin" : ""
              }`}
            />

            Reload
          </button>

          <button
            type="submit"
            form="restaurant-settings"
            disabled={
              !dirty ||
              busy ||
              requiresReload
            }
            className="!m-0 inline-flex items-center justify-center gap-2 !rounded-xl !border-0 !bg-orange-500 !px-4 !py-3 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50"
          >
            <Icon
              name="save"
              className="h-4 w-4"
            />

            {saving
              ? "Saving..."
              : "Save changes"}
          </button>

        </div>
      </header>


      {/* Current settings status */}

      {feedback && (
        <div
          role={
            feedback.type === "success"
              ? "status"
              : "alert"
          }
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <Icon
            name={
              feedback.type === "success"
                ? "check"
                : "alert"
            }
          />

          <span>{feedback.message}</span>
        </div>
      )}

      {dirty && !saving && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-700"
        >
          You have unsaved changes.
        </div>
      )}


      {/* Loading and unavailable states */}

      {loading && !draft ? (
        <div className="animate-pulse space-y-4">

          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-neutral-200 bg-white p-5"
            >
              <div className="h-5 w-40 rounded bg-neutral-100" />

              <div className="mt-5 h-12 rounded-xl bg-neutral-100" />

              <div className="mt-3 h-12 rounded-xl bg-neutral-100" />
            </div>
          ))}

        </div>
      ) : !draft ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center">

          <Icon
            name="alert"
            className="mx-auto h-9 w-9 text-neutral-400"
          />

          <h2 className="!mb-0 !mt-4 text-lg font-semibold">
            Settings unavailable
          </h2>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Restaurant configuration could not be loaded.
          </p>

          <button
            type="button"
            onClick={reloadSettings}
            className={`${buttonClass} !mt-4`}
          >
            Try again
          </button>

        </div>
      ) : (
        <form
          id="restaurant-settings"
          noValidate
          onSubmit={saveSettings}
          className="!m-0 !w-full !max-w-none !border-0 !bg-transparent !p-0 !shadow-none"
        >

          <div className="grid min-w-0 grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_300px]">

            <div className="min-w-0 space-y-5">


              {/* Restaurant operating hours */}

              <SettingsPanel
                title="Restaurant Operations"
                description="Manage the restaurant operating schedule."
                icon="restaurant"
              >

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <HourField
                    name="open_hour"
                    label="Opening time"
                    value={draft.open_hour}
                    error={fieldErrors.open_hour}
                    disabled={busy || requiresReload}
                    onChange={updateField}
                  />

                  <HourField
                    name="close_hour"
                    label="Closing time"
                    value={draft.close_hour}
                    error={fieldErrors.close_hour}
                    disabled={busy || requiresReload}
                    onChange={updateField}
                  />

                </div>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-orange-50 p-4">

                  <div className="flex items-center gap-3 text-orange-700">

                    <Icon name="clock" />

                    <span className="text-sm font-medium">
                      Daily operating duration
                    </span>

                  </div>

                  <span className="text-lg font-bold text-orange-700">
                    {operatingHours === null
                      ? "—"
                      : `${operatingHours} hrs`}
                  </span>

                </div>

                <p className="!mb-0 !mt-3 text-xs leading-relaxed text-neutral-500">
                  Operating hours are used by historical
                  analytics and staffing forecasts.
                  Overnight schedules are not supported
                  by this form.
                </p>

              </SettingsPanel>


              {/* Service and cleaning alert rules */}

              <SettingsPanel
                title="Service & Alert Rules"
                description="Configure when operational alerts are triggered."
                icon="bell"
              >

                <div className="divide-y divide-neutral-100">

                  <NumberField
                    name="service_due_minutes"
                    label="Service alert threshold"
                    description="Time a table can remain seated without recorded service before an alert is triggered."
                    unit="min"
                    value={draft.service_due_minutes}
                    error={fieldErrors.service_due_minutes}
                    disabled={busy || requiresReload}
                    onChange={updateField}
                  />

                  <NumberField
                    name="clearing_alert_minutes"
                    label="Cleaning alert delay"
                    description="Time a table can remain dirty before a cleaning alert is generated."
                    unit="min"
                    value={draft.clearing_alert_minutes}
                    error={fieldErrors.clearing_alert_minutes}
                    disabled={busy || requiresReload}
                    onChange={updateField}
                  />

                  <NumberField
                    name="escalate_minutes"
                    label="Manager escalation delay"
                    description="Delay before an unanswered service alert is escalated to the manager."
                    unit="min"
                    value={draft.escalate_minutes}
                    error={fieldErrors.escalate_minutes}
                    disabled={busy || requiresReload}
                    onChange={updateField}
                  />

                </div>

                <div className="mt-3 rounded-xl bg-neutral-50 p-4">

                  <p className="!m-0 text-xs leading-relaxed text-neutral-500">
                    These settings control backend operational
                    alert rules. They do not modify AI detection
                    thresholds or trained models.
                  </p>

                </div>

              </SettingsPanel>


              {/* Staffing configuration */}

              <SettingsPanel
                title="Staffing Configuration"
                description="Manage workload preferences for staffing forecasts."
                icon="users"
              >

                <NumberField
                  name="tables_per_waiter"
                  label="Tables per waiter"
                  description="Number of occupied tables used per waiter when calculating recommended staffing."
                  unit="tables"
                  value={draft.tables_per_waiter}
                  error={fieldErrors.tables_per_waiter}
                  disabled={busy || requiresReload}
                  onChange={updateField}
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange-50 p-4">

                  <div>

                    <p className="!m-0 text-sm font-semibold text-orange-700">
                      Staffing Intelligence
                    </p>

                    <p className="!mb-0 !mt-1 text-xs text-orange-600">
                      Review recommendations in Analytics.
                    </p>

                  </div>

                  <Link
                    to="/analytics"
                    className="inline-flex items-center gap-1 text-xs font-semibold !text-orange-700 !no-underline"
                  >
                    View analytics

                    <Icon
                      name="arrow"
                      className="h-4 w-4"
                    />
                  </Link>

                </div>

              </SettingsPanel>


              {/* Save and discard controls */}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4">

                <span className="text-xs text-neutral-500">
                  {dirty
                    ? "Unsaved configuration changes"
                    : "No unsaved changes"}
                </span>

                <div className="flex flex-wrap items-center gap-2">

                  <button
                    type="button"
                    disabled={!dirty || busy}
                    onClick={discardChanges}
                    className={buttonClass}
                  >
                    Discard changes
                  </button>

                  <button
                    type="submit"
                    disabled={
                      !dirty ||
                      busy ||
                      requiresReload
                    }
                    className="!m-0 !rounded-xl !border-0 !bg-orange-500 !px-5 !py-3 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : "Save changes"}
                  </button>

                </div>

              </div>

            </div>


            {/* Settings information sidebar */}

            <aside className="min-w-0 space-y-4">

              <SettingsPanel
                title="Configuration Status"
                description="Current settings information."
                icon="shield"
              >

                <div className="divide-y divide-neutral-100">

                  {[
                    {
                      label: "Account",

                      value:
                        user?.username ??
                        "Unavailable",
                    },
                    {
                      label: "Access",

                      value: authEnabled
                        ? "Manager"
                        : "Development mode",
                    },
                    {
                      label: "Settings status",

                      value: requiresReload
                        ? "Reload required"
                        : busy
                          ? "Updating"
                          : dirty
                            ? "Unsaved changes"
                            : "Loaded",
                    },
                    {
                      label: "Last fetched",

                      value:
                        formatTime(lastFetchedAt),
                    },
                    {
                      label: "Last saved this session",

                      value: lastSavedAt
                        ? formatTime(lastSavedAt)
                        : "Not saved yet",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-start justify-between gap-3 py-3"
                    >

                      <span className="text-xs text-neutral-500">
                        {item.label}
                      </span>

                      <span className="min-w-0 break-words text-right text-xs font-semibold text-neutral-800">
                        {item.value}
                      </span>

                    </div>
                  ))}

                </div>

              </SettingsPanel>


              {/* Related application features */}

              <SettingsPanel
                title="Related Features"
                description="Manage other restaurant operations."
                icon="restaurant"
              >

                <div className="space-y-2">

                  {[
                    {
                      title: "My Profile",
                      path: "/profile",
                    },
                    {
                      title: "Team Management",
                      path: "/team",
                    },
                    {
                      title: "Notifications",
                      path: "/notifications",
                    },
                    {
                      title: "Analytics",
                      path: "/analytics",
                    },
                  ].map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      className="flex items-center justify-between gap-3 rounded-xl border border-neutral-100 p-3 text-sm font-medium !text-neutral-700 !no-underline hover:border-orange-200 hover:bg-orange-50"
                    >
                      {item.title}

                      <Icon
                        name="arrow"
                        className="h-4 w-4 text-neutral-400"
                      />
                    </Link>
                  ))}

                </div>

              </SettingsPanel>


              <div className="rounded-2xl border border-neutral-200 bg-white p-4">

                <div className="flex items-center gap-2 text-orange-600">

                  <Icon name="shield" />

                  <h3 className="!m-0 text-sm font-semibold">
                    Configuration permissions
                  </h3>

                </div>

                <p className="!mb-0 !mt-3 text-xs leading-relaxed text-neutral-500">
                  Restaurant configuration is stored
                  by the backend. Save requests are
                  subject to server-side authorization
                  and validation.
                </p>

              </div>

            </aside>

          </div>

        </form>
      )}


      {/* Page footer */}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-2 text-xs text-neutral-400">

        <span>
          TableSense Restaurant Administration
        </span>

        <Link
          to="/"
          className="!text-orange-600 !no-underline hover:underline"
        >
          Back to Dashboard
        </Link>

      </div>

    </main>
  );
}

export default Settings;