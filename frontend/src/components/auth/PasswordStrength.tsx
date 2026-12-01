interface PasswordStrengthProps {
  password: string;
  className?: string;
}

const strengthLevels = [
  { label: "Very weak", color: "text-red-600", bar: "bg-red-500" },
  { label: "Weak", color: "text-orange-600", bar: "bg-orange-500" },
  { label: "Fair", color: "text-yellow-700", bar: "bg-yellow-500" },
  { label: "Strong", color: "text-green-600", bar: "bg-green-500" },
  { label: "Very strong", color: "text-green-700", bar: "bg-green-600" },
];

function PasswordStrength({
  password,
  className = "",
}: PasswordStrengthProps) {
  if (!password) return null;

  const requirements = [
    {
      label: "At least 8 characters",
      met: password.length >= 8,
    },
    {
      label: "One uppercase letter",
      met: /[A-Z]/.test(password),
    },
    {
      label: "One lowercase letter",
      met: /[a-z]/.test(password),
    },
    {
      label: "One number",
      met: /[0-9]/.test(password),
    },
    {
      label: "One special character",
      met: /[^a-zA-Z0-9\s]/.test(password),
    },
  ];

  const metCount = requirements.filter(
    (requirement) => requirement.met
  ).length;

  // Short passwords should never receive a strong rating.
  const score =
    password.length < 8
      ? Math.min(metCount, 2)
      : metCount;

  const strength = strengthLevels[Math.max(0, score - 1)];

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">
          Password strength
        </span>

        <span
          aria-live="polite"
          className={`text-xs font-semibold ${strength.color}`}
        >
          {strength.label}
        </span>
      </div>

      <div
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={score}
        aria-valuetext={strength.label}
        className="grid grid-cols-5 gap-1.5"
      >
        {strengthLevels.map((level, index) => (
          <span
            key={level.label}
            className={`
              h-1.5 rounded-full
              transition-colors duration-200
              motion-reduce:transition-none
              ${index < score ? strength.bar : "bg-neutral-200"}
            `}
          />
        ))}
      </div>

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {requirements.map(({ label, met }) => (
          <li
            key={label}
            className={`
              flex items-center gap-2 text-xs leading-relaxed
              ${met ? "text-green-700" : "text-muted"}
            `}
          >
            <span
              aria-hidden="true"
              className="flex h-4 w-4 shrink-0 items-center justify-center"
            >
              {met ? (
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              ) : (
                <span className="h-2 w-2 rounded-full border border-solid border-neutral-400" />
              )}
            </span>

            {label}

            <span className="sr-only">
              {met ? " — Met" : " — Not met"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PasswordStrength;
export { PasswordStrength };
export type { PasswordStrengthProps };