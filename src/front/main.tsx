import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { kept } from "../play/kept";
import { Page } from "./page";

void kept().then((k) =>
  hydrateRoot(
    document.getElementById("front")!,
    <StrictMode>
      <Page kept={k} />
    </StrictMode>
  )
);
