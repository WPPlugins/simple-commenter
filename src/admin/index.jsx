// Entry point: mounts the admin app into #simco-app using WordPress's bundled
// React (wp.element). Built by scripts/build-wp-admin.mjs into assets/js/admin.js.

import { cfg } from "./api";
import { FeedbackPage } from "./Feedback";
import { SetupPage } from "./Setup";
import { AccessPage } from "./Access";
import { PeoplePage } from "./People";
import { AccountPage } from "./Account";
import { WidgetPage } from "./Widget";

function App() {
  const ready = cfg.connected && cfg.hasProject && !cfg.tokenDead;
  if (!ready || (cfg.onboardingPending && cfg.page === "feedback")) return <SetupPage />;
  switch (cfg.page) {
    case "widget":
      return <WidgetPage />;
    case "access":
      return <AccessPage />;
    case "people":
      return <PeoplePage />;
    case "account":
      return <AccountPage />;
    default:
      return <FeedbackPage />;
  }
}

const mount = document.getElementById("simco-app");
if (mount) {
  const el = wp.element;
  if (typeof el.createRoot === "function") {
    el.createRoot(mount).render(<App />);
  } else {
    el.render(<App />, mount);
  }
}
