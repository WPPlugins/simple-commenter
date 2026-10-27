// Widget: on/off, appearance (light/dark, presets, colors), design (Classic
// or Pill), position, features, notifications. Every change autosaves through
// simco_save_settings (the plugin forwards to the domain settings API).

const { useState, useRef, useEffect, useMemo } = wp.element;
import { api, cfg, openUpgrade } from "./api";
import { Toggle, Segmented, SettingsSection, Icon, Notice, cx, useSave } from "./ui";
import { Frame } from "./Frame";

// Same presets the dashboard ships (src/components/common/radioItems.js)
const PRESETS = {
  default: { name: "Default", primary: "#F7D070", text: "#222222", border: "#E1E1E1", background: "#ffffff", iconStroke: "#222222" },
  sky: { name: "Sky", primary: "#62B0E8", text: "#222222", border: "#E1E1E1", background: "#ffffff", iconStroke: "#222222" },
  grass: { name: "Grass", primary: "#7BC47F", text: "#222222", border: "#E1E1E1", background: "#ffffff", iconStroke: "#222222" },
  dark: { name: "Dark", primary: "#F7D070", text: "#F7F7F7", border: "#3B3B3B", background: "#222222", iconStroke: "#D4C5A0", dark: true },
  sunset: { name: "Sunset", primary: "#f97316", text: "#1c1917", border: "#d6d3d1", background: "#fafaf9", iconStroke: "#7c2d12" },
  ocean: { name: "Ocean", primary: "#06b6d4", text: "#164e63", border: "#a5f3fc", background: "#ecfeff", iconStroke: "#164e63" },
  midnight: { name: "Midnight", primary: "#8b5cf6", text: "#e9d5ff", border: "#6d28d9", background: "#1e1b4b", iconStroke: "#ede9fe", dark: true },
  rose: { name: "Rose", primary: "#E66A6A", text: "#610404", border: "#FACDCD", background: "#FFEEEE", iconStroke: "#911111" },
  emerald: { name: "Emerald", primary: "#10b981", text: "#064e3b", border: "#6ee7b7", background: "#ecfdf5", iconStroke: "#065f46" },
  lavender: { name: "Lavender", primary: "#a855f7", text: "#581c87", border: "#d8b4fe", background: "#faf5ff", iconStroke: "#6b21a8" },
};
const PRESET_KEYS = ["primary", "text", "border", "background", "iconStroke"];
const PILL_TOKENS = [
  ["primary", "Primary"], ["text", "Text"], ["border", "Border"], ["background", "Background"], ["iconStroke", "Icon stroke"],
];
const POSITIONS = [
  { id: "bottom-left", label: "Left", pill: false }, { id: "bottom-center", label: "Center", pill: false }, { id: "bottom-right", label: "Right", pill: false },
  { id: "side-left", label: "Left edge", pill: true }, { id: "side-right", label: "Right edge", pill: true },
];
const ALIGN = { "bottom-right": 0, "bottom-center": 1, "bottom-left": 2, "side-right": 3, "side-left": 4 };
const ALIGN_TO_POS = ["bottom-right", "bottom-center", "bottom-left", "side-right", "side-left"];
const FEATURES = [
  ["drawing", "Drawing tools", "Reviewers can circle and draw on the page before posting."],
  ["screenshots", "Screenshots", "Every comment captures the screen as the reviewer saw it."],
  ["uploads", "File uploads", "Attach images and PDFs to comments and replies."],
  ["textHighlights", "Highlight text", "Click a word or drag across text to comment on exactly those words."],
  ["commentTitle", "Comment titles", "A short title field above the comment text."],
  ["metaData", "Technical details", "Browser, viewport and page data on every comment."],
  ["minimized", "Start minimized", "The widget opens collapsed until someone clicks it."],
];
const FREQUENCIES = [["hourly", "Hourly"], ["daily", "Daily"], ["weekly", "Weekly"]];

export function WidgetPage() {
  const save = useSave();
  const w = cfg.widget || {};
  const initialTheme = w.theme || {};
  const [error, setError] = useState("");
  const [active, setActive] = useState(w.active !== false);
  const [mode, setMode] = useState(initialTheme.mode === "dark" ? "dark" : "light");
  const [position, setPosition] = useState(w.modalPosition || ALIGN_TO_POS[w.modalAlign || 0] || "bottom-right");
  const [colors, setColors] = useState({
    primary: initialTheme.primary || "#F7D070",
    text: initialTheme.text || "#222222",
    border: initialTheme.border || "#E1E1E1",
    background: initialTheme.background || "#ffffff",
    iconStroke: initialTheme.iconStroke || initialTheme.text || "#222222",
  });
  const [preset, setPreset] = useState(initialTheme.themePreset && PRESETS[initialTheme.themePreset] ? initialTheme.themePreset : "custom");
  const [features, setFeatures] = useState(() => Object.fromEntries(FEATURES.map(([k]) => [k, w[k] !== false && (k === "commentTitle" || k === "minimized" ? !!w[k] : true)])));
  const [notify, setNotify] = useState({
    emailNotifications: !!w.emailNotifications,
    emailFrequency: w.emailFrequency || "daily",
    notifyOnOwnComments: !!w.notifyOnOwnComments,
  });
  const colorTimer = useRef(null);
  const tier = (cfg.account && cfg.account.tier) || "";
  const themeLocked = tier === "solo";

  const persist = (settings) => save.run(() => api("save_settings", { settings })).catch((e) => setError(e.message));

  // Theme payload mirrors v1: nested theme plus top-level layout fields. Pill only.
  const themePayload = (next = {}) => {
    const c = { ...colors, ...(next.colors || {}) };
    const theme = { primary: c.primary, text: c.text, border: c.border, background: c.background, iconStroke: c.iconStroke, themePreset: next.preset || preset, mode: next.mode || mode };
    const pos = next.position || position;
    return { theme, modeboxVersion: "6", modalPosition: pos, modalAlign: ALIGN[pos] || 0 };
  };

  const pickMode = (m) => { setMode(m); persist(themePayload({ mode: m })); };
  const pickPreset = (id) => {
    const p = PRESETS[id];
    const nextColors = { ...colors };
    PRESET_KEYS.forEach((k) => { nextColors[k] = p[k]; });
    setColors(nextColors);
    setPreset(id);
    persist(themePayload({ colors: nextColors, preset: id }));
  };
  const changeColor = (key, value) => {
    const nextColors = { ...colors, [key]: value };
    setColors(nextColors);
    setPreset("custom");
    clearTimeout(colorTimer.current);
    colorTimer.current = setTimeout(() => persist(themePayload({ colors: nextColors, preset: "custom" })), 500);
  };
  const pickPosition = (pos) => { setPosition(pos); persist(themePayload({ position: pos })); };
  const toggleFeature = (k) => { const next = { ...features, [k]: !features[k] }; setFeatures(next); persist({ [k]: next[k] }); };
  const setNotifyField = (k, v, immediate = true) => {
    const next = { ...notify, [k]: v };
    setNotify(next);
    if (immediate) persist({ [k]: v });
  };
  useEffect(() => () => clearTimeout(colorTimer.current), []);

  const presets = useMemo(() => Object.entries(PRESETS), []);
  const tokens = PILL_TOKENS;

  return (
    <Frame cfg={cfg} title="Widget" save={save}>
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      <div className="sc-settings">
        <SettingsSection title="Widget on this site" description="Turn the widget off to hide it for everyone without touching the rest of the setup.">
          <div className="sc-row-between">
            <div>
              <div className="sc-strong">{active ? "The widget is on" : "The widget is off"}</div>
              <div className="sc-muted sc-small">{active ? "Visitors who pass the Access rules see it on every page." : "Nobody sees the widget until you turn it back on."}</div>
            </div>
            <Toggle on={active} label="Widget on this site" onChange={(on) => { setActive(on); persist({ active: on }); }} />
          </div>
        </SettingsSection>

        <SettingsSection title="Appearance" description="Presets set every color at once. Pick one, then adjust single colors if you need to. The preview shows the pill button visitors click." aside={themeLocked ? <LockNote /> : null}>
          <div className={cx("sc-stack", themeLocked && "sc-lockedarea")}>
            <div className="sc-grid2 sc-modes">
              {[["light", "Light", "#FFFFFF", "#222222"], ["dark", "Dark", "#181818", "#F2F2F2"]].map(([id, label, bg, fg]) => (
                <button key={id} type="button" className={cx("sc-modetile", mode === id && "sc-modetile-on")} onClick={() => pickMode(id)}>
                  <span className="sc-modetile-art" style={{ background: bg, color: fg }}>
                    <span className="sc-modetile-card" style={{ background: id === "dark" ? "#282828" : "#F7F7F7" }} />
                    <span className="sc-modetile-pill" style={{ background: colors.primary, color: colors.text }}>Aa</span>
                  </span>
                  <span className="sc-modetile-label">{label}</span>
                </button>
              ))}
            </div>
            <div className="sc-stack-sm">
              <div className="sc-small sc-label-soft">Preset</div>
              <div className="sc-swatches">
                {presets.map(([id, p]) => (
                  <button key={id} type="button" className={cx("sc-swatch", preset === id && "sc-swatch-on")} onClick={() => pickPreset(id)} title={p.name}>
                    <span className="sc-swatch-dot" style={{ background: p.primary, boxShadow: "inset 0 0 0 2px " + (p.dark ? p.background : p.border) }} />
                    <span className="sc-swatch-label">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="sc-stack-sm">
              <div className="sc-small sc-label-soft">Colors</div>
              <div className="sc-tokens">
                {tokens.map(([key, label]) => (
                  <label key={key} className="sc-token">
                    <span className="sc-token-swatch" style={{ background: colors[key] }}>
                      <input type="color" value={colors[key]} onChange={(e) => changeColor(key, e.target.value)} aria-label={label} />
                    </span>
                    <span className="sc-token-text">
                      <span className="sc-token-label">{label}</span>
                      <span className="sc-mono sc-muted">{String(colors[key]).toUpperCase()}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <PillPreview colors={colors} mode={mode} position={position} />
          </div>
        </SettingsSection>

        <SettingsSection title="Position" description="Where the widget sits on the page.">
          <div className="sc-positions">
            {POSITIONS.map((p) => (
              <button key={p.id} type="button" className={cx("sc-postile", position === p.id && "sc-postile-on")} onClick={() => pickPosition(p.id)}>
                <span className={cx("sc-postile-art", "sc-postile-" + p.id)}><span className="sc-postile-dot" style={{ background: colors.primary }} /></span>
                <span className="sc-postile-label">{p.label}</span>
              </button>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title="Features" description="What reviewers can do inside the widget.">
          <div className="sc-togglelist">
            {FEATURES.map(([k, label, desc]) => (
              <div key={k} className="sc-togglerow">
                <div><div className="sc-strong">{label}</div><div className="sc-muted sc-small">{desc}</div></div>
                <Toggle on={!!features[k]} label={label} onChange={() => toggleFeature(k)} />
              </div>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title="Team notifications" description="Applies to everyone on this project: admins, team members and clients. Digests go out for new comments and replies.">
          <div className="sc-togglelist">
            <div className="sc-togglerow">
              <div><div className="sc-strong">Email notifications</div><div className="sc-muted sc-small">Email the team when new comments are added.</div></div>
              <Toggle on={notify.emailNotifications} label="Email notifications" onChange={(on) => setNotifyField("emailNotifications", on)} />
            </div>
            {notify.emailNotifications && (
              <>
                <div className="sc-togglerow">
                  <div><div className="sc-strong">How often</div><div className="sc-muted sc-small">How often comment digests are sent to the team.</div></div>
                  <Segmented value={notify.emailFrequency} onChange={(v) => setNotifyField("emailFrequency", v)} options={FREQUENCIES.map(([value, label]) => ({ value, label }))} className="sc-segmented-inline" />
                </div>
                <div className="sc-togglerow">
                  <div><div className="sc-strong">Notify on own comments</div><div className="sc-muted sc-small">Also send a digest when the comment is your own.</div></div>
                  <Toggle on={notify.notifyOnOwnComments} label="Notify on own comments" onChange={(on) => setNotifyField("notifyOnOwnComments", on)} />
                </div>
              </>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Your notifications" description="Mute this project for yourself without changing what the rest of the team receives.">
          <PersonalNotifications save={save} onError={setError} />
        </SettingsSection>
      </div>
    </Frame>
  );
}

// Static twin of the widget's pill toggle (src/components/common/ModeBoxes.jsx)
function luminance(hex) {
  const h = String(hex || "").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const ch = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function activeSegmentColor(c) {
  const ratio = contrast(c.text, c.primary);
  if (ratio === null || ratio >= 2.5) return c.text;
  let best = c.text, bestRatio = ratio;
  [c.background, "#222222", "#ffffff"].forEach((cand) => {
    const r = cand ? contrast(cand, c.primary) : null;
    if (r !== null && r > bestRatio) { best = cand; bestRatio = r; }
  });
  return best;
}
const EYE_SLASH = "M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88";
const EYE = "M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z";
const BUBBLE = "M4.848 2.771A49.144 49.144 0 0 1 12 2.25c2.43 0 4.817.178 7.152.52 1.978.292 3.348 2.024 3.348 3.97v6.02c0 1.946-1.37 3.678-3.348 3.97-1.94.284-3.916.455-5.922.505a.39.39 0 0 0-.266.112L8.78 21.53A.75.75 0 0 1 7.5 21v-3.955a48.842 48.842 0 0 1-2.652-.316c-1.978-.29-3.348-2.024-3.348-3.97V6.741c0-1.946 1.37-3.68 3.348-3.97Z M7.5 9.5h8 M11.5 5.5v8";
function ModeIcon({ d, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
function SCIcon({ size = 22, color, stroke }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 39" fill="none" aria-hidden="true">
      <path d="M6.79968 22.7283C6.79968 25.3655 8.75121 27.6862 11.5466 28.0555C13.4454 28.3192 12.4433 30.3762 14.3948 30.4817L13.5509 35.5978L22.2536 28.8994C22.7283 28.4247 25.6293 28.8994 26.3149 28.8994C29.6378 28.7939 33.0134 28.5301 36.2835 28.0555C39.079 27.6862 41.0305 25.3655 41.0305 22.7283V12.7597C41.0305 10.1225 39.079 7.80179 36.2835 7.43259C32.2222 6.8524 28.1082 6.58868 23.9415 6.58868C19.7219 6.58868 15.6079 6.8524 11.5466 7.43259C8.75121 7.80179 6.79968 10.1225 6.79968 12.7597V22.7283Z" fill={color} />
      <path d="M41.8744 8.75122V21.9899C41.8744 24.8381 39.8701 27.2643 37.1802 27.6335C33.1189 28.2137 29.0049 28.5829 24.8909 28.6884C24.2579 28.6884 23.6777 28.8466 23.1503 29.0576C22.6229 29.2686 22.0954 29.6378 21.6735 30.0598L15.1332 36.6V29.9015C15.1332 29.1631 14.553 28.5302 13.8146 28.4774C11.3884 28.2665 9.01494 28.0027 6.69421 27.6863C4.00427 27.2643 2 24.8909 2 22.0427V8.75122C2 5.90305 4.00427 3.47683 6.69421 3.10762C11.7049 2.36921 16.7683 2 21.9372 2C27.0534 2 32.1695 2.36921 37.1802 3.10762C39.8701 3.47683 41.8744 5.90305 41.8744 8.75122Z" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}
function PillPreview({ colors: c, mode, position }) {
  const vertical = position.startsWith("side-");
  const stroke = c.iconStroke || c.text;
  const activeColor = activeSegmentColor(c);
  const pillStyle = { background: c.background, border: "1px solid " + c.border };
  const segs = [["disabled", EYE_SLASH], ["view", EYE], ["comment", BUBBLE]];
  return (
    <div className="sc-themepreview" style={{ background: mode === "dark" ? "#181818" : "#F7F7F7" }}>
      <span className="sc-muted sc-tiny sc-themepreview-label">Preview</span>
      <div className="sc-pillrow" title="Collapsed">
        <span className="sc-pill" style={pillStyle}><span className="sc-pill-seg"><SCIcon color={c.primary} stroke={stroke} /></span></span>
      </div>
      <div className={cx("sc-pillrow", vertical && "sc-pillrow-vertical")} title="Open, comment mode">
        <span className="sc-pillmenu" style={{ background: c.background, border: "1px solid " + c.border, color: c.text + "55" }}>
          <svg width="10" height="10" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
        </span>
        <span className={cx("sc-pill", vertical && "sc-pill-vertical")} style={pillStyle}>
          {segs.map(([key, d]) => (
            <span key={key} className="sc-pill-seg" style={key === "comment" ? { background: c.primary, color: activeColor } : { color: c.text + "77" }}>
              <ModeIcon d={d} />
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

// "Email me about this project": the logged-in WordPress user's own mute,
// stored on their owner/member record. Clients set theirs from the widget.
function PersonalNotifications({ save, onError }) {
  const [prefs, setPrefs] = useState(null); // { kind, optin, muted } | { error }
  useEffect(() => {
    api("get_my_notifications").then(setPrefs).catch((e) => setPrefs({ error: e.message }));
  }, []);

  if (!prefs) return <div className="sc-skeleton-row" />;
  if (prefs.error) return <div className="sc-muted sc-small">{prefs.error}</div>;
  if (prefs.kind === "none") {
    return <div className="sc-muted sc-small">You are not on the team of this account yet, so there is nothing to mute here. Team members and clients manage their own emails from the dashboard or the widget.</div>;
  }

  const enabled = prefs.optin && !prefs.muted;
  const toggle = (on) => {
    const previous = prefs;
    setPrefs({ ...prefs, muted: !on });
    save
      .run(() => api("save_my_notifications", { muted: on ? "false" : "true" }))
      .then((d) => d && setPrefs(d))
      .catch((e) => { setPrefs(previous); onError(e.message); });
  };

  return (
    <div className="sc-togglelist">
      <div className="sc-togglerow">
        <div>
          <div className="sc-strong">Email me about this project</div>
          <div className="sc-muted sc-small">
            {!prefs.optin
              ? "All your Simple Commenter emails are off. Turn them on from Account notifications on the dashboard."
              : enabled
                ? "You get the digests for this project. Turn this off to stop them for you only."
                : "Muted for you. Everyone else on the project still gets their emails."}
          </div>
        </div>
        <Toggle on={enabled} disabled={!prefs.optin} label="Email me about this project" onChange={toggle} />
      </div>
    </div>
  );
}

function LockNote() {
  return (
    <div className="sc-locknote">
      <Icon name="lock" size={13} stroke={2} />
      <span>Available on Team. Solo keeps the default look and lets you pick the position.</span>
      <a onClick={() => openUpgrade().catch(() => {})}>Upgrade</a>
    </div>
  );
}
