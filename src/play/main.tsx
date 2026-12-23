import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "./app";

hydrateRoot(
  document.getElementById("play")!,
  <StrictMode>
    <App />
  </StrictMode>
);
