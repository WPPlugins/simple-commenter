// Access: who sees the widget, who can leave feedback, management permissions.
// Every change autosaves through simco_save_access / simco_save_admin_roles.

const { useState } = wp.element;
import { api, cfg } from "./api";
import { ChoiceCard, Chip, Segmented, SettingsSection, Icon, Notice, useSave } from "./ui";
import { Frame } from "./Frame";

export const VISIBILITY_OPTIONS = [
  { key: "everyone", title: "Everyone who visits", description: "The widget loads for every visitor of the live site." },
  { key: "link", title: "Only with the link", description: "Loads when the address ends in ?feedback=true. Works with caching." },
  { key: "wp", title: "Logged-in WordPress users", description: "Only people signed in to this WordPress site." },
];

const COMMENT_OPTIONS = [
  { key: "guest", title: "Anyone, as a guest", description: "A name is enough. No account, no sign-in." },
  { key: "signedin", title: "Signed in to Simple Commenter", description: "Clients and team sign in with their email." },
  { key: "wpauto", title: "WordPress users, automatically", description: "Signed in through WordPress. Needs the WordPress-only option above." },
];

const REG_MODES = [
  { value: "open", label: "Open" },
  { value: "invite", label: "Invite only" },
  { value: "request", label: "Request access" },
];

// 2.0.x sent "closed" for invite-only, which the API rejected. Projects saved
// before the fix can still read back the old name.
const normalizeRegMode = (mode) => (mode === "closed" ? "invite" : mode || "open");

export function visibilityPreview(visibility, roles, allRoles) {
  const total = (allRoles || []).length;
  const picked = (roles || []).length;
  if (visibility === "everyone") return "Visitors see the widget on every page and can start commenting straight away.";
  if (visibility === "link") return "Visitors see nothing. Anyone you send the ?feedback=true link to sees the widget.";
  const who = picked === 0 || picked === total ? "any role" : picked + " selected " + (picked === 1 ? "role" : "roles");
  return `Only logged-in WordPress users with ${who} see the widget. Other visitors see nothing.`;
}

function commentPreview(mode, regMode) {
  const reg = {
    open: "anyone can create an account from the widget",
    invite: "only people you invite can sign in",
    request: "new people ask for access and you approve them under People",
  }[normalizeRegMode(regMode)];
  return {
    guest: "Reviewers type a name and comment. Nothing to set up on their side.",
    signedin: `Reviewers sign in with their email, ${reg}.`,
    wpauto: "Logged-in WordPress users are recognised automatically and comment under their WordPress name.",
  }[mode];
}

export function AccessPage() {
  const save = useSave();
  const [visibility, setVisibility] = useState(cfg.access.visibility);
  const [roles, setRoles] = useState(cfg.access.roles || []);
  const [commentMode, setCommentMode] = useState(cfg.access.commentMode);
  const [regMode, setRegMode] = useState(normalizeRegMode(cfg.access.regMode));
  const [manage, setManage] = useState(cfg.access.manageRoles || ["administrator"]);
  const [jsApi, setJsApi] = useState(cfg.jsApi || { enabled: false, reason: "" });
  const [error, setError] = useState("");
  const allRoles = cfg.access.allRoles || [];
  const roleOn = (slug) => roles.length === 0 || roles.includes(slug);

  const persist = (data) =>
    save
      .run(() => api("save_access", data))
      .then((d) => { if (d && d.jsApi) setJsApi(d.jsApi); })
      .catch((e) => setError(e.message));

  const pickVisibility = (v) => {
    setVisibility(v);
    let next = commentMode;
    if (v !== "wp" && commentMode === "wpauto") {
      next = "signedin";
      setCommentMode(next);
    }
    persist({ visibility: v, commentMode: next });
  };
  const toggleRole = (slug) => {
    // Empty list means "all roles"; expand it before toggling one off
    const current = roles.length === 0 ? allRoles.map((r) => r.slug) : roles;
    const next = current.includes(slug) ? current.filter((r) => r !== slug) : [...current, slug];
    const normalized = next.length === allRoles.length ? [] : next;
    setRoles(normalized);
    persist({ roles: normalized });
  };
  const pickComment = (m) => {
    setCommentMode(m);
    persist({ commentMode: m });
  };
  const pickReg = (m) => {
    setRegMode(m);
    persist({ regMode: m });
  };
  const toggleManage = (slug) => {
    if (slug === "administrator") return;
    const next = manage.includes(slug) ? manage.filter((r) => r !== slug) : [...manage, slug];
    setManage(next);
    save.run(() => api("save_admin_roles", { roles: next })).catch((e) => setError(e.message));
  };

  return (
    <Frame cfg={cfg} title="Access" save={save}>
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      <div className="sc-settings">
        <SettingsSection title="Who sees the widget" description="Decides when the feedback widget loads on your live site. Pick the narrowest option that still reaches your reviewers.">
          <div className="sc-stack">
            <div className="sc-grid3">
              {VISIBILITY_OPTIONS.map((o) => (
                <ChoiceCard key={o.key} title={o.title} description={o.description} selected={visibility === o.key} onClick={() => pickVisibility(o.key)} />
              ))}
            </div>
            {visibility === "wp" && (
              <div className="sc-stack-sm">
                <div className="sc-small sc-label-soft">Which WordPress roles</div>
                <div className="sc-chiprow">
                  {allRoles.map((r) => (
                    <Chip key={r.slug} on={roleOn(r.slug)} onClick={() => toggleRole(r.slug)}>{r.name}</Chip>
                  ))}
                </div>
              </div>
            )}
            <div className="sc-preview"><Icon name="eye" size={14} stroke={1.8} />{visibilityPreview(visibility, roles, allRoles)}</div>
          </div>
        </SettingsSection>

        <SettingsSection title="Who can leave feedback" description="Guests need nothing. Signed-in people get a name on every note and can be tagged in replies.">
          <div className="sc-stack">
            <div className="sc-grid3">
              {COMMENT_OPTIONS.map((o) => (
                <ChoiceCard key={o.key} title={o.title} description={o.description} selected={commentMode === o.key} disabled={o.key === "wpauto" && visibility !== "wp"} onClick={() => pickComment(o.key)} />
              ))}
            </div>
            {commentMode === "signedin" && (
              <div className="sc-stack-sm">
                <div className="sc-small sc-label-soft">How clients get in</div>
                <Segmented value={regMode} onChange={pickReg} options={REG_MODES} className="sc-segmented-inline" />
              </div>
            )}
            <div className="sc-preview"><Icon name="eye" size={14} stroke={1.8} />{commentPreview(commentMode, regMode)}</div>
            {commentMode === "wpauto" && jsApi.enabled && (
              <div className="sc-preview sc-preview-ok"><Icon name="check" size={14} stroke={2} />Identity verification is on for this project. WordPress signs each user in with a hash, no extra login and no API call per page view.</div>
            )}
            {commentMode === "wpauto" && !jsApi.enabled && jsApi.reason && (
              <div className="sc-preview sc-preview-warn"><Icon name="warning" size={14} stroke={1.8} />{jsApi.reason}</div>
            )}
          </div>
        </SettingsSection>

        {cfg.isAdmin && (
          <SettingsSection title="Management permissions" description="WordPress roles that can change these settings. They sync as team members and use a seat.">
            <div className="sc-chiprow">
              {allRoles.map((r) => (
                <Chip key={r.slug} on={manage.includes(r.slug)} locked={r.slug === "administrator"} onClick={() => toggleManage(r.slug)}>{r.name}</Chip>
              ))}
            </div>
          </SettingsSection>
        )}
      </div>
    </Frame>
  );
}
