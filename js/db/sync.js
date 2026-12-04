export function createSyncClient({ getAuth, fetchWithTimeout, onUnauthorized }) {
  return {
    ownerFilter(ownerId) {
      return "owner_id=eq." + encodeURIComponent(ownerId);
    },
    async request(path, options = {}) {
      const auth = await getAuth();
      const response = await fetchWithTimeout(auth.url + "/rest/v1/" + path, {
        cache: "no-store",
        ...options,
        headers: {
          apikey: auth.key,
          Authorization: "Bearer " + auth.at,
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      if (!response.ok && response.status !== 409) {
        let message = "";
        try {
          const body = await response.json();
          message = body.message || body.hint || body.details || "";
        } catch {}
        const error = new Error("Database " + response.status + (message ? " – " + message : ""));
        error.status = response.status;
        if (response.status === 401) onUnauthorized();
        throw error;
      }
      return response;
    },
  };
}
