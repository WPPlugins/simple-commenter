// Setup: connect (sign in / create account), choose project, and the
// post-registration wizard. Each step reloads the page when it changes
// what WordPress should render (menu items depend on connection state).

const { useState, useEffect, useRef } = wp.element;
import { api, cfg, openDashboard } from "./api";
import { Button, Icon, GoogleIcon, Input, Field, Segmented, ChoiceCard, Toggle, Notice, Card, cx, appendQuery, useSave, SaveChip } from "./ui";
import { VISIBILITY_OPTIONS, visibilityPreview } from "./Access";

export function SetupPage() {
  const [step, setStep] = useState(() => {
    if (!cfg.connected) return "connect";
    if (!cfg.hasProject) return "project";
    if (cfg.onboardingPending) return "wizard";
    return "project";
  });

  // Google OAuth returns to this page with ?token=&account=
  const [booting, setBooting] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return !!(p.get("token") && p.get("account"));
  });
  useEffect(() => {
    if (!booting) return;
    const p = new URLSearchParams(window.location.search);
    const registered = p.get("action") === "register" || p.get("registered") === "1";
    api("save_google_auth", { token: p.get("token"), account: p.get("account"), registered: registered ? "true" : "false" })
      .then(() => {
        window.location.href = cfg.pageUrls.setup;
      })
      .catch(() => setBooting(false));
  }, [booting]);

  if (booting) {
    return (
      <div className="sc-setup">
        <div className="sc-boot"><span className="sc-spinner" /> Finishing sign in…</div>
      </div>
    );
  }

  return (
    <div className="sc-setup">
      {step === "connect" && <Connect />}
      {step === "project" && <ChooseProject />}
      {step === "wizard" && <Wizard />}
    </div>
  );
}

// ---------------------------------------------------------------- connect
function Connect() {
  const [tab, setTab] = useState("signin");
  const [method, setMethod] = useState("code");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState(cfg.site.name || "");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const cellRefs = useRef([]);
  const isCreate = tab === "create";

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const reset = () => {
    setCodeSent(false);
    setCode(["", "", "", "", "", ""]);
    setError("");
  };

  const sendCode = async () => {
    setError("");
    if (!email.trim()) return setError("Enter your email first.");
    if (isCreate && !company.trim()) return setError("Give the account a company or site name.");
    setBusy(true);
    try {
      await api(isCreate ? "send_register_code" : "send_login_code", { email: email.trim() });
      setCodeSent(true);
      setResendIn(45);
      setTimeout(() => cellRefs.current[0] && cellRefs.current[0].focus(), 50);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = async () => {
    setError("");
    if (!email.trim() || !password) return setError("Email and password are required.");
    setBusy(true);
    try {
      if (isCreate) await api("register", { email: email.trim(), password, company: company.trim() });
      else await api("connect", { email: email.trim(), password });
      window.location.href = cfg.pageUrls.setup;
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const verify = async () => {
    const value = code.join("");
    if (value.length < 6) return setError("Enter all six digits.");
    setError("");
    setBusy(true);
    try {
      if (isCreate) await api("verify_register_code", { email: email.trim(), code: value, company: company.trim() });
      else await api("verify_login_code", { email: email.trim(), code: value });
      window.location.href = cfg.pageUrls.setup;
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const onCell = (i, raw) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      const next = [...code];
      next[i] = "";
      setCode(next);
      return;
    }
    const next = [...code];
    // Paste support: fill forward from this cell
    digits.split("").slice(0, 6 - i).forEach((d, j) => { next[i + j] = d; });
    setCode(next);
    const focusIdx = Math.min(5, i + digits.length);
    if (cellRefs.current[focusIdx]) cellRefs.current[focusIdx].focus();
  };
  const onCellKey = (i, e) => {
    if (e.key === "Backspace" && !code[i] && i > 0) cellRefs.current[i - 1] && cellRefs.current[i - 1].focus();
    if (e.key === "Enter") verify();
  };

  const primaryLabel = method === "password" ? (isCreate ? "Create account" : "Sign in") : "Send code";
  const googleUrl = isCreate ? cfg.googleRegisterUrl : cfg.googleAuthUrl;

  return (
    <div className="sc-connect">
      <div className="sc-connect-intro">
        <img src={cfg.assets.wordmark} alt="Simple Commenter" className="sc-connect-wordmark" />
        <h2>Your clients leave notes right on the page. You answer from here.</h2>
        <p>Connect this site to Simple Commenter, or start a trial and this site becomes your first project.</p>
      </div>

      <Card className="sc-connect-card">
        <Segmented
          value={tab}
          onChange={(v) => { setTab(v); reset(); }}
          options={[{ value: "signin", label: "Sign in" }, { value: "create", label: "Create account" }]}
        />
        <a className="sc-googlebtn" href={googleUrl}>
          <GoogleIcon />
          {isCreate ? "Sign up with Google" : "Continue with Google"}
        </a>
        <div className="sc-or"><span /><span>or</span><span /></div>

        {!codeSent ? (
          <div className="sc-stack">
            <Field label="Email">
              <Input type="email" value={email} placeholder="you@studio.com" autoComplete="email" onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (method === "password" ? submitPassword() : sendCode())} />
            </Field>
            {method === "password" && (
              <Field label="Password">
                <Input type="password" value={password} placeholder="••••••••" autoComplete={isCreate ? "new-password" : "current-password"} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitPassword()} />
              </Field>
            )}
            {isCreate && (
              <Field label="Company or site name" hint={<><span className="sc-mono">{cfg.site.host}</span> becomes your first project.</>}>
                <Input value={company} onChange={(e) => setCompany(e.target.value)} />
              </Field>
            )}
            {error && <div className="sc-error">{error}</div>}
            <Button block loading={busy} onClick={method === "password" ? submitPassword : sendCode}>{primaryLabel}</Button>
            <div className="sc-connect-method">
              {method === "code" ? "We email you a 6-digit code, no password needed. " : ""}
              <a onClick={() => { setMethod(method === "code" ? "password" : "code"); setError(""); }}>
                {method === "code" ? "Use a password instead" : "Use an email code instead"}
              </a>
            </div>
          </div>
        ) : (
          <div className="sc-stack">
            <div className="sc-muted">
              We sent a 6-digit code to <span className="sc-strong">{email}</span>. <a onClick={reset} className="sc-link">Change</a>
            </div>
            <div className="sc-codecells">
              {code.map((v, i) => (
                <input
                  key={i}
                  ref={(el) => { cellRefs.current[i] = el; }}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={6}
                  value={v}
                  className={cx("sc-codecell", v && "sc-codecell-filled")}
                  onChange={(e) => onCell(i, e.target.value)}
                  onKeyDown={(e) => onCellKey(i, e)}
                  onFocus={(e) => e.target.select()}
                />
              ))}
            </div>
            <div className="sc-connect-codemeta">
              <span>Code expires in 10 minutes</span>
              {resendIn > 0 ? <span>Resend in <span className="sc-mono">0:{String(resendIn).padStart(2, "0")}</span></span> : <a onClick={sendCode} className="sc-link">Resend code</a>}
            </div>
            {error && <div className="sc-error">{error}</div>}
            <Button block loading={busy} onClick={verify}>{isCreate ? "Create account" : "Verify and connect"}</Button>
          </div>
        )}
      </Card>

      <div className="sc-proofs">
        <span><Icon name="idCard" size={18} stroke={1.6} />No client accounts needed</span>
        <span><Icon name="pin" size={18} stroke={1.6} />Comments land on the exact element</span>
        <span><img src={cfg.assets.wordpress} alt="" />Reply without leaving WordPress</span>
      </div>
      <div className="sc-connect-foot">
        <span>Data stored in the EU. 14-day trial, no card needed.</span>
        <a href={cfg.freeToolUrl} target="_blank" rel="noopener noreferrer">Not ready for an account? Try the free tool on any page first</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- project
function ChooseProject() {
  const [domains, setDomains] = useState(null);
  const [error, setError] = useState("");
  const [othersOpen, setOthersOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [newName, setNewName] = useState(cfg.site.name || "");
  const [newDomain, setNewDomain] = useState(cfg.site.host || "");
  const [confirmMismatch, setConfirmMismatch] = useState(null);
  const norm = (h) => String(h || "").toLowerCase().replace(/^www\./, "");
  const host = norm(cfg.site.host);

  useEffect(() => {
    api("get_domains")
      .then((d) => setDomains(d.domains || []))
      .catch((e) => { setError(e.message); setDomains([]); });
  }, []);

  const match = (domains || []).find((d) => norm(d.domain) === host);
  const others = (domains || []).filter((d) => d !== match);

  const select = async (d, force) => {
    if (!force && d.domain && norm(d.domain) !== host) {
      setConfirmMismatch(d);
      return;
    }
    setBusy(d.id);
    setError("");
    try {
      await api("select_domain", { domainId: d.id, projectId: d.projectId });
      window.location.href = cfg.pageUrls.feedback;
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  };

  const create = async () => {
    if (!newName.trim()) return setError("Give the project a name.");
    setBusy("new");
    setError("");
    try {
      const d = await api("add_domain", { projectName: newName.trim(), domain: newDomain.trim() });
      const created = d.domain || d;
      await api("select_domain", { domainId: created.id, projectId: created.projectId });
      window.location.href = cfg.pageUrls.feedback;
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

  return (
    <div className="sc-project">
      <div className="sc-stack-sm">
        <h2 className="sc-h2">Which project should this site use?</h2>
        <p className="sc-muted">
          Signed in as <span className="sc-strong">{cfg.account && cfg.account.email}</span>. Feedback from this site will show up in the project you pick.
        </p>
      </div>
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}

      {domains === null && <Card className="sc-skeleton-row" />}

      {match && (
        <Card className="sc-project-match">
          <div className="sc-project-info">
            <div className="sc-eyebrow-soft">Matches this site</div>
            <div className="sc-strong sc-project-name">{match.projectName}</div>
            <div className="sc-muted sc-project-meta"><span className="sc-mono">{match.domain}</span></div>
          </div>
          <Button loading={busy === match.id} onClick={() => select(match)}>Use this project</Button>
        </Card>
      )}

      {domains !== null && others.length > 0 && (
        <Card className="sc-project-others">
          <button type="button" className="sc-project-othershead" onClick={() => setOthersOpen(!othersOpen || !match)}>
            <span>{match ? "Other projects" : "Your projects"} <span className="sc-muted">({others.length})</span></span>
            <span className={cx("sc-chevron", (othersOpen || !match) && "sc-chevron-open")}><Icon name="chevronDown" size={16} stroke={1.8} /></span>
          </button>
          {(othersOpen || !match) && (
            <div className="sc-project-list">
              {others.map((d) => (
                <button key={d.id} type="button" className="sc-project-row" onClick={() => select(d)} disabled={!!busy}>
                  <span className="sc-project-info">
                    <span className="sc-strong">{d.projectName}</span>
                    <span className="sc-muted sc-project-meta"><span className="sc-mono">{d.domain}</span></span>
                  </span>
                  <span className="sc-muted">{busy === d.id ? "Connecting…" : "Use"}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {confirmMismatch && (
        <Card className="sc-confirm">
          <div>
            <span className="sc-strong">{confirmMismatch.projectName}</span> is set to <span className="sc-mono">{confirmMismatch.domain}</span>, but this site is <span className="sc-mono">{cfg.site.host}</span>. The widget only loads when the two match. You can change the project's address later on the dashboard.
          </div>
          <div className="sc-row">
            <Button size="sm" loading={busy === confirmMismatch.id} onClick={() => select(confirmMismatch, true)}>Use it anyway</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmMismatch(null)}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="sc-project-create">
        <div className="sc-strong">Create a new project</div>
        <div className="sc-grid2">
          <Field label="Name"><Input value={newName} onChange={(e) => setNewName(e.target.value)} /></Field>
          <Field label="Site address"><Input value={newDomain} onChange={(e) => setNewDomain(e.target.value)} /></Field>
        </div>
        <div><Button variant="outline" size="sm" loading={busy === "new"} onClick={create}>Create project</Button></div>
      </Card>

      <div className="sc-center sc-muted">
        <a onClick={disconnect} className="sc-link">{busy === "disconnect" ? "Signing out…" : "Use a different account"}</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- wizard
const STEPS = ["Welcome", "Visibility", "Sync users", "Invite", "Done"];

function Wizard() {
  const save = useSave();
  const [step, setStep] = useState(1);
  const [visibility, setVisibility] = useState(cfg.access.visibility === "everyone" ? "wp" : cfg.access.visibility);
  const [sync, setSync] = useState(!!cfg.sync.autoSync);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState("");
  const [error, setError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const tier = (cfg.account && cfg.account.tier) || "";
  const syncLocked = tier === "solo";
  const project = cfg.project || {};
  const managed = (cfg.access.manageRoles || []).filter((r) => r !== "administrator");
  const roleName = (slug) => ((cfg.access.allRoles || []).find((r) => r.slug === slug) || {}).name || slug;

  const saveVisibility = (v) => {
    setVisibility(v);
    save.run(() => api("save_access", { visibility: v })).catch((e) => setError(e.message));
  };
  const toggleSync = (on) => {
    if (syncLocked) return;
    setSync(on);
    save.run(() => api("save_sync_settings", { autoSync: on ? "true" : "false" })).catch((e) => setError(e.message));
  };
  const syncNow = async () => {
    setSyncing(true);
    setSyncResult("");
    try {
      const d = await api("sync_all_users");
      setSyncResult(`Synced ${d.synced} ${d.synced === 1 ? "user" : "users"}, skipped ${d.skipped}, ${d.errors} ${d.errors === 1 ? "error" : "errors"}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setSyncing(false);
    }
  };
  const finish = async (skipped) => {
    setFinishing(true);
    try {
      await api("complete_onboarding", { skipped: skipped ? "true" : "false" });
      window.location.href = cfg.pageUrls.feedback;
    } catch (e) {
      setError(e.message);
      setFinishing(false);
    }
  };
  const siteUrl = visibility === "link" ? appendQuery(cfg.site.url, "feedback", "true") : cfg.site.url;

  return (
    <Card className="sc-wizard">
      <div className="sc-wizard-head">
        <span className="sc-row"><img src={cfg.assets.logo} alt="" className="sc-wizard-logo" /><span className="sc-strong">Set up Simple Commenter</span></span>
        <a onClick={() => finish(true)} className="sc-muted sc-link-plain">Skip setup</a>
      </div>
      <div className="sc-wizard-steps">
        {STEPS.map((label, i) => (
          <button key={label} type="button" className={cx("sc-wizard-step", i + 1 <= step && "sc-wizard-step-done", i + 1 === step && "sc-wizard-step-current")} onClick={() => setStep(i + 1)}>
            <span className="sc-wizard-bar" />
            <span className="sc-wizard-label">{label}</span>
          </button>
        ))}
      </div>
      <div className="sc-wizard-body">
        {error && <Notice onClose={() => setError("")}>{error}</Notice>}

        {step === 1 && (
          <div className="sc-stack">
            <h2 className="sc-h2">This site is connected to {project.name}.</h2>
            <p className="sc-muted">Three short questions and your first round of feedback can start today.</p>
            <div className="sc-stack-sm">
              <div className="sc-wizard-row"><Icon name="eye" size={18} stroke={1.6} /><span>Decide who sees the feedback widget on your live site</span></div>
              <div className="sc-wizard-row"><img src={cfg.assets.wordpress} alt="" /><span>Keep your team in sync with WordPress users</span></div>
              <div className="sc-wizard-row"><Icon name="userPlus" size={18} stroke={1.6} /><span>Invite the people who should comment</span></div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="sc-stack">
            <div><h2 className="sc-h2">Who should see the widget?</h2><p className="sc-muted sc-small">You can change this any time under Access.</p></div>
            <div className="sc-grid3">
              {VISIBILITY_OPTIONS.map((o) => (
                <ChoiceCard key={o.key} title={o.title} description={o.description} selected={visibility === o.key} onClick={() => saveVisibility(o.key)} />
              ))}
            </div>
            <div className="sc-muted sc-small">{visibilityPreview(visibility, cfg.access.roles, cfg.access.allRoles)}</div>
          </div>
        )}

        {step === 3 && (
          <div className="sc-stack">
            <div><h2 className="sc-h2">Sync WordPress users</h2><p className="sc-muted sc-small">Your WordPress roles decide who is on the team and who is a client.</p></div>
            <div className="sc-wizard-row sc-wizard-row-between">
              <div>
                <div className="sc-strong">Sync users automatically</div>
                <div className="sc-muted sc-small">{syncLocked ? "Available on Team. Syncs every WordPress user automatically." : "New WordPress users get an account within a minute."}</div>
              </div>
              <Toggle on={sync && !syncLocked} disabled={syncLocked} onChange={toggleSync} label="Sync users automatically" />
            </div>
            <RoleMap managed={managed.map(roleName)} />
            <div className="sc-row">
              <Button variant="outline" size="sm" loading={syncing} disabled={syncLocked} onClick={syncNow}>Sync all users now</Button>
              <span className="sc-muted sc-small">{syncResult}</span>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="sc-stack">
            <div><h2 className="sc-h2">Invite team and clients</h2><p className="sc-muted sc-small">Both sign in at simplecommenter.com with their email.</p></div>
            <div className="sc-grid2">
              <div className="sc-tile"><span className="sc-badge sc-badge-blue">Team member</span><div className="sc-small">Works on the site, changes statuses, uses a seat.</div></div>
              <div className="sc-tile"><span className="sc-badge sc-badge-green">Client</span><div className="sc-small">Leaves and reads feedback. Free and unlimited.</div></div>
            </div>
            <div><Button variant="outline" size="sm" iconRight="external" onClick={() => openDashboard("/app/members").catch((e) => setError(e.message))}>Invite people on the dashboard</Button></div>
          </div>
        )}

        {step === 5 && (
          <div className="sc-stack sc-stack-start">
            <span className="sc-donecircle"><Icon name="check" size={22} stroke={2} /></span>
            <div><h2 className="sc-h2">You are set up.</h2><p className="sc-muted">Open your site and leave the first note yourself. It will appear here under Feedback.</p></div>
            <div className="sc-row">
              <Button onClick={() => { window.open(siteUrl, "_blank"); }}>Open your site</Button>
              <Button variant="outline" onClick={() => openDashboard().catch((e) => setError(e.message))}>Open dashboard</Button>
            </div>
            <div className="sc-mono sc-muted sc-small">{siteUrl.replace(/^https?:\/\//, "")}</div>
          </div>
        )}
      </div>
      <div className="sc-wizard-foot">
        <div className="sc-row">
          {step > 1 && <Button variant="outline" size="sm" onClick={() => setStep(step - 1)}>Back</Button>}
          <SaveChip save={save} />
        </div>
        {step < 5 ? (
          <Button size="sm" onClick={() => setStep(step + 1)}>{step === 1 ? "Get started" : "Continue"}</Button>
        ) : (
          <Button size="sm" loading={finishing} onClick={() => finish(false)}>Finish setup</Button>
        )}
      </div>
    </Card>
  );
}

export function RoleMap({ managed }) {
  const rows = [
    { wp: "Administrator", becomes: "Admin", cls: "sc-badge-purple", seat: "Uses a seat" },
    { wp: managed && managed.length ? managed.join(", ") : "Roles with management permission", becomes: "Team member", cls: "sc-badge-blue", seat: "Uses a seat" },
    { wp: "Everyone else", becomes: "Client", cls: "sc-badge-green", seat: "Free" },
  ];
  return (
    <div className="sc-rolemap">
      <div className="sc-rolemap-head"><span>WordPress role</span><span>Becomes</span><span>Seat</span></div>
      {rows.map((r) => (
        <div key={r.becomes} className="sc-rolemap-row">
          <span>{r.wp}</span>
          <span><span className={cx("sc-badge", r.cls)}>{r.becomes}</span></span>
          <span className="sc-muted">{r.seat}</span>
        </div>
      ))}
    </div>
  );
}
