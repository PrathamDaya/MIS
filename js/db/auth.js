export function createAuthClient({ fetchWithTimeout, getDatabase, onSessionLost, saveConfig }) {
  async function who(config) {
    const response = await fetchWithTimeout(config.url + "/auth/v1/user", {
      cache: "no-store",
      headers: { apikey: config.key, Authorization: "Bearer " + config.at },
    });
    if (!response.ok) {
      if (response.status === 401) onSessionLost();
      throw new Error("Could not verify the signed-in account");
    }
    const user = await response.json();
    if (!user.id) throw new Error("Could not verify the signed-in account");
    config.uid = user.id;
    getDatabase().uid = user.id;
    saveConfig(config);
    return config;
  }

  async function authenticate(config, grant, body) {
    const response = await fetchWithTimeout(config.url + "/auth/v1/token?grant_type=" + grant, {
      method: "POST",
      headers: { apikey: config.key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (grant === "refresh_token") {
        onSessionLost();
        throw new Error("Your session expired – sign in again to continue");
      }
      throw new Error(grant === "password" ? "Wrong email or password" : "Signed out – please sign in again (Database sync)");
    }
    config.at = result.access_token;
    config.rt = result.refresh_token;
    config.exp = Date.now() + (result.expires_in || 3600) * 1000 - 60000;
    config.uid = (result.user && result.user.id) || config.uid || null;
    getDatabase().uid = config.uid;
    saveConfig(config);
    return config;
  }

  async function token() {
    const database = getDatabase();
    let config = database.cfg();
    if (!config) throw new Error("Not connected");
    if (!config.at || Date.now() > config.exp) {
      if (!database.lock)
        database.lock = authenticate(config, "refresh_token", { refresh_token: config.rt }).finally(() => {
          database.lock = null;
        });
      config = await database.lock;
    }
    if (!config.uid) config = await who(config);
    database.uid = config.uid;
    return config;
  }

  return { who, authenticate, token };
}
