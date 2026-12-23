"use client";

import { useState } from "react";
import { Compass, Info, MessageCircleWarning } from "lucide-react";
import { askTour } from "../tour/store";
import { PushedPage, usePushedPage } from "../ui/page";
import { About } from "../welcome/about";
import { Rows, ValueRow } from "./rows";
import { ReportSheet } from "./sheets";
import { YouPage, type Page } from "./you-page";

/** Help, one row into your page: tell us, the tour (Home plays it), and about us (the page /about is). */
export function HelpPage({ page, onTour }: { page: Page; onTour: () => void }) {
  const [report, setReport] = useState(false);
  const about = usePushedPage("about");
  // Beside the page and not in it: Help shuts as About opens over it, and Back opens it again.
  return (
    <>
      <YouPage page={page} title="Help">
        <Rows data="help">
          <ValueRow data="report" icon={MessageCircleWarning} title="Report a problem" onClick={() => setReport(true)} />
          <ValueRow
            data="tour"
            icon={Compass}
            title="Take the tour"
            onClick={() => {
              askTour();
              onTour();
            }}
          />
          <ValueRow data="about" icon={Info} title="About Game Your Show" onClick={about.show} />
        </Rows>
      </YouPage>
      <PushedPage open={about.open} onClose={about.close} title="About" back="Help">
        <div className="px-4 pb-12 pt-1">
          <About onReport={() => setReport(true)} />
        </div>
      </PushedPage>
      <ReportSheet open={report} onOpenChange={setReport} />
    </>
  );
}
