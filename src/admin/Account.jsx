// Account: connection, plan summary, bound project, owner verification, disconnect.

const { useState, useEffect, useRef } = wp.element;
import { api, cfg, openDashboard, openUpgrade } from "./api";
import { Button, SettingsSection, Icon, Notice, cx, formatDate } from "./ui";
import { Frame } from "./Frame";

export function AccountPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [ownerVerified, setOwnerVerified] = useState(!!cfg.wpUser.ownerVerified);
  const [verifying, setVerifying] = useState(false);
  const [disconnectAsk, setDisconnectAsk] = useState(false);
  const pollRef = useRef(null);
  const account = cfg.account || {};
  const trial = cfg.trial || {};
  const project = cfg.project || {};
  const usage = account.usage || {};
  const emailMismatch = account.email && cfg.wpUser.email && account.email.toLowerCase() !== cfg.wpUser.email.toLowerCase();
  const showOwnerVerify = cfg.isAdmin && emailMismatch && !ownerVerified;

  useEffect(() => () => clearInterval(pollRef.current), []);

  const plan = account.plan || {};
  // Tier keys look like "unlimited_2026" or "pro_paid"; show a clean name when the API gave none
  const tierName = String(account.tier || "").replace(/_?\d{4}$/, "").replace(/_paid$/, "").replace(/_/g, " ");
  const planLabel = trial.is_trial ? "Trial" : plan.displayName || (tierName ? tierName[0].toUpperCase() + tierName.slice(1) : "Plan");
  const planLine = trial.is_trial
    ? trial.expired
      ? "Ended"
      : `${trial.days_remaining} ${trial.days_remaining === 1 ? "day" : "days"} left, then pick a plan`
    : "Billing and invoices live on the dashboard";
  const seats = usage.memberLimit ? `${(usage.members || 0) + 1} of ${usage.memberLimit} seats` : usage.members != null ? `${usage.members + 1} seats in use` : "";

  const startVerify = async () => {
    setVerifying(true);
    setError("");
    const win = window.open("", "_blank");
    try {
      const d = await api("start_owner_verify");
      if (!d || !d.verifyUrl) throw new Error("Could not start verification");
      if (win) win.location.href = d.verifyUrl;
      let attempts = 0;
      pollRef.current = setInterval(async () => {
        attempts += 1;
        if (attempts > 60) {
          clearInterval(pollRef.current);
          setVerifying(false);
          setError("Verification timed out. Try again when you have confirmed on simplecommenter.com.");
          return;
        }
        try {
          const r = await api("check_owner_verify", { code: d.code });
          if (r && r.confirmed) {
            clearInterval(pollRef.current);
            setVerifying(false);
            setOwnerVerified(true);
          }
        } catch (e) {
          // keep polling
        }
      }, 3000);
    } catch (e) {
      if (win) win.close();
      setVerifying(false);
      setError(e.message);
    }
  };

  const changeProject = async () => {
    setBusy("project");
    try {
      await api("select_domain", { domainId: "", projectId: "" });
      window.location.href = cfg.pageUrls.setup;
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    try {
      await api("disconnect");
      window.location.href = cfg.pageUrls.setup;
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  };

  const openBilling = () => openUpgrade().catch((e) => setError(e.message));

  return (
    <Frame cfg={cfg} title="Account">
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      <div className="sc-settings">
        <SettingsSection title="Connection" description="The Simple Commenter account this site talks to.">
          <div className="sc-stack">
            <div className="sc-grid2 sc-small">
              <div><div className="sc-muted sc-tiny">Account</div><div>{account.email || "—"}</div></div>
              <div><div className="sc-muted sc-tiny">Company</div><div>{account.company || "—"}</div></div>
              <div><div className="sc-muted sc-tiny">Signed in as</div><div>{cfg.wpUser.email}</div></div>
              <div><div className="sc-muted sc-tiny">Last user sync</div><div>{cfg.sync.lastSyncAt ? formatDate(cfg.sync.lastSyncAt) : "Not yet"}</div></div>
            </div>
            <div className="sc-row">
              <Button iconRight="external" loading={busy === "dash"} onClick={async () => { setBusy("dash"); try { await openDashboard(); } catch (e) { setError(e.message); } setBusy(""); }}>Open dashboard</Button>
              {showOwnerVerify && <Button variant="outline" loading={verifying} onClick={startVerify}>Sign in as account owner</Button>}
              {ownerVerified && emailMismatch && <span className="sc-badge sc-badge-green sc-badge-md"><Icon name="check" size={12} stroke={2.5} />Verified owner</span>}
            </div>
            {showOwnerVerify && (
              <div className="sc-muted sc-tiny">Your WordPress email ({cfg.wpUser.email}) differs from the account email. Verify once to manage billing from here.</div>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Plan" description="Billing and seats live on the dashboard. This is a summary.">
          <div className="sc-planrow">
            <span className={cx("sc-badge sc-badge-md", trial.is_trial ? "sc-badge-amber" : "sc-badge-green")}>{planLabel}</span>
            <span className="sc-small">{planLine}</span>
            {seats && <span className="sc-small">{seats}</span>}
            <div className="sc-planrow-action"><Button variant="outline" size="sm" onClick={openBilling}>{trial.is_trial ? "See plans" : "Manage billing"}</Button></div>
          </div>
        </SettingsSection>

        <SettingsSection title="This site" description="The project that receives feedback from this WordPress site.">
          <div className="sc-row">
            <span className="sc-projectchip sc-projectchip-gray">
              <span className="sc-dot" style={{ background: project.active === false ? "#9E9E9E" : "#22C55E" }} />
              <span className="sc-strong">{project.name}</span>
              <span className="sc-mono sc-muted">{project.domain}</span>
            </span>
            <Button variant="outline" size="sm" loading={busy === "project"} onClick={changeProject}>Change project</Button>
          </div>
        </SettingsSection>

        {cfg.isAdmin && (
          <SettingsSection title="Disconnect" description="Stops the widget on this site. Your project and its feedback stay on the dashboard.">
            <div className="sc-stack-sm sc-stack-start">
              <a onClick={() => setDisconnectAsk(!disconnectAsk)} className="sc-danger-link">Disconnect this site</a>
              {disconnectAsk && (
                <div className="sc-confirm sc-confirm-danger">
                  <span>The widget disappears from {cfg.site.host} right away and the menu badge stops. Reconnect any time with the same account.</span>
                  <div className="sc-row">
                    <Button size="sm" variant="red" loading={busy === "disconnect"} onClick={disconnect}>Disconnect</Button>
                    <Button size="sm" variant="outline" onClick={() => setDisconnectAsk(false)}>Keep</Button>
                  </div>
                </div>
              )}
            </div>
          </SettingsSection>
        )}
      </div>
    </Frame>
  );
}
