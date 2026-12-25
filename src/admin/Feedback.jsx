// Feedback inbox: filter bar, comment cards (dashboard card twin), board view,
// empty / locked states. Comments come from GET /external/comments via the
// plugin's AJAX proxy; triage writes go through simco_update_comment.

const { useState, useEffect, useMemo, useRef, useCallback } = wp.element;
import { api, cfg, openDashboard, openUpgrade } from "./api";
import { renderMarkdownLite, plainExcerpt } from "./markdown";
import { Button, Icon, Panel, MenuItem, Notice, Spinner, timeAgo, cx, appendQuery, useSave } from "./ui";
import { Frame } from "./Frame";

const PAGE_SIZE = 50;
const REFRESH_MS = 30000;
const PRIORITIES = ["urgent", "high", "normal", "low"];
const PRIO_LABEL = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };
const PRIO_DOT = { urgent: "#D64545", high: "#E66A6A", normal: "#2680C2", low: "#CFCFCF" };
const SORTS = { newest: "Newest first", oldest: "Oldest first", updated: "Recently updated" };

const lastActivity = (c) =>
  Math.max(new Date(c.date).getTime(), ...(c.replies || []).map((r) => new Date(r.date).getTime()));
const SORTERS = {
  newest: (a, b) => new Date(b.date) - new Date(a.date),
  oldest: (a, b) => new Date(a.date) - new Date(b.date),
  updated: (a, b) => lastActivity(b) - lastActivity(a),
};

// Fallback when the API predates the `statuses` field (labels + widget colors)
const BUILTIN_STATUSES = {
  todo: ["To Do", "#62B0E8"], in_progress: ["In Progress", "#2680C2"], review: ["Review", "#EF8E58"], rework: ["Rework", "#E9B949"],
  on_hold: ["On Hold", "#626262"], blocked: ["Blocked", "#BA2525"], done: ["Done", "#7BC47F"], cancelled: ["Cancelled", "#9E9E9E"],
};
const statusesFrom = (data) => {
  if (Array.isArray(data.statuses)) return data.statuses;
  return (data.enabledStatuses || ["todo", "review", "done"]).map((key) => {
    const [label, dot] = BUILTIN_STATUSES[key] || [key, "#9E9E9E"];
    return { key, label, dot, text: dot, bg: "#F7F7F7" };
  });
};

const siteLink = (c) => {
  const base = c.pageUrl || (cfg.site.url + (c.slug || ""));
  const url = new URL(base);
  url.searchParams.set("feedback", "true");
  // The widget uses this fragment to open and scroll to the selected comment.
  if (c.id) url.hash = "simple-comment=" + encodeURIComponent(c.id);
  return url.href;
};

export function FeedbackPage() {
  const save = useSave();
  const [state, setState] = useState({ loading: true, error: "", comments: [], statuses: [], counts: {}, total: 0, slugs: [], tags: [], flags: {} });
  // Status selection is a set. It starts from the project's "selected statuses"
  // (the dashboard's working view, To Do + Review by default) and the user's
  // last choice is remembered per project in this browser.
  const storageKey = "simco:statuses:" + ((cfg.project && cfg.project.projectId) || "");
  const [selected, setSelected] = useState(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) || "null");
      return Array.isArray(stored) ? stored : null;
    } catch (e) {
      return null;
    }
  });
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  useEffect(() => {
    if (!selected) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(selected)); } catch (e) { /* private mode */ }
  }, [selected, storageKey]);
  const [showArchived, setShowArchived] = useState(false);
  const [filters, setFilters] = useState({ pages: [], priorities: [], tags: [] });
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sort, setSort] = useState("newest");
  const [density, setDensity] = useState("grid");
  const [seenAt, setSeenAt] = useState(cfg.wpUser.seenAt || 0);
  const [menu, setMenu] = useState(null); // filters | sort | more
  const [lightbox, setLightbox] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState("");
  const locked = !!(cfg.trial && cfg.trial.expired);

  const load = useCallback(async (status, archived, offset = 0, limit = PAGE_SIZE) => {
    const data = await api("get_comments", {
      status: status === "all" ? "" : status,
      limit,
      offset,
      archived: archived ? "true" : "false",
    });
    return data;
  }, []);

  // What the server is asked for: the selected statuses, or everything for the
  // board (it needs every column) and when every status is selected.
  const allKeys = state.statuses.map((s) => s.key);
  const effectiveSelected = selected === null ? ["todo", "review"] : selected;
  const allSelected = effectiveSelected.length === 0 || (allKeys.length > 0 && allKeys.every((k) => effectiveSelected.includes(k)));
  const statusParam = density === "board" || allSelected ? "" : effectiveSelected.join(",");

  const lastFetch = useRef(0);
  const inFlight = useRef(false);
  // Latest state for callbacks that must not re-subscribe on every render
  const stateRef = useRef(state);
  stateRef.current = state;

  // silent = keep the current list on screen and swap it once fresh data lands
  const seq = useRef(0);
  const refresh = useCallback((silent = false) => {
    // Background polls yield to an in-flight request; user-driven refreshes
    // always fire, and only the latest response is applied.
    if (silent && inFlight.current) return;
    const mine = ++seq.current;
    inFlight.current = true;
    if (!silent) setState((s) => ({ ...s, loading: true, error: "" }));
    // Refetch the whole loaded window, so "Load more" pages survive a refresh
    const limit = silent ? Math.max(PAGE_SIZE, stateRef.current.comments.length) : PAGE_SIZE;
    load(statusParam, showArchived, 0, limit)
      .then((data) => {
        if (mine !== seq.current) return; // a newer request superseded this one
        // First load without a remembered choice: adopt the project's working view
        if (selectedRef.current === null && Array.isArray(data.selectedStatuses)) {
          const keys = statusesFrom(data).map((s) => s.key);
          const fromProject = data.selectedStatuses.filter((k) => keys.includes(k));
          setSelected(fromProject.length ? fromProject : keys);
        }
        setState({
          loading: false,
          error: "",
          comments: data.comments || [],
          statuses: statusesFrom(data),
          counts: data.statusCounts || {},
          total: data.total || 0,
          filtered: data.filtered || 0,
          slugs: data.slugs || [],
          tags: data.availableTags || [],
          // Tags, team-only and archive need the newer API (signalled by `statuses`)
          flags: {
            modern: Array.isArray(data.statuses),
            tags: Array.isArray(data.statuses) && data.commentTagsEnabled !== false,
            visibility: Array.isArray(data.statuses) && data.commentVisibilityEnabled !== false,
          },
        });
      })
      .catch((e) => {
        if (mine !== seq.current) return;
        // A failed background refresh keeps what is on screen
        if (!silent) setState((s) => ({ ...s, loading: false, error: e.message }));
      })
      .finally(() => {
        if (mine === seq.current) inFlight.current = false;
        lastFetch.current = Date.now();
      });
  }, [load, statusParam, showArchived]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep the inbox live: poll while the tab is visible, and refresh when the
  // user comes back to it (throttled so a quick tab switch does not refetch).
  useEffect(() => {
    const visible = () => document.visibilityState === "visible";
    const tick = () => { if (visible()) refresh(true); };
    const onFocus = () => { if (visible() && Date.now() - lastFetch.current > 10000) refresh(true); };
    const interval = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  // Advance the server-side "seen" cursor once the inbox has been open for a
  // moment (clears the menu badge on the next page load). The "new" dots stay
  // for this visit; "Mark all as seen" clears them right away.
  useEffect(() => {
    const t = setTimeout(() => {
      api("mark_seen").catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, []);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await load(statusParam, showArchived, state.comments.length);
      setState((s) => ({ ...s, comments: s.comments.concat(data.comments || []), filtered: data.filtered }));
    } catch (e) {
      setNotice(e.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const patchComment = (id, patch) =>
    setState((s) => ({ ...s, comments: s.comments.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const dropComment = (id) => setState((s) => ({ ...s, comments: s.comments.filter((c) => c.id !== id) }));

  const update = (comment, changes, optimistic) => {
    const before = { ...comment };
    patchComment(comment.id, optimistic || changes);
    return save
      .run(() => api("update_comment", { commentId: comment.id, ...changes }))
      .then((data) => {
        if (data && data.comment) patchComment(comment.id, { status: data.comment.status, priority: data.comment.priority, visibility: data.comment.visibility, tags: data.comment.tags });
        if (changes.status && statusParam && !effectiveSelected.includes(changes.status)) dropComment(comment.id);
        if (changes.status) {
          setState((s) => {
            const counts = { ...s.counts };
            if (before.status in counts) counts[before.status] = Math.max(0, counts[before.status] - 1);
            counts[changes.status] = (counts[changes.status] || 0) + 1;
            return { ...s, counts };
          });
        }
      })
      .catch((e) => {
        patchComment(comment.id, before);
        setNotice(e.code === "trial_expired" ? "Your trial has ended, so changes are paused. Pick a plan to continue." : e.message);
      });
  };

  const archive = (comment, archived) =>
    save
      .run(() => api("update_comment", { commentId: comment.id, archived: archived ? "true" : "false" }))
      .then(() => {
        dropComment(comment.id);
        setState((s) => ({ ...s, total: Math.max(0, s.total + (archived ? -1 : 1)) }));
      })
      .catch((e) => setNotice(e.message));

  const postReply = async (comment, text, file) => {
    const data = await api("add_reply", { commentId: comment.id, text }, file);
    const reply = (data && data.reply) || { text, date: new Date().toISOString(), author: { name: cfg.wpUser.name }, attachments: [] };
    patchComment(comment.id, { replies: [...(comment.replies || []), reply], replyCount: (comment.replyCount || 0) + 1 });
  };

  const markAllSeen = () => {
    setMenu(null);
    api("mark_seen").then((d) => setSeenAt(d.seenAt)).catch((e) => setNotice(e.message));
  };

  // Client-side filters over the loaded page
  const q = search.trim().toLowerCase();
  const visible = useMemo(() => {
    return state.comments
      .filter((c) => !filters.priorities.length || filters.priorities.includes(c.priority || "normal"))
      .filter((c) => !filters.pages.length || filters.pages.includes(c.slug))
      .filter((c) => !filters.tags.length || (c.tags || []).some((t) => filters.tags.includes(t)))
      .filter((c) => !q || ((c.text || "") + " " + (c.title || "")).toLowerCase().includes(q))
      .sort(SORTERS[sort]);
  }, [state.comments, filters, q, sort]);

  const statusMap = useMemo(() => Object.fromEntries(state.statuses.map((s) => [s.key, s])), [state.statuses]);
  const filtersCount = filters.pages.length + filters.priorities.length + filters.tags.length;
  const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const resetFilters = () => {
    setFilters({ pages: [], priorities: [], tags: [] });
    setSearch("");
    setSelected(allKeys);
  };
  const toggleStatus = (key) => {
    const base = allSelected ? [] : effectiveSelected;
    const next = base.includes(key) ? base.filter((k) => k !== key) : [...base, key];
    // Deselecting the last one falls back to the full inbox
    setSelected(next.length ? next : allKeys);
  };
  const isUnseen = (c) => new Date(c.date).getTime() / 1000 > seenAt;
  const selectedLabels = allSelected ? [] : effectiveSelected.map((k) => (statusMap[k] || {}).label || k);
  const currentLabel = selectedLabels.length ? selectedLabels.join(" or ") : "your inbox";
  const totalForTab = allSelected ? state.total : effectiveSelected.reduce((n, k) => n + (state.counts[k] || 0), 0);
  const canLoadMore = state.comments.length < (state.filtered || 0);

  const tabs = [{ key: "all", label: showArchived ? "Archived" : "All", count: state.total, dot: null, on: allSelected }].concat(
    showArchived ? [] : state.statuses.map((s) => ({ key: s.key, label: s.label, count: state.counts[s.key] || 0, dot: s.dot, on: !allSelected && effectiveSelected.includes(s.key) }))
  );

  return (
    <Frame cfg={cfg} title="Feedback" save={save}>
      {notice && <Notice onClose={() => setNotice("")}>{notice}</Notice>}

      {/* Filter bar */}
      <div className="sc-filterbar">
        <div className="sc-tabs">
          {tabs.map((t) => (
            <button key={t.key} type="button" className={cx("sc-tab", t.on && "sc-tab-active")} aria-pressed={t.on ? "true" : "false"} title={t.key === "all" ? "Show every status" : "Click to add or remove this status from the view"} onClick={() => (t.key === "all" ? setSelected(allKeys) : toggleStatus(t.key))}>
              {t.dot && <span className="sc-dot" style={{ background: t.dot }} />}
              {t.label}
              <span className="sc-tab-count sc-mono">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="sc-anchor">
          <button type="button" className={cx("sc-toolbtn", filtersCount && "sc-toolbtn-on")} onClick={() => setMenu(menu === "filters" ? null : "filters")}>
            <Icon name="funnel" size={15} stroke={1.8} />
            Filters
            {filtersCount > 0 && <span className="sc-toolbtn-badge sc-mono">{filtersCount}</span>}
            <Icon name="chevronDown" size={12} stroke={2} />
          </button>
          <Panel open={menu === "filters"} onClose={() => setMenu(null)} width={340} className="sc-filters">
            <FilterGroup label="Page">
              {state.slugs.length === 0 && <span className="sc-hint">No pages yet</span>}
              {state.slugs.map((s) => (
                <FilterChip key={s} on={filters.pages.includes(s)} onClick={() => setFilters({ ...filters, pages: toggleIn(filters.pages, s) })} mono>
                  {s}
                </FilterChip>
              ))}
            </FilterGroup>
            <FilterGroup label="Priority">
              {PRIORITIES.map((p) => (
                <FilterChip key={p} on={filters.priorities.includes(p)} onClick={() => setFilters({ ...filters, priorities: toggleIn(filters.priorities, p) })} dot={PRIO_DOT[p]}>
                  {PRIO_LABEL[p]}
                </FilterChip>
              ))}
            </FilterGroup>
            {state.flags.tags && (
              <FilterGroup label="Tags">
                {state.tags.length === 0 && <span className="sc-hint">No tags yet</span>}
                {state.tags.map((t) => (
                  <FilterChip key={t.name} on={filters.tags.includes(t.name)} onClick={() => setFilters({ ...filters, tags: toggleIn(filters.tags, t.name) })}>
                    #{t.name}
                  </FilterChip>
                ))}
              </FilterGroup>
            )}
            <div className="sc-filters-foot">
              <a onClick={resetFilters}>Clear filters</a>
              <a onClick={() => setMenu(null)} className="sc-strong">Done</a>
            </div>
          </Panel>
        </div>

        <div className={cx("sc-search", (searchOpen || search) && "sc-search-open")} onClick={() => setSearchOpen(true)}>
          <Icon name="search" size={15} stroke={1.8} />
          {(searchOpen || search) && (
            <input
              autoFocus
              value={search}
              placeholder="Search feedback"
              onChange={(e) => setSearch(e.target.value)}
              onBlur={() => !search && setSearchOpen(false)}
            />
          )}
        </div>

        <div className="sc-anchor">
          <button type="button" className="sc-toolbtn sc-toolbtn-icon" title={SORTS[sort]} onClick={() => setMenu(menu === "sort" ? null : "sort")}>
            <Icon name="sort" size={15} stroke={1.8} />
            <Icon name="chevronDown" size={12} stroke={2} />
          </button>
          <Panel open={menu === "sort"} onClose={() => setMenu(null)} align="right" width={190}>
            {Object.keys(SORTS).map((k) => (
              <MenuItem key={k} active={sort === k} onClick={() => { setSort(k); setMenu(null); }}>
                {SORTS[k]}
              </MenuItem>
            ))}
          </Panel>
        </div>

        <div className="sc-viewtoggle">
          <button type="button" title="Cards" className={cx("sc-viewtoggle-btn", density === "grid" && "sc-viewtoggle-on")} onClick={() => setDensity("grid")}>
            <Icon name="grid" size={15} stroke={1.8} />
          </button>
          <button type="button" title="Board" className={cx("sc-viewtoggle-btn", density === "board" && "sc-viewtoggle-on")} onClick={() => setDensity("board")}>
            <Icon name="board" size={15} stroke={1.8} />
          </button>
        </div>

        <div className="sc-anchor">
          <button type="button" className="sc-toolbtn sc-toolbtn-icon" title="More" onClick={() => setMenu(menu === "more" ? null : "more")}>
            <Icon name="dots" size={16} stroke={1.8} />
          </button>
          <Panel open={menu === "more"} onClose={() => setMenu(null)} align="right" width={220}>
            <MenuItem icon="eye" onClick={markAllSeen}>Mark all as seen</MenuItem>
            {cfg.canManage && state.flags.modern && (
              <MenuItem icon="archive" onClick={() => { setShowArchived(!showArchived); setMenu(null); }}>
                {showArchived ? "Show live feedback" : "Show archived"}
              </MenuItem>
            )}
            <MenuItem icon="external" onClick={() => { setMenu(null); openDashboard().catch((e) => setNotice(e.message)); }}>Open on the dashboard</MenuItem>
          </Panel>
        </div>
      </div>

      {/* Locked (trial expired) */}
      {locked && (
        <div className="sc-locked">
          <span className="sc-locked-icon"><Icon name="lock" size={18} stroke={1.8} /></span>
          <div className="sc-locked-copy">
            <div className="sc-strong">Your trial ended. Feedback is still here, replies and status changes are paused.</div>
            <div className="sc-muted">Pick a plan to keep working with your clients from WordPress.</div>
          </div>
          {cfg.canManage && <Button onClick={() => openUpgrade().catch((e) => setNotice(e.message))}>See plans</Button>}
        </div>
      )}

      {state.error && (
        <div className="sc-empty">
          <span className="sc-empty-icon"><Icon name="warning" size={20} stroke={1.6} /></span>
          <div className="sc-strong">Could not load feedback</div>
          <div className="sc-muted">{state.error}</div>
          <Button variant="outline" size="sm" onClick={refresh}>Try again</Button>
        </div>
      )}

      {state.loading && !state.error && (
        <div className="sc-grid">
          {[0, 1, 2, 3].map((i) => <div key={i} className="sc-skeleton-card" />)}
        </div>
      )}

      {!state.loading && !state.error && density === "board" && (
        <div className={cx("sc-board", locked && "sc-lockedarea")}>
          {state.statuses.map((s) => {
            const items = state.comments
              .filter((c) => c.status === s.key)
              .filter((c) => visible.includes(c));
            return (
              <div key={s.key} className="sc-board-col">
                <div className="sc-board-head">
                  <span className="sc-dot" style={{ background: s.dot }} />
                  {s.label}
                  <span className="sc-mono sc-muted">{items.length}</span>
                </div>
                {items.map((c) => (
                  <CommentCard
                    key={c.id}
                    comment={c}
                    statuses={state.statuses}
                    statusMap={statusMap}
                    tags={state.tags}
                    flags={state.flags}
                    unseen={isUnseen(c)}
                    archivedView={showArchived}
                    onUpdate={update}
                    onArchive={archive}
                    onReply={postReply}
                    onLightbox={setLightbox}
                    onNotice={setNotice}
                    onTagCreated={(tag) => setState((s) => ({ ...s, tags: s.tags.some((t) => t.name === tag.name) ? s.tags : [...s.tags, tag] }))}
                  />
                ))}
                {items.length === 0 && <div className="sc-board-empty">Nothing here</div>}
              </div>
            );
          })}
        </div>
      )}

      {!state.loading && !state.error && density === "grid" && visible.length > 0 && (
        <>
          <div className={cx("sc-grid", locked && "sc-lockedarea")}>
            {visible.map((c) => (
              <CommentCard
                key={c.id}
                comment={c}
                statuses={state.statuses}
                statusMap={statusMap}
                tags={state.tags}
                flags={state.flags}
                unseen={isUnseen(c)}
                archivedView={showArchived}
                onUpdate={update}
                onArchive={archive}
                onReply={postReply}
                onLightbox={setLightbox}
                onNotice={setNotice}
                onTagCreated={(tag) => setState((s) => ({ ...s, tags: s.tags.some((t) => t.name === tag.name) ? s.tags : [...s.tags, tag] }))}
              />
            ))}
          </div>
          <div className="sc-pager">
            <span>Showing {visible.length} of {Math.max(totalForTab, visible.length)}</span>
            {canLoadMore && <Button variant="outline" size="sm" loading={loadingMore} onClick={loadMore}>Load more</Button>}
          </div>
        </>
      )}

      {!state.loading && !state.error && density === "grid" && visible.length === 0 && (
        state.total === 0 && !showArchived && !q && filtersCount === 0 ? (
          <div className="sc-empty">
            <span className="sc-empty-icon"><Icon name="chat" size={20} stroke={1.6} /></span>
            <div className="sc-strong">No feedback yet</div>
            <div className="sc-muted">Open your site, click the widget and leave the first note yourself. It shows up here within seconds.</div>
            <div className="sc-empty-actions">
              <Button onClick={() => window.open(appendQuery(cfg.site.url, "feedback", "true"), "_blank")} iconRight="external">Open your site</Button>
              {cfg.canManage && <Button variant="outline" onClick={() => openDashboard("/app/members").catch((e) => setNotice(e.message))}>Invite a client</Button>}
            </div>
          </div>
        ) : (
          <div className="sc-empty">
            <span className="sc-empty-icon"><Icon name="chat" size={20} stroke={1.6} /></span>
            <div className="sc-strong">Nothing in {currentLabel}</div>
            <a onClick={resetFilters} className="sc-link">Show all feedback</a>
          </div>
        )
      )}

      {lightbox && (
        <div className="sc-lightbox" onClick={() => setLightbox(null)}>
          <button type="button" className="sc-lightbox-close" aria-label="Close"><Icon name="x" size={18} stroke={2} /></button>
          <img src={lightbox} alt="Screenshot" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </Frame>
  );
}

function FilterGroup({ label, children }) {
  return (
    <div className="sc-filters-group">
      <div className="sc-eyebrow">{label}</div>
      <div className="sc-chiprow">{children}</div>
    </div>
  );
}

function FilterChip({ on, onClick, dot, mono, children }) {
  return (
    <button type="button" className={cx("sc-fchip", on && "sc-fchip-on", mono && "sc-mono")} onClick={onClick}>
      {dot && <span className="sc-dot" style={{ background: dot }} />}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- card
function CommentCard({ comment: c, statuses, statusMap, tags, flags, unseen, archivedView, onUpdate, onArchive, onReply, onLightbox, onNotice, onTagCreated }) {
  const [menu, setMenu] = useState(null); // menu | prio | status | tags
  const [briefOpen, setBriefOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [newTag, setNewTag] = useState("");
  const fileRef = useRef(null);
  const textRef = useRef(null);
  // Auto-grow sets an inline height while typing; drop it whenever the box
  // closes so the collapsed box returns to its one-line size
  useEffect(() => {
    if (!replying && textRef.current) textRef.current.style.height = "";
  }, [replying]);
  const teamOnly = c.visibility === "team";
  const status = statusMap[c.status] || { label: c.status, dot: "#9E9E9E" };
  const brief = c.brief && c.brief.status === "ready" ? c.brief : null;
  const briefPending = c.brief && c.brief.status === "pending";
  const html = useMemo(() => renderMarkdownLite(c.text), [c.text]);
  const meta = c.metadata || {};
  const selector = elementSelector(c);
  const replies = c.replies || [];

  const submitReply = async () => {
    if (!replyText.trim() && !replyFile) return;
    setPosting(true);
    try {
      await onReply(c, replyText.trim(), replyFile);
      setReplyText("");
      setReplyFile(null);
      setReplying(false);
    } catch (e) {
      onNotice(e.message);
    } finally {
      setPosting(false);
    }
  };

  const copyLink = () => {
    setMenu(null);
    navigator.clipboard && navigator.clipboard.writeText(siteLink(c)).catch(() => {});
  };

  const setTags = (next) => onUpdate(c, { tags: next });
  const addNewTag = () => {
    const name = newTag.trim().toLowerCase().replace(/^#/, "");
    if (!name) return;
    onTagCreated({ name, color: "gray" });
    setTags([...new Set([...(c.tags || []), name])]);
    setNewTag("");
  };

  return (
    <article className="sc-comment" data-comment-id={c.id}>
      {teamOnly && (
        <div className="sc-teamline" role="note" tabIndex={0} title="Only the team sees this comment"><span><Icon name="users" size={12} stroke={1.8} />Team only</span></div>
      )}

      <div className="sc-comment-head">
        <div className="sc-comment-tools">
          {unseen && <span className="sc-newpill" title="New since your last visit">New</span>}
          <div className="sc-anchor">
            <button type="button" className="sc-iconbtn" aria-label="More" onClick={() => setMenu(menu === "menu" ? null : "menu")}>
              <Icon name="dots" size={18} stroke={1.6} />
            </button>
            <Panel open={menu === "menu"} onClose={() => setMenu(null)} align="right" width={190}>
              <span className="sc-panel-title">Comment #{c.commentNumber}</span>
              <MenuItem icon="copy" onClick={copyLink}>Copy link</MenuItem>
              <MenuItem icon="external" onClick={() => { setMenu(null); window.open(siteLink(c), "_blank"); }}>View on site</MenuItem>
              <MenuItem icon="code" onClick={() => { setTechOpen(!techOpen); setMenu(null); }}>Technical info</MenuItem>
              {flags.tags && <MenuItem icon="hash" onClick={() => setMenu("tags")}>Add tag</MenuItem>}
              {cfg.canManage && flags.modern && !archivedView && <MenuItem icon="archive" onClick={() => { setMenu(null); onArchive(c, true); }}>Archive</MenuItem>}
              {cfg.canManage && flags.modern && archivedView && <MenuItem icon="archive" onClick={() => { setMenu(null); onArchive(c, false); }}>Restore</MenuItem>}
            </Panel>
            <Panel open={menu === "tags"} onClose={() => setMenu(null)} align="right" width={220}>
              <span className="sc-panel-title">Add tag</span>
              {tags.filter((t) => !(c.tags || []).includes(t.name)).map((t) => (
                <MenuItem key={t.name} onClick={() => { setTags([...(c.tags || []), t.name]); setMenu(null); }}>
                  <span className="sc-dot" style={{ background: t.hex, marginRight: 8 }} />#{t.name}
                </MenuItem>
              ))}
              {cfg.canManage && (
                <div className="sc-newtag">
                  <input value={newTag} placeholder="new-tag" onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNewTag()} />
                  <button type="button" onClick={addNewTag}>Add</button>
                </div>
              )}
            </Panel>
          </div>
        </div>
        {c.title && <div className="sc-comment-title">{c.title}</div>}
        <div className="sc-comment-text" dangerouslySetInnerHTML={{ __html: html }} />
      </div>

      {/* Few comments have a tag, so there is no row until one does */}
      {flags.tags && (c.tags || []).length > 0 && (
        <div className="sc-comment-tags">
          {c.tags.map((t) => {
            const def = tags.find((x) => x.name === t);
            return (
              <button key={t} type="button" className="sc-tag" style={def ? { color: def.hex, background: def.hex + "1A" } : undefined} title="Remove tag" onClick={() => setTags(c.tags.filter((x) => x !== t))}>
                #{t}
              </button>
            );
          })}
        </div>
      )}

      {/* attribution row */}
      <div className="sc-comment-attr">
        {brief || briefPending ? (
          <button type="button" className="sc-brief-toggle" onClick={() => setBriefOpen(!briefOpen)}>
            <span className={cx("sc-chevron", briefOpen && "sc-chevron-open")}><Icon name="chevronDown" size={13} stroke={2} /></span>
            <span className="sc-brief-spark"><Icon name="sparkle" size={13} stroke={1.8} /></span>
            <span className="sc-brief-eyebrow-text">Dev brief</span>
          </button>
        ) : (
          <span className="sc-mono sc-comment-slug" title="Page">{c.slug}</span>
        )}
        <span className="sc-serif sc-comment-author">— {c.author && c.author.name}</span>
      </div>

      {briefOpen && (brief || briefPending) && (
        <div className="sc-brief">
          <div className="sc-brief-head">
            <span className="sc-brief-eyebrow"><span className="sc-brief-spark"><Icon name="sparkle" size={13} stroke={1.8} /></span><span className="sc-brief-eyebrow-text">{brief ? "Written by AI" : "Writing…"}</span></span>
            {brief && (
              <button type="button" className="sc-iconbtn sc-iconbtn-sm" title="Copy brief" onClick={() => navigator.clipboard && navigator.clipboard.writeText([brief.title, brief.summary, brief.suggestedFix ? "Likely fix: " + brief.suggestedFix : ""].filter(Boolean).join("\n\n")).catch(() => {})}>
                <Icon name="copy" size={14} stroke={1.6} />
              </button>
            )}
          </div>
          {brief ? (
            <div>
              <div className="sc-brief-title">{brief.title}</div>
              <div className="sc-brief-body" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(brief.summary || "") }} />
              {brief.suggestedFix && (
                <div className="sc-brief-body"><span className="sc-muted">Likely fix:</span> <span dangerouslySetInnerHTML={{ __html: renderMarkdownLite(brief.suggestedFix) }} /></div>
              )}
              <div className="sc-brief-facts sc-mono">
                <Icon name="code" size={13} stroke={1.6} />
                {selector && <span>{selector}</span>}
                {meta.viewport && <span>{meta.viewport}</span>}
                {(meta.browser || meta.os) && <span>{[meta.browser, meta.os].filter(Boolean).join(" · ")}</span>}
                <span>{c.slug}</span>
              </div>
            </div>
          ) : (
            <div>
              <div className="sc-brief-body">Simple Commenter is writing the brief for this comment<span className="sc-caret" /></div>
              <div className="sc-shimmer" />
            </div>
          )}
        </div>
      )}

      {techOpen && (
        <div className="sc-tech">
          <span className="sc-muted">Platform</span><span>{meta.os || "—"}</span>
          <span className="sc-muted">Browser</span><span>{[meta.browser, meta.browserVersion].filter(Boolean).join(" ") || "—"}</span>
          <span className="sc-muted">Viewport</span><span className="sc-mono">{meta.viewport || "—"}</span>
          <span className="sc-muted">Language</span><span>{meta.language || "—"}</span>
          <span className="sc-muted">Timezone</span><span>{meta.timezone || "—"}</span>
          <span className="sc-muted">Element</span><span className="sc-mono">{selector || (c.element && c.element.xpath) || "—"}</span>
          {Array.isArray(meta.consoleErrors) && meta.consoleErrors.length > 0 && (
            <>
              <span className="sc-muted">Console errors</span>
              <span className="sc-errors">
                {meta.consoleErrors.map((e, i) => (
                  <span key={i} className="sc-mono sc-error-line">
                    {formatErrorOffset(e.at)} {e.message}
                    {e.source ? " (" + shortSource(e.source) + (e.line ? ":" + e.line : "") + ")" : ""}
                  </span>
                ))}
              </span>
            </>
          )}
        </div>
      )}

      {c.screenshot && c.screenshot.url && (
        <button type="button" className="sc-shot" onClick={() => onLightbox(c.screenshot.url)}>
          <span className="sc-shot-thumb" style={{ backgroundImage: 'url("' + (c.screenshot.thumbnailUrl || c.screenshot.url) + '")' }} />
          View Screenshot
        </button>
      )}

      {c.attachments && c.attachments.length > 0 && (
        <div className="sc-files">
          {c.attachments.map((a) => <FileChip key={a.id || a.url} file={a} />)}
        </div>
      )}

      {replies.length > 0 && (
        <div className="sc-replies">
          {replies.map((r, i) => (
            <div key={r.id || i} className="sc-reply">
              <p dangerouslySetInnerHTML={{ __html: renderMarkdownLite(r.text) }} />
              {r.attachments && r.attachments.length > 0 && (
                <div className="sc-files">{r.attachments.map((a) => <FileChip key={a.id || a.url} file={a} />)}</div>
              )}
              <div className="sc-reply-meta">
                <i className="sc-serif">— {r.author && r.author.name}</i>
                <span className="sc-mono">{timeAgo(r.date)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reply box: one element in both states so the text never moves.
          Opens on focus, closes on blur when empty (the footer animates). */}
      <div
        className={cx("sc-replybox", replying && "sc-replybox-open")}
        onClick={() => { if (!replying) { setReplying(true); setTimeout(() => textRef.current && textRef.current.focus(), 0); } }}
        onBlur={(e) => {
          // Deferred so a click on Post / attach inside the box keeps it open
          // (Safari does not focus buttons, so relatedTarget alone is not enough)
          const box = e.currentTarget;
          setTimeout(() => {
            if (box.contains(document.activeElement)) return;
            if (!(textRef.current && textRef.current.value.trim()) && !replyFile && !posting) setReplying(false);
          }, 120);
        }}
      >
        <div className="sc-replybox-row">
          <textarea
            ref={textRef}
            rows={1}
            value={replyText}
            placeholder="Add a reply…"
            onFocus={() => setReplying(true)}
            onChange={(e) => {
              setReplyText(e.target.value);
              // Grow with the text; min-height handles the collapsed / open floor
              e.target.style.height = "auto";
              e.target.style.height = e.target.scrollHeight + "px";
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submitReply();
              if (e.key === "Escape" && !replyText.trim() && !replyFile) { setReplying(false); e.target.blur(); }
            }}
          />
          {!replying && <span className="sc-iconbtn sc-replybox-clip"><Icon name="paperclip" size={16} stroke={1.6} /></span>}
        </div>
        {replyFile && (
          <div className="sc-replyfile">
            <Icon name="paperclip" size={13} stroke={1.8} />
            <span>{replyFile.name}</span>
            <button type="button" onClick={() => setReplyFile(null)} aria-label="Remove file"><Icon name="x" size={12} stroke={2.2} /></button>
          </div>
        )}
        <div className="sc-replybox-foot" aria-hidden={replying ? "false" : "true"}>
          <div className="sc-replybox-foot-inner">
            <span className="sc-replybox-tools">
              <button type="button" className="sc-iconbtn" title="Attach image or PDF" tabIndex={replying ? 0 : -1} onClick={() => fileRef.current && fileRef.current.click()}>
                <Icon name="paperclip" size={18} stroke={1.6} />
              </button>
              <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={(e) => setReplyFile(e.target.files && e.target.files[0])} />
              <button type="button" className="sc-textbtn" tabIndex={replying ? 0 : -1} onClick={() => { setReplying(false); setReplyText(""); setReplyFile(null); }}>Cancel</button>
            </span>
            <Button size="sm" loading={posting} tabIndex={replying ? 0 : -1} onClick={submitReply}>Post</Button>
          </div>
        </div>
      </div>

      {/* footer */}
      <div className="sc-comment-foot">
        <div className="sc-anchor sc-comment-foot-left">
          <button type="button" className="sc-prio" onClick={() => setMenu(menu === "prio" ? null : "prio")}>
            <span className="sc-dot" style={{ background: PRIO_DOT[c.priority || "normal"] }} />
            {PRIO_LABEL[c.priority || "normal"]}
            <Icon name="chevronDown" size={12} stroke={2} className="sc-faded" />
          </button>
          <span className="sc-mono sc-muted">{timeAgo(c.date)}</span>
          <Panel open={menu === "prio"} onClose={() => setMenu(null)} up width={176}>
            <span className="sc-eyebrow sc-panel-eyebrow">Priority</span>
            {PRIORITIES.map((p) => (
              <MenuItem key={p} active={(c.priority || "normal") === p} onClick={() => { setMenu(null); onUpdate(c, { priority: p }); }}>
                <span className="sc-dot" style={{ background: PRIO_DOT[p], marginRight: 8 }} />{PRIO_LABEL[p]}
              </MenuItem>
            ))}
          </Panel>
        </div>
        <div className="sc-anchor sc-comment-foot-right">
          <button type="button" className="sc-statusbtn" onClick={() => setMenu(menu === "status" ? null : "status")}>
            <span className="sc-dot" style={{ background: status.dot }} />
            {status.label}
            <Icon name="chevronUpDown" size={12} stroke={2} className="sc-faded" />
          </button>
          {flags.visibility && cfg.canManage && (
            <button type="button" className="sc-statusbtn" aria-label={teamOnly ? "Show comment to everyone" : "Make comment team only"} title={teamOnly ? "Only the team sees this. Click to show clients." : "Everyone sees this. Click to hide from clients."} onClick={() => onUpdate(c, { visibility: teamOnly ? "all" : "team" })}>
              <Icon name={teamOnly ? "lock" : "users"} size={15} stroke={1.6} />
              {teamOnly ? "Team only" : "Everyone"}
            </button>
          )}
          <a className="sc-eyebtn" href={siteLink(c)} target="_blank" rel="noopener noreferrer" aria-label="View comment on page" title="View comment on page">
            <Icon name="eye" size={15} stroke={1.6} />
          </a>
          <Panel open={menu === "status"} onClose={() => setMenu(null)} align="right" up width={176}>
            <span className="sc-eyebrow sc-panel-eyebrow">Status</span>
            {statuses.map((s) => (
              <MenuItem key={s.key} active={c.status === s.key} onClick={() => { setMenu(null); if (s.key !== c.status) onUpdate(c, { status: s.key }); }}>
                <span className="sc-dot" style={{ background: s.dot, marginRight: 8 }} />{s.label}
              </MenuItem>
            ))}
          </Panel>
        </div>
      </div>
    </article>
  );
}

function FileChip({ file }) {
  const isImage = (file.type || "").startsWith("image/");
  return (
    <a className="sc-filechip" href={file.url || "#"} target="_blank" rel="noopener noreferrer">
      <Icon name={isImage ? "photo" : "file"} size={13} stroke={1.8} />
      <span className="sc-filechip-name">{file.name || "attachment"}</span>
      {file.size ? <span className="sc-mono sc-muted">{formatSize(file.size)}</span> : null}
    </a>
  );
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

// "+4.2s" offset since page load for a captured console error
function formatErrorOffset(ms) {
  const n = typeof ms === "number" && ms >= 0 ? ms : 0;
  return n < 1000 ? "+" + n + "ms" : "+" + (n / 1000).toFixed(1) + "s";
}

// Script filename without the origin
function shortSource(source) {
  if (!source) return "";
  const parts = String(source).split("?")[0].split("/").filter(Boolean);
  return parts[parts.length - 1] || String(source);
}

function elementSelector(c) {
  const el = c.element || {};
  if (el.selector) return el.selector;
  const f = el.fingerprint;
  if (!f || !f.tagName) return "";
  let s = String(f.tagName).toLowerCase();
  if (f.id) s += "#" + f.id;
  else if (f.stableClassName) s += "." + String(f.stableClassName).trim().split(/\s+/)[0];
  else if (f.className) s += "." + String(f.className).trim().split(/\s+/)[0];
  return s;
}
