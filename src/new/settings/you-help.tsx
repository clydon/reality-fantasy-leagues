"use client";

import { useState } from "react";
import { Compass, Info, MessageCircleWarning } from "lucide-react";
import { askTour } from "../tour/store";
import { CreditsSheet } from "./credits";
import { Rows, ValueRow } from "./rows";
import { ReportSheet } from "./sheets";
import { YouPage, type Page } from "./you-page";

/** Help, one row into your page: tell us, the tour (Home plays it), and where the art and data come from. */
export function HelpPage({ page, onTour }: { page: Page; onTour: () => void }) {
  const [sheet, setSheet] = useState<"report" | "credits" | null>(null);
  return (
    <YouPage page={page} title="Help">
      <Rows data="help">
        <ValueRow data="report" icon={MessageCircleWarning} title="Report a problem" onClick={() => setSheet("report")} />
        <ValueRow
          data="tour"
          icon={Compass}
          title="Take the tour"
          onClick={() => {
            askTour();
            onTour();
          }}
        />
        <ValueRow data="credits" icon={Info} title="Where the art and data come from" onClick={() => setSheet("credits")} />
      </Rows>
      <ReportSheet open={sheet === "report"} onOpenChange={(o) => !o && setSheet(null)} />
      <CreditsSheet open={sheet === "credits"} onOpenChange={(o) => !o && setSheet(null)} onReport={() => setSheet("report")} />
    </YouPage>
  );
}
