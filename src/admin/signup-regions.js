export const SIGNUP_REGIONS = Object.freeze([
  { id: "eu", name: "Europe", location: "Helsinki" },
  { id: "us", name: "United States", location: "New York" },
  { id: "au", name: "Australia", location: "Sydney" },
]);

/** Older API versions retain EU signup without advertising unverified regional availability. */
export function signupRegionOptions(capabilities) {
  const listed = Array.isArray(capabilities?.regions)
    ? capabilities.regions.filter(row => SIGNUP_REGIONS.some(region => region.id === row?.id))
    : [];
  const fallback = capabilities?.unavailable !== true && listed.length === 0;
  return SIGNUP_REGIONS.map(region => ({ ...region,
    available: fallback ? region.id === "eu" : capabilities?.unavailable !== true && listed.find(row => row.id === region.id)?.available === true,
  }));
}

/** Only account creation carries a home choice; sign-in continues to the account's existing home. */
export function signupGoogleUrl(url, regionId, creating, operationId) {
  if (!creating) return url;
  if (!SIGNUP_REGIONS.some(region => region.id === regionId)) throw new Error("Choose a workspace region.");
  const target = new URL(url);
  target.searchParams.set("signupRegionId", regionId);
  if (operationId) target.searchParams.set("signupOperationId", operationId);
  return target.toString();
}

/** Keep the same creation identity after a network retry or OAuth round trip without storing form credentials. */
export function signupOperationId(storage, fallback) {
  const key = "simco_signup_operation_v1";
  let existing;
  try { existing = storage?.getItem(key); } catch { /* Browser storage may be unavailable in private contexts. */ }
  if (/^[a-zA-Z0-9_-]{16,80}$/.test(existing || "")) return existing;
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(fallback || "")) throw new Error("Reload this signup form before continuing.");
  try { storage?.setItem(key, fallback); } catch { /* The current form still retains its retry identity in memory. */ }
  return fallback;
}

/** The chosen home belongs to the same retry attempt, so reloads cannot silently change its account-creation context. */
export function storedSignupRegion(storage, operationId) {
  try {
    const saved = JSON.parse(storage?.getItem("simco_signup_region_v1") || "null");
    if (saved?.operationId === operationId && SIGNUP_REGIONS.some(region => region.id === saved.regionId)) return saved.regionId;
  } catch { /* A missing or corrupt browser preference cannot select an unknown home. */ }
  return "eu";
}

export function saveSignupRegion(storage, operationId, regionId) {
  if (!SIGNUP_REGIONS.some(region => region.id === regionId)) throw new Error("Choose a workspace region.");
  try { storage?.setItem("simco_signup_region_v1", JSON.stringify({ operationId, regionId })); } catch { /* The current form still retains its selected home in memory. */ }
}

/** A completed account must not leave its old creation attempt attached to a later signup form. */
export function clearSignupOperation(storage) {
  try {
    storage?.removeItem("simco_signup_operation_v1");
    storage?.removeItem("simco_signup_region_v1");
  } catch { /* Completion does not depend on browser storage access. */ }
}
