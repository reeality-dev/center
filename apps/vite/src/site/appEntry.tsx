import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./site.css";

export function mountApp() {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  rootEl.style.background = "#f3eee7";
  createRoot(rootEl).render(
    <StrictMode>
      <SiteAboutPage />
    </StrictMode>
  );
}
