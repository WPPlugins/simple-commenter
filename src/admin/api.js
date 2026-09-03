// Thin wrapper over admin-ajax.php. Every call posts FormData with the
// plugin nonce; objects/arrays are JSON-encoded, booleans become "true"/"false"
// (the PHP handlers compare against the string "true").

export const cfg = window.simcoAdmin || {};

export async function api(action, data = {}, file) {
  const fd = new FormData();
  fd.append("action", "simco_" + action);
  fd.append("nonce", cfg.nonce || "");
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (typeof value === "object") fd.append(key, JSON.stringify(value));
    else fd.append(key, String(value));
  });
  if (file) fd.append("file", file);

  let res;
  try {
    res = await fetch(cfg.ajaxUrl, {
      method: "POST",
      body: fd,
      credentials: "same-origin",
    });
  } catch (e) {
    throw new Error("Could not reach WordPress. Check your connection and try again.");
  }

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new Error("Unexpected response from WordPress (" + res.status + ").");
  }

  if (!json || json.success !== true) {
    const err = new Error((json && json.data && json.data.message) || "Request failed");
    err.code = json && json.data ? json.data.code : undefined;
    throw err;
  }
  return json.data;
}

// Magic-login into the dashboard as the current WordPress user, opened in a
// new tab. `redirect` must be one of the paths the PHP side whitelists.
export async function openDashboard(redirect) {
  const win = window.open("", "_blank");
  try {
    const data = await api("get_login_link", redirect ? { redirect } : {});
    if (data && data.url) {
      if (win) win.location.href = data.url;
      else window.open(data.url, "_blank");
      return;
    }
    throw new Error("No login link returned");
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}

export async function openUpgrade() {
  const win = window.open("", "_blank");
  try {
    const data = await api("get_upgrade_link");
    if (win) win.location.href = data.url;
    else window.open(data.url, "_blank");
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}
