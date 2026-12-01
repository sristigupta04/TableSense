import { useId } from "react";

interface PasswordStrengthProps {
  password: string;
  className?: string;
}

const strengthLevels = [
  { label: "Very weak", color: "#dc2626" },
  { label: "Weak", color: "#f97316" },
  { label: "Fair", color: "#eab308" },
  { label: "Strong", color: "#22c55e" },
  { label: "Very strong", color: "#16a34a" },
];

export default function PasswordStrength({
  password,
  className = "",
}: PasswordStrengthProps) {
  const strengthId = useId();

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
      met: /[^A-Za-z0-9\s]/.test(password),
    },
  ];

  const score = requirements.filter((item) => item.met).length;

  const level = strengthLevels[
    Math.max(0, score - 1)
  ];

  if (!password) return null;

  return (
    <div className={`password-strength ${className}`.trim()}>
      <div className="password-strength__header">
        <span>Password strength</span>

        <span
          id={strengthId}
          className="password-strength__label"
          style={{ color: level.color }}
          aria-live="polite"
        >
          {level.label}
        </span>
      </div>

      <div
        className="password-strength__meter"
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={score}
        aria-valuetext={level.label}
      >
        {strengthLevels.map((_, index) => (
          <span
            key={index}
            className="password-strength__segment"
            style={{
              backgroundColor:
                index < score ? level.color : "#e5e5e5",
            }}
          />
        ))}
      </div>

      <ul className="password-strength__requirements">
        {requirements.map((requirement) => (
          <li
            key={requirement.label}
            className={
              requirement.met
                ? "password-strength__requirement is-met"
                : "password-strength__requirement"
            }
          >
            <span aria-hidden="true">
              {requirement.met ? "✓" : "○"}
            </span>

            <span>{requirement.label}</span>

            <span className="password-strength__status">
              {requirement.met ? " — Met" : " — Not met"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { PasswordStrength };
export type { PasswordStrengthProps };