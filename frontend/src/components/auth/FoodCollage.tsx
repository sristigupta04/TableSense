interface FoodCollageProps {
  className?: string;
  variant?: "login" | "register";
}

export function FoodCollage({
  className = "",
  variant = "login",
}: FoodCollageProps) {
  const isRegister = variant === "register";

  const image = isRegister
    ? "Restaurant%20Design.jpg"
    : "download%20(3).jpg";

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-3xl bg-neutral-900 ${className}`}
    >
      <img
        src={`${import.meta.env.BASE_URL}${image}`}
        alt="Restaurant interior"
        className="absolute inset-0 h-full w-full object-cover object-center"
        fetchPriority="high"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-8 xl:p-10">
        <div className="mb-5 h-1 w-12 rounded-full bg-orange-500" />

        <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">
          Restaurant Intelligence
        </p>

        <h2 className="mt-3 text-3xl font-bold leading-tight text-white xl:text-4xl">
          {isRegister ? (
            <>
              Your restaurant.
              <br />
              Your smarter workspace.
            </>
          ) : (
            <>
              Smarter restaurants.
              <br />
              Better experiences.
            </>
          )}
        </h2>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80">
          {isRegister
            ? "Join your restaurant team and experience intelligent table management."
            : "Monitor tables, manage your team and simplify restaurant operations with TableSense."}
        </p>
      </div>
    </div>
  );
}

export default FoodCollage;