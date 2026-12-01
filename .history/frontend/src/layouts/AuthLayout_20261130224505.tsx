import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { env } from "../config/env";

interface AuthLayoutProps {
  children?: ReactNode;
}

const foodImages = [
  "pasta.jpg",
  "burger.jpg",
  "salad.jpg",
  "pizza.jpg",
  "coffee.jpg",
  "steak.jpg",
  "dessert.jpg",
  "noodles.jpg",
  "sandwich.jpg",
  "sushi.jpg",
  "pancakes.jpg",
  "rice-bowl.jpg",
  "grilled-chicken.jpg",
  "mocktail.jpg",
  "restaurant.jpg",
];

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="auth-layout">
      <section className="auth-layout__content">
        <header className="auth-layout__header">
          <div className="auth-brand">
            <div className="auth-brand__icon">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="2" />
                <rect x="14" y="3" width="7" height="7" rx="2" />
                <rect x="3" y="14" width="7" height="7" rx="2" />
                <rect x="14" y="14" width="7" height="7" rx="2" />
              </svg>
            </div>

            <span className="auth-brand__name">
              {env.APP_NAME}
            </span>
          </div>
        </header>

        <div className="auth-layout__form">
          {children ?? <Outlet />}
        </div>

        <footer className="auth-layout__footer">
          <p>
            © {new Date().getFullYear()} {env.APP_NAME}.
            All rights reserved.
          </p>

          <span>Powered by intelligent restaurant technology.</span>
        </footer>
      </section>

      <aside className="auth-layout__visual" aria-hidden="true">
        <div className="auth-food-grid">
          {foodImages.map((image) => (
            <div className="auth-food-grid__item" key={image}>
              <img
                src={`${import.meta.env.BASE_URL}images/food/${image}`}
                alt=""
                decoding="async"
                draggable={false}
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}

export { AuthLayout };
export type { AuthLayoutProps };