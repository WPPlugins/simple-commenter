// People: WordPress user sync, team members, clients.

const { useState, useEffect } = wp.element;
import { api, cfg, openUpgrade } from "./api";
import { Button, Toggle, SettingsSection, Input, Field, Select, Avatar, Icon, Panel, MenuItem, Notice, cx, useSave } from "./ui";
import { Frame } from "./Frame";
import { RoleExplainer } from "./Setup";

const wpUserFor = (email) => (cfg.wpUsers || []).find((u) => u.email === String(email || "").toLowerCase());
const roleName = (slug) => ((cfg.access.allRoles || []).find((r) => r.slug === slug) || {}).name || slug;
// A seat the owner has not decided on: badge for the role WordPress vouched for
const suggestedLabel = (s) => (s.suggestedRole === "user" ? "Admin" : "Team Lead");

export function PeoplePage() {
  const save = useSave();
  const [error, setError] = useState("");
  const [sync, setSync] = useState(!!cfg.sync.autoSync);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [members, setMembers] = useState(null);
  const [suggestions, setSuggestions] = useState(null);
  const [clients, setClients] = useState(null);
  const [busy, setBusy] = useState("");
  const [menu, setMenu] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'member'|'client', row }
  const [newMember, setNewMember] = useState({ email: "", name: "", role: "team" });
  const [newClient, setNewClient] = useState({ email: "", name: "" });
  const tier = (cfg.account && cfg.account.tier) || "";
  const syncLocked = tier === "solo";
  const usage = (cfg.account && cfg.account.usage) || {};

  const loadMembers = () => api("get_members").then((d) => setMembers(d.members || [])).catch((e) => { setError(e.message); setMembers([]); });
  const loadSuggestions = () => api("get_member_suggestions").then((d) => setSuggestions(d.suggestions || [])).catch(() => setSuggestions([]));
  const loadClients = () => api("get_clients").then((d) => setClients(d.clients || [])).catch((e) => { setError(e.message); setClients([]); });
  useEffect(() => { loadMembers(); loadSuggestions(); loadClients(); }, []);

  const seatLimit = usage.memberLimit;
  const seatsUsed = members ? members.length : usage.members != null ? usage.members + 1 : 0;
  const seatCounter = seatLimit ? `${seatsUsed} of ${seatLimit} seats` : `${seatsUsed} ${seatsUsed === 1 ? "seat" : "seats"} in use`;
  const seatsFull = !!seatLimit && seatsUsed >= seatLimit;

  const toggleSync = (on) => {
    if (syncLocked) return;
    setSync(on);
    save.run(() => api("save_sync_settings", { autoSync: on ? "true" : "false" })).catch((e) => setError(e.message));
  };
  const syncNow = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const d = await api("sync_all_users");
      setSyncResult(d);
      loadMembers();
      loadSuggestions();
      loadClients();
    } catch (e) {
      setError(e.message);
    } finally {
      setSyncing(false);
    }
  };

  // Approving gives a seat through the same check as adding a member
  const approveSuggestion = async (s, role) => {
    setBusy("sg-" + s.id);
    try {
      await api("approve_member_suggestion", { id: s.id, role });
      setSuggestions((list) => (list || []).filter((x) => x.id !== s.id));
      await loadMembers();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const dismissSuggestion = async (s) => {
    setBusy("sg-" + s.id);
    try {
      await api("dismiss_member_suggestion", { id: s.id });
      setSuggestions((list) => (list || []).filter((x) => x.id !== s.id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const addMember = async () => {
    if (!newMember.email.trim()) return setError("Enter the team member's email.");
    setBusy("member");
    try {
      await api("add_member", { email: newMember.email.trim(), name: newMember.name.trim(), role: newMember.role });
      setNewMember({ email: "", name: "", role: "team" });
      await loadMembers();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  // Team leads only see the projects they are assigned to; admins see everything
  const assignMember = async (m, assigned) => {
    setMenu(null);
    setBusy("as-" + m.id);
    try {
      await api("assign_member", { memberId: m.id, assigned: assigned ? "true" : "false" });
      setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, assigned } : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const removeMember = async (m) => {
    setBusy("rm-" + m.id);
    try {
      await api("remove_member", { memberId: m.id });
      setConfirm(null);
      await loadMembers();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const addClient = async () => {
    if (!newClient.email.trim()) return setError("Enter the client's email.");
    setBusy("client");
    try {
      await api("add_client", { email: newClient.email.trim(), name: newClient.name.trim() });
      setNewClient({ email: "", name: "" });
      await loadClients();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const approveClient = async (c) => {
    setBusy("ap-" + c.id);
    try {
      await api("approve_client", { clientId: c.id });
      setClients((list) => list.map((x) => (x.id === c.id ? { ...x, approved: true } : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const removeClient = async (c) => {
    setBusy("rc-" + c.id);
    try {
      await api("remove_client", { clientId: c.id });
      setConfirm(null);
      await loadClients();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Frame cfg={cfg} title="People" save={save}>
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      <div className="sc-settings">
        <SettingsSection title="WordPress user sync" description="WordPress users who can see the widget get a matching Simple Commenter account.">
          <div className="sc-stack">
            <div className="sc-row-between">
              <div>
                <div className="sc-strong">Sync users automatically</div>
                <div className="sc-muted sc-small">{syncLocked ? "Available on Team. Creates the account when a WordPress user opens a page where the widget loads." : "Creates the account when a WordPress user opens a page where the widget loads, or when you press Sync now."}</div>
              </div>
              <Toggle on={sync && !syncLocked} disabled={syncLocked} onChange={toggleSync} label="Sync users automatically" />
            </div>
            <RoleExplainer />
            <div className="sc-row">
              <Button variant="outline" size="sm" loading={syncing} disabled={syncLocked} onClick={syncNow}>Sync now</Button>
              {syncResult && (
                <span className="sc-muted sc-small">
                  Synced {syncResult.synced}, skipped {syncResult.skipped}, {syncResult.errors} {syncResult.errors === 1 ? "error" : "errors"}.
                  {syncResult.suggested > 0 && ` ${syncResult.suggested} suggested for the team.`}
                  {syncResult.excluded > 0 && ` ${syncResult.excluded} outside the enabled roles ${syncResult.excluded === 1 ? "was" : "were"} left out.`}
                  {syncResult.errorDetails && syncResult.errorDetails.length > 0 && (
                    <details className="sc-details"><summary>Details</summary>{syncResult.errorDetails.map((d) => <div key={d.email}>{d.email}: {d.error}</div>)}</details>
                  )}
                </span>
              )}
            </div>
          </div>
        </SettingsSection>

        {suggestions && suggestions.length > 0 && (
          <SettingsSection title="Suggested team members" description="WordPress vouched for these people. They are clients of this project until you give them a seat." aside={<span className="sc-muted sc-small">{seatCounter}</span>}>
            <div className="sc-stack-sm">
              <div className="sc-people">
                {suggestions.map((s, i) => {
                  const wpu = wpUserFor(s.email);
                  const rowBusy = busy === "sg-" + s.id;
                  return (
                    <div key={s.id} className="sc-person">
                      <Avatar name={s.name || s.email} index={i + 5} />
                      {/* Decisions sit under the name inside the info column, so the buttons can never squeeze or cover it */}
                      <div className="sc-person-info sc-stack-sm">
                        <div>
                          <div className="sc-row-tight">
                            <span className="sc-strong">{s.name || s.email}</span>
                            <span className={cx("sc-badge", s.suggestedRole === "user" ? "sc-badge-purple" : "sc-badge-blue")}>Suggested {suggestedLabel(s)}</span>
                            {wpu && <span className="sc-wpbadge" title="WordPress user"><img src={cfg.assets.wordpress} alt="" />{roleName(wpu.role)}</span>}
                          </div>
                          <div className="sc-muted sc-small">{s.email}</div>
                        </div>
                        <div className="sc-row">
                          <Button size="sm" variant={s.suggestedRole === "user" ? "black" : "outline"} loading={rowBusy} disabled={seatsFull} title={seatsFull ? "All seats are in use" : undefined} onClick={() => approveSuggestion(s, "user")}>Approve as Admin</Button>
                          <Button size="sm" variant={s.suggestedRole === "team" ? "black" : "outline"} loading={rowBusy} disabled={seatsFull} title={seatsFull ? "All seats are in use" : undefined} onClick={() => approveSuggestion(s, "team")}>Approve as Team Lead</Button>
                          <Button size="sm" variant="ghost" disabled={rowBusy} onClick={() => dismissSuggestion(s)}>Keep as client</Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {seatsFull && (
                <div className="sc-seatsfull">
                  <Icon name="lock" size={14} stroke={2} />
                  <span>All seats are in use. A bigger plan adds more seats.</span>
                  <a onClick={() => openUpgrade().catch((e) => setError(e.message))}>Upgrade</a>
                </div>
              )}
            </div>
          </SettingsSection>
        )}

        <SettingsSection title="Team members" description="Everyone on the account. Admins see every project. Team leads only see the projects they are on, so put them on this one if they should work here." aside={<span className="sc-muted sc-small">{seatCounter}</span>}>
          <div className="sc-stack-sm">
            {members === null && <div className="sc-skeleton-row" />}
            <div className="sc-people">
              {(members || []).map((m, i) => {
                const wpu = wpUserFor(m.email);
                const isOwner = m.isOwner || m.role === "owner";
                const isTeam = !isOwner && m.role !== "user";
                const offProject = isTeam && m.assigned === false;
                return (
                  <div key={m.id || m.email} className={cx("sc-person", offProject && "sc-person-off")}>
                    <Avatar name={m.name || m.email} index={i} />
                    <div className="sc-person-info">
                      <div className="sc-row-tight">
                        <span className="sc-strong">{m.name || m.email}</span>
                        <span className={cx("sc-badge", isOwner || m.role === "user" ? "sc-badge-purple" : "sc-badge-blue")}>{isOwner || m.role === "user" ? "Admin" : "Team"}</span>
                        {wpu && <span className="sc-wpbadge" title="WordPress user"><img src={cfg.assets.wordpress} alt="" />{roleName(wpu.role)}</span>}
                        {offProject && <span className="sc-badge sc-badge-gray" title="Team leads only see the projects they are on">Not on this project</span>}
                      </div>
                      <div className="sc-muted sc-small">{m.email}</div>
                    </div>
                    {isOwner ? (
                      <span className="sc-muted sc-tiny">Owner</span>
                    ) : (
                      <div className="sc-anchor">
                        <button type="button" className="sc-iconbtn" aria-label="More" onClick={() => setMenu(menu === "m-" + m.id ? null : "m-" + m.id)}><Icon name="dots" size={16} stroke={1.8} /></button>
                        <Panel open={menu === "m-" + m.id} onClose={() => setMenu(null)} align="right" width={200}>
                          {isTeam && m.assigned === false && <MenuItem onClick={() => assignMember(m, true)}>Add to this project</MenuItem>}
                          {isTeam && m.assigned === true && <MenuItem onClick={() => assignMember(m, false)}>Take off this project</MenuItem>}
                          <MenuItem danger onClick={() => { setMenu(null); setConfirm({ kind: "member", row: m }); }}>Remove from team</MenuItem>
                        </Panel>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {confirm && confirm.kind === "member" && (
              <div className="sc-confirm sc-confirm-inline">
                <span>Remove <span className="sc-strong">{confirm.row.name || confirm.row.email}</span> from the team? They keep their comments but lose dashboard access.</span>
                <div className="sc-row">
                  <Button size="sm" variant="red" loading={busy === "rm-" + confirm.row.id} onClick={() => removeMember(confirm.row)}>Remove</Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirm(null)}>Keep</Button>
                </div>
              </div>
            )}
            {seatsFull ? (
              <div className="sc-seatsfull">
                <Icon name="lock" size={14} stroke={2} />
                <span>All seats are in use. A bigger plan adds more seats.</span>
                <a onClick={() => openUpgrade().catch((e) => setError(e.message))}>Upgrade</a>
              </div>
            ) : (
              <div className="sc-addrow sc-addrow-member">
                <Field label="Email"><Input type="email" placeholder="name@studio.com" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} /></Field>
                <Field label="Name"><Input placeholder="Optional" value={newMember.name} onChange={(e) => setNewMember({ ...newMember, name: e.target.value })} /></Field>
                <Field label="Role">
                  <Select value={newMember.role} onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}>
                    <option value="team">Team</option>
                    <option value="user">Admin</option>
                  </Select>
                </Field>
                <Button loading={busy === "member"} onClick={addMember}>Add</Button>
              </div>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Clients" description="People who review the site and leave feedback. Clients are free and unlimited.">
          <div className="sc-stack-sm">
            {clients === null && <div className="sc-skeleton-row" />}
            {clients && clients.length === 0 && <div className="sc-muted sc-small">No clients yet. Invite one below or turn on WordPress user sync.</div>}
            <div className="sc-people">
              {(clients || []).map((c, i) => {
                const wpu = wpUserFor(c.email);
                return (
                  <div key={c.id || c.email} className="sc-person">
                    <Avatar name={c.name || c.email} index={i + 3} />
                    <div className="sc-person-info">
                      <div className="sc-row-tight">
                        <span className="sc-strong">{c.name || c.email}</span>
                        <span className={cx("sc-badge", c.approved ? "sc-badge-green" : "sc-badge-amber")}>{c.approved ? "Approved" : "Pending"}</span>
                        {wpu && <span className="sc-wpbadge" title="WordPress user"><img src={cfg.assets.wordpress} alt="" />{roleName(wpu.role)}</span>}
                      </div>
                      <div className="sc-muted sc-small">{c.email}</div>
                    </div>
                    {!c.approved && <Button size="sm" variant="outline" loading={busy === "ap-" + c.id} onClick={() => approveClient(c)}>Approve</Button>}
                    <div className="sc-anchor">
                      <button type="button" className="sc-iconbtn" aria-label="More" onClick={() => setMenu(menu === "c-" + c.id ? null : "c-" + c.id)}><Icon name="dots" size={16} stroke={1.8} /></button>
                      <Panel open={menu === "c-" + c.id} onClose={() => setMenu(null)} align="right" width={170}>
                        <MenuItem danger onClick={() => { setMenu(null); setConfirm({ kind: "client", row: c }); }}>Remove client</MenuItem>
                      </Panel>
                    </div>
                  </div>
                );
              })}
            </div>
            {confirm && confirm.kind === "client" && (
              <div className="sc-confirm sc-confirm-inline">
                <span>Remove <span className="sc-strong">{confirm.row.name || confirm.row.email}</span>? They can no longer sign in to leave feedback on this project.</span>
                <div className="sc-row">
                  <Button size="sm" variant="red" loading={busy === "rc-" + confirm.row.id} onClick={() => removeClient(confirm.row)}>Remove</Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirm(null)}>Keep</Button>
                </div>
              </div>
            )}
            <div className="sc-addrow sc-addrow-client">
              <Field label="Email"><Input type="email" placeholder="client@company.com" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} /></Field>
              <Field label="Name"><Input placeholder="Optional" value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} /></Field>
              <Button loading={busy === "client"} onClick={addClient}>Add</Button>
            </div>
          </div>
        </SettingsSection>
        <div className="sc-muted sc-small">Everyone signs in at simplecommenter.com with their email. No passwords to hand out.</div>
      </div>
    </Frame>
  );
}
