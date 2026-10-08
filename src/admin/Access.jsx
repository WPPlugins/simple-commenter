// Access: who sees the widget, who can leave feedback, management permissions.
// Every change autosaves through simco_save_access / simco_save_admin_roles.

const { useState } = wp.element;
import { api, cfg } from "./api";
import { Button, ChoiceCard, Chip, Segmented, SettingsSection, Icon, Notice, useSave } from "./ui";
import { Frame } from "./Frame";

export const VISIBILITY_OPTIONS = [
  { key: "everyone", title: "Everyone who visits", description: "The widget loads for every visitor of the live site." },
  { key: "link", title: "Only with the link", description: "Loads when the address ends in ?feedback=true. Works with caching." },
  { key: "wp", title: "Logged-in WordPress users", description: "A WordPress-only restriction. Hides the widget from other visitors, even if the project allows them." },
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
  if (visibility === "everyone") return "Visitors see the widget on every page. Who can leave feedback is set separately below.";
  if (visibility === "link") return "Visitors see nothing. Anyone you send the ?feedback=true link to sees the widget.";
  const who = picked === 0 || picked === total ? "any role" : picked + " selected " + (picked === 1 ? "role" : "roles");
  return `Only logged-in WordPress users with ${who} see the widget. Other visitors see nothing.`;
}

function commentPreview(mode, regMode) {
  const reg = {
    open: "anyone can create an account from the widget without approval",
    invite: "only people you invite can sign in",
    request: "new people ask for access and you approve them under People",
  }[normalizeRegMode(regMode)];
  return {
    guest: "Reviewers type a name and comment. Nothing to set up on their side.",
    signedin: `Reviewers sign in with their email, ${reg}.`,
    wpauto: "Logged-in WordPress users are recognised automatically and comment under their WordPress name.",
  }[mode];
}

/** Shows shared project access rules together with the plugin's local WordPress restriction. */
export function AccessPage() {
  const save = useSave();
  const [visibility, setVisibility] = useState(cfg.access.visibility);
  const [projectVisibility, setProjectVisibility] = useState(cfg.access.projectVisibility || null);
  const [refreshError, setRefreshError] = useState(cfg.access.refreshError || "");
  const [visibilitySaved, setVisibilitySaved] = useState(false);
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
      .run(async () => {
        const result = await api("save_access", data);
        if (result?.jsApi) setJsApi(result.jsApi);
        if (result?.visibility) setVisibility(result.visibility);
        if ((data.visibility || data.commentMode || data.regMode) && result?.projectVisibility) {
          setProjectVisibility(result.projectVisibility);
          setRefreshError("");
          if (result.regMode) setRegMode(normalizeRegMode(result.regMode));
        }
        if (result?.commentMode) setCommentMode(result.commentMode);
        if (data.visibility && result?.visibility) setVisibilitySaved(true);
        return result;
      })
      .catch((e) => setError(e.message));

  const pickVisibility = (v) => {
    // A visibility change must not overwrite a newer sign-in requirement saved on the dashboard.
    persist({ visibility: v });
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
      {refreshError && <Notice>{refreshError}</Notice>}
      <div className="sc-settings">
        <SettingsSection title="Who sees the widget" description="Everyone and link visibility sync with the project dashboard. WordPress-only visibility adds a local restriction that you manage here.">
          <div className="sc-stack">
            {visibility === "wp" && (
              <div className="sc-stack-sm" role="status">
                <div className="sc-preview sc-preview-warn">
                  <Icon name="lock" size={16} stroke={1.8} />
                  <span><strong>WordPress is hiding the widget from other visitors.</strong>{" "}
                  This plugin only loads it for the WordPress users selected below. Dashboard settings cannot remove this local restriction, and visitors cannot reach Simple Commenter registration until the widget loads.</span>
                </div>
                <div className="sc-small sc-muted">
                  {projectVisibility
                    ? <>Project visibility: {projectVisibility === "link" ? "only with the feedback link" : "everyone who visits"}. </>
                    : "The current project visibility is unavailable. "}
                  The button below checks the latest dashboard settings before removing the WordPress sign-in restriction. After changing visibility, clear any WordPress or CDN page cache so visitors receive the updated page.
                </div>
                <div><Button variant="outline" size="sm" loading={save.state === "saving"} onClick={() => pickVisibility("project")}>Use project visibility</Button></div>
              </div>
            )}
            <div className="sc-grid3">
              {VISIBILITY_OPTIONS.map((o) => (
                <ChoiceCard key={o.key} title={o.title} description={o.description} selected={visibility === o.key} disabled={save.state === "saving"} onClick={() => pickVisibility(o.key)} />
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
            {visibilitySaved && <div className="sc-preview">Visibility saved. Clear any WordPress or CDN page cache so visitors receive the updated page.</div>}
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
