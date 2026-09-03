// Page frame shared by Feedback, Access, People and Account: header with the
// project chip and "Open dashboard", one status strip, and the footer line.

const { useState } = wp.element;
import { openDashboard, openUpgrade } from "./api";
import { Button, Icon, SaveChip, FooterLine, Notice } from "./ui";

export function Frame({ cfg, title, save, children, hideFooter }) {
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const project = cfg.project;
  const trial = cfg.trial || {};

  const onOpenDashboard = async () => {
    setOpening(true);
    try {
      await openDashboard();
    } catch (e) {
      setError(e.message);
    } finally {
      setOpening(false);
    }
  };

  const onUpgrade = () => openUpgrade().catch((e) => setError(e.message));

  // One strip, highest severity wins
  let strip = null;
  if (project && project.domainMatches === false) {
    strip = {
      tone: "error",
      icon: "warning",
      copy: (
        <>
          Widget will not load. This project is set to <span className="sc-mono">{project.domain}</span> but this site is <span className="sc-mono">{cfg.site.host}</span>.
        </>
      ),
      link: cfg.canManage ? { label: "Change project", href: cfg.pageUrls.account } : null,
    };
  } else if (trial.expired) {
    strip = {
      tone: "error",
      icon: "clock",
      copy: "Your trial has ended. Feedback stays visible, replies and status changes are paused.",
      link: cfg.canManage ? { label: "See plans", onClick: onUpgrade } : null,
    };
  } else if (project && project.active === false) {
    strip = {
      tone: "warn",
      icon: "warning",
      copy: "The widget is turned off for this project on the dashboard. Visitors do not see it right now.",
      link: { label: "Open dashboard", onClick: onOpenDashboard },
    };
  } else if (trial.is_trial && cfg.canManage) {
    strip = {
      tone: "warn",
      icon: "clock",
      copy: `Trial, ${trial.days_remaining} ${trial.days_remaining === 1 ? "day" : "days"} left. Everything is on. Pick a plan before it ends to keep the team and clients in sync.`,
      link: { label: "See plans", onClick: onUpgrade },
    };
  }

  return (
    <div className="sc-page">
      <div className="sc-header">
        <div className="sc-header-row">
          <img src={cfg.assets.logo} alt="Simple Commenter" className="sc-header-logo" />
          <h1 className="sc-header-title">{title}</h1>
          {project && (
            <span className="sc-projectchip">
              <span className="sc-dot" style={{ background: project.active === false ? "#9E9E9E" : "#22C55E" }} />
              <span className="sc-projectchip-name">{project.name}</span>
              <span className="sc-projectchip-domain sc-mono">{project.domain}</span>
            </span>
          )}
          <SaveChip save={save} />
          <div className="sc-header-actions">
            <Button variant="outline" iconRight="external" loading={opening} onClick={onOpenDashboard}>
              Open dashboard
            </Button>
          </div>
        </div>
        {strip && (
          <div className={"sc-strip sc-strip-" + strip.tone}>
            <Icon name={strip.icon} size={16} stroke={1.8} />
            <span className="sc-strip-copy">{strip.copy}</span>
            {strip.link && strip.link.href && <a href={strip.link.href} className="sc-strip-link">{strip.link.label}</a>}
            {strip.link && strip.link.onClick && <a onClick={strip.link.onClick} className="sc-strip-link">{strip.link.label}</a>}
          </div>
        )}
        {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      </div>
      {children}
      {!hideFooter && <FooterLine cfg={cfg} />}
    </div>
  );
}
