let session = "";
let generation = 0;
export async function api(
  path: string,
  body?: unknown,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) controller.abort();
  const timer = setTimeout(abort, options.timeoutMs ?? 15000);
  const requestGeneration = generation;
  try {
    const r = await fetch("/api" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: controller.signal,
    });
    let j;
    try {
      j = await r.json();
    } catch {
      throw Error(
        "Document and order services are unavailable. Known orders can still be read from Testnet.",
      );
    }
    if (!r.ok) throw Error(j.error || "Request failed");
    if (requestGeneration !== generation)
      throw Error("Wallet session changed; retry with the current wallet");
    return j;
  } catch (e) {
    if (controller.signal.aborted)
      throw Error(
        options.signal?.aborted
          ? "Request cancelled"
          : "Service request timed out. Retry a read or index repair; query the original transaction before repeating any funds action.",
      );
    throw e;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

export function setSession(token: string) {
  generation++;
  session = token;
}

// Clear local access immediately; revoke exactly the previous server session.
export async function endSession() {
  const token = session;
  setSession("");
  if (!token) return;
  const response = await fetch("/api/logout", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw Error("Server session revocation could not be confirmed");
}
