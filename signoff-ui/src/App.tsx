import { Link } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { useEffect } from "react";
import { Frame } from "./frame/Frame";
import { href, useRoute, type Route } from "./frame/router";
import { CasePage } from "./case/CasePage";
import { DataPage } from "./pages/DataPage";
import { PoliciesPage } from "./pages/PoliciesPage";
import { RecordsPage } from "./pages/RecordsPage";
import { QueuePage } from "./queue/QueuePage";
import { useStudy } from "./study/study";
import { useMode } from "./theme/mode";

const titles: Record<Route["name"], string> = {
  queue: "Sign-off queue",
  records: "Decision records",
  policies: "Policies",
  data: "About the data",
  case: "Case",
  unknown: "Not found",
};

export function App() {
  const route = useRoute();
  const { mode, shown, toggle } = useMode();

  useEffect(() => {
    const page = route.name === "case" ? `Case ${route.id}` : titles[route.name];
    document.title = `${page} · Countersign`;
  }, [route]);

  return (
    <Theme theme={neutralTheme} mode={mode}>
      <Frame route={route} shown={shown} onToggleMode={toggle}>
        <Screen route={route} />
      </Frame>
    </Theme>
  );
}

function Screen({ route }: { route: Route }) {
  const hideData = useStudy().participantMode;
  switch (route.name) {
    case "queue":
      return <QueuePage />;
    case "records":
      return <RecordsPage />;
    case "policies":
      return <PoliciesPage id={route.id} />;
    case "data":
      // With a participant at the screen the explanation of the data is not reachable, not even by its address.
      return hideData ? <QueuePage /> : <DataPage />;
    case "case":
      return <CasePage id={route.id} view={route.view} />;
    case "unknown":
      return (
        <div className="pg">
          <div className="pg-head">
            <h1 className="pg-head__title">
              <span className="pg-head__words">This address leads nowhere</span>
            </h1>
            <p className="pg-head__lede">
              <Link href={href.queue} hasUnderline>
                Go to the sign-off queue
              </Link>
            </p>
          </div>
        </div>
      );
  }
}
