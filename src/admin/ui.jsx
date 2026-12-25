// Shared UI primitives for the admin app. Visual language mirrors the
// Simple Commenter dashboard: Poppins, gray ramp, ring-1 gray-900/10 cards,
// black pill primaries, hover via background (never a darker ring).

const { useState, useEffect, useRef, useCallback } = wp.element;

export const cx = (...parts) => parts.filter(Boolean).join(" ");

// ---------------------------------------------------------------- icons
// Heroicons outline paths (24 viewBox). Keep this the only icon source.
const PATHS = {
  chat: "M12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3Z",
  funnel: "M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 0 1-.659 1.591l-5.432 5.432a2.25 2.25 0 0 0-.659 1.591v2.927a2.25 2.25 0 0 1-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 0 0-.659-1.591L3.659 7.409A2.25 2.25 0 0 1 3 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0 1 12 3Z",
  search: "m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z",
  sort: "M3 7.5 7.5 3m0 0L12 7.5M7.5 3v13.5m13.5 0L16.5 21m0 0L12 16.5m4.5 4.5V7.5",
  chevronDown: "m19.5 8.25-7.5 7.5-7.5-7.5",
  chevronUpDown: "M8.25 15 12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9",
  dots: "M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM18.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z",
  eye: "M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  external: "M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25",
  paperclip: "m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13",
  sparkle: "M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z",
  check: "m4.5 12.75 6 6 9-13.5",
  lock: "M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z",
  clock: "M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  archive: "m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z",
  copy: "M15.666 3.888A2.25 2.25 0 0 0 13.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 0 1-.75.75H9a.75.75 0 0 1-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 0 1 1.927-.184",
  code: "M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5",
  hash: "M5.25 8.25h15m-16.5 7.5h15m-1.8-13.5-3.9 19.5m-2.1-19.5-3.9 19.5",
  x: "M6 18 18 6M6 6l12 12",
  userPlus: "M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z",
  users: "M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z",
  pin: "M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z",
  idCard: "M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Zm6-10.125a1.875 1.875 0 1 1-3.75 0 1.875 1.875 0 0 1 3.75 0Zm1.294 6.336a6.721 6.721 0 0 1-3.17.789 6.721 6.721 0 0 1-3.168-.789 3.376 3.376 0 0 1 6.338 0Z",
  warning: "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z",
  photo: "m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z",
  file: "M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z",
  grid: "M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z",
  board: "M9 4.5v15m6-15v15M3.75 4.5h16.5c.621 0 1.125.504 1.125 1.125v12.75c0 .621-.504 1.125-1.125 1.125H3.75c-.621 0-1.125-.504-1.125-1.125V5.625c0-.621.504-1.125 1.125-1.125Z",
  arrowLeft: "M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18",
};

export function Icon({ name, size = 16, stroke = 1.6, className, style }) {
  const d = PATHS[name];
  if (!d) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

// ---------------------------------------------------------------- buttons
export function Button({
  variant = "black", // black | outline | secondary | red | ghost
  size = "md", // sm | md
  block,
  loading,
  disabled,
  icon,
  iconRight,
  className,
  children,
  type = "button",
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx("sc-btn", "sc-btn-" + variant, "sc-btn-" + size, block && "sc-btn-block", loading && "sc-btn-loading", className)}
      {...rest}
    >
      {loading && <span className="sc-spinner sc-spinner-btn" />}
      {!loading && icon && <Icon name={icon} size={size === "sm" ? 13 : 14} stroke={1.8} />}
      <span className="sc-btn-label">{children}</span>
      {!loading && iconRight && <Icon name={iconRight} size={size === "sm" ? 13 : 14} stroke={1.8} />}
    </button>
  );
}

export function Spinner({ size = 16 }) {
  return <span className="sc-spinner" style={{ width: size, height: size }} />;
}

// ---------------------------------------------------------------- form bits
export function Field({ label, hint, children, className }) {
  return (
    <div className={cx("sc-field", className)}>
      {label && <label className="sc-label">{label}</label>}
      {children}
      {hint && <div className="sc-hint">{hint}</div>}
    </div>
  );
}

export function Input(props) {
  return <input {...props} className={cx("sc-input", props.className)} />;
}

export function Select(props) {
  return <select {...props} className={cx("sc-input sc-select", props.className)} />;
}

export function Toggle({ on, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on ? "true" : "false"}
      aria-label={label}
      disabled={disabled}
      className={cx("sc-toggle", on && "sc-toggle-on", disabled && "sc-toggle-disabled")}
      onClick={() => !disabled && onChange && onChange(!on)}
    >
      <span className="sc-toggle-knob" />
    </button>
  );
}

// Radio card used by Access and the wizard (dashboard ChoiceCard twin)
export function ChoiceCard({ title, description, selected, onClick, disabled }) {
  return (
    <button
      type="button"
      className={cx("sc-choice", selected && "sc-choice-selected", disabled && "sc-choice-disabled")}
      onClick={() => !disabled && onClick && onClick()}
      aria-pressed={selected ? "true" : "false"}
      disabled={disabled}
    >
      <span className="sc-choice-check">{selected && <Icon name="check" size={11} stroke={3} />}</span>
      <span className="sc-choice-title">{title}</span>
      <span className="sc-choice-desc">{description}</span>
    </button>
  );
}

// Checkbox chip for role pickers
export function Chip({ on, onClick, locked, children, mono }) {
  return (
    <button
      type="button"
      className={cx("sc-chip", on && "sc-chip-on", locked && "sc-chip-locked", mono && "sc-mono")}
      onClick={() => !locked && onClick && onClick()}
      disabled={locked}
    >
      <span className="sc-chip-box">{on && <Icon name="check" size={10} stroke={3} />}</span>
      {children}
      {locked && <Icon name="lock" size={11} stroke={2} />}
    </button>
  );
}

// Segmented pill control (Sign in / Create account, registration modes)
export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cx("sc-segmented", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={cx("sc-segmented-item", value === o.value && "sc-segmented-active")}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- layout
export function SettingsSection({ title, description, aside, children }) {
  return (
    <section className="sc-section">
      <div className="sc-section-side">
        <h2 className="sc-section-title">{title}</h2>
        {description && <p className="sc-section-desc">{description}</p>}
        {aside && <div className="sc-section-aside">{aside}</div>}
      </div>
      <div className="sc-section-card">{children}</div>
    </section>
  );
}

export function Card({ className, children, ...rest }) {
  return (
    <div className={cx("sc-card", className)} {...rest}>
      {children}
    </div>
  );
}

export function FooterLine({ cfg }) {
  return (
    <div className="sc-footer">
      <span>Simple Commenter {cfg.version}</span>
      <a href={cfg.docsUrl} target="_blank" rel="noopener noreferrer">Docs</a>
      <a href={cfg.supportUrl} target="_blank" rel="noopener noreferrer">Support</a>
      <a href={cfg.dashboardUrl + "/roadmap"} target="_blank" rel="noopener noreferrer">What's new</a>
    </div>
  );
}

// ---------------------------------------------------------------- popovers
export function useClickOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [ref, onOutside, active]);
}

// Absolutely positioned panel anchored to its parent (.sc-anchor)
export function Panel({ open, onClose, align = "left", up, width, className, children }) {
  const ref = useRef(null);
  useClickOutside(ref, onClose, open);
  if (!open) return null;
  return (
    <div
      ref={ref}
      className={cx("sc-panel", "sc-panel-" + align, up && "sc-panel-up", className)}
      style={width ? { width } : undefined}
    >
      {children}
    </div>
  );
}

export function MenuItem({ icon, onClick, active, children, danger }) {
  return (
    <button type="button" className={cx("sc-menu-item", active && "sc-menu-item-active", danger && "sc-menu-item-danger")} onClick={onClick}>
      {icon && <Icon name={icon} size={15} stroke={1.8} />}
      <span>{children}</span>
    </button>
  );
}

// ---------------------------------------------------------------- feedback
// Autosave state machine: idle → saving → saved (1.8s) → idle, or error.
export function useSave() {
  const [state, setState] = useState("idle");
  const [retry, setRetry] = useState(null);
  const timer = useRef(null);

  // Saves run one at a time: overlapping writes to the same project document
  // make the API reject the second one, so quick successive clicks are queued.
  const queue = useRef(Promise.resolve());

  const run = useCallback((fn) => {
    clearTimeout(timer.current);
    setState("saving");
    setRetry(() => fn);
    const task = queue.current.then(fn, fn);
    queue.current = task.catch(() => {});
    return task.then(
      (out) => {
        setState("saved");
        timer.current = setTimeout(() => setState("idle"), 1800);
        return out;
      },
      (e) => {
        setState("error");
        throw e;
      }
    );
  }, []);

  const retryLast = useCallback(() => {
    if (retry) run(retry).catch(() => {});
  }, [retry, run]);

  return { state, run, retryLast };
}

export function SaveChip({ save }) {
  if (!save || save.state === "idle") return null;
  const label = save.state === "saving" ? "Saving" : save.state === "saved" ? "Saved" : "Not saved.";
  return (
    <span className={cx("sc-savechip", "sc-savechip-" + save.state)}>
      <span className="sc-savechip-dot" />
      {label}
      {save.state === "error" && (
        <a onClick={save.retryLast} className="sc-savechip-retry">Retry</a>
      )}
    </span>
  );
}

export function Notice({ tone = "error", children, onClose }) {
  return (
    <div className={cx("sc-notice", "sc-notice-" + tone)} role="alert">
      <span>{children}</span>
      {onClose && (
        <button type="button" className="sc-notice-close" onClick={onClose} aria-label="Dismiss">
          <Icon name="x" size={12} stroke={2.2} />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- helpers
export function timeAgo(date) {
  const ms = Date.now() - new Date(date).getTime();
  if (!Number.isFinite(ms)) return "";
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return "now";
  if (m < 60) return m + "m";
  const h = Math.round(m / 60);
  if (h < 24) return h + "h";
  const d = Math.round(h / 24);
  if (d < 7) return d + "d";
  const w = Math.round(d / 7);
  if (w < 5) return w + "w";
  const mo = Math.round(d / 30);
  if (mo < 12) return mo + "mo";
  return Math.round(d / 365) + "y";
}

export function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const AVATARS = ["#FDE68A", "#BFDBFE", "#FBCFE8", "#BBF7D0", "#E9D5FF"];
export function Avatar({ name, index = 0 }) {
  return (
    <span className="sc-avatar" style={{ background: AVATARS[index % AVATARS.length] }}>
      {initials(name)}
    </span>
  );
}

export function formatDate(value) {
  if (!value) return "";
  const d = new Date(typeof value === "number" ? value * 1000 : value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function appendQuery(url, key, value) {
  if (!url) return url;
  const sep = url.includes("?") ? "&" : "?";
  return url + sep + key + "=" + encodeURIComponent(value);
}
