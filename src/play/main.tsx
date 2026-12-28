import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "./app";
import { keepCameFrom } from "../lib/came-from";
import { roomsAt } from "./room/link";

// (On this phone alone, till they make an account: lib/came-from.ts.)
keepCameFrom();

hydrateRoot(
  document.getElementById("play")!,
  <StrictMode>
    <App rooms={roomsAt()} />
  </StrictMode>
);
