import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
// Ours come last and sit outside Astryx's layers, so they win without force.
import "./theme/tokens.css";
import "./theme/astryx-map.css";
import "./theme/base.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
