import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "./app";
import { roomsAt } from "./room/link";

hydrateRoot(
  document.getElementById("play")!,
  <StrictMode>
    <App rooms={roomsAt()} />
  </StrictMode>
);
