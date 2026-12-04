export function createStore(initialState = {}) {
  let state = initialState;
  let revision = 0;
  let queued = false;
  const listeners = new Set();
  const changedPaths = new Map();
  const proxies = new WeakMap();

  const notify = (path) => {
    changedPaths.set(JSON.stringify(path), path);
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      const change = {
        state,
        revision,
        paths: [...changedPaths.values()],
      };
      changedPaths.clear();
      listeners.forEach((listener) => listener(change));
    });
  };

  const wrap = (value, path) => {
    if (!value || typeof value !== "object") return value;
    if (proxies.has(value)) return proxies.get(value);
    if (value instanceof Set || value instanceof Map) {
      let collectionProxy;
      collectionProxy = new Proxy(value, {
        get(collection, method) {
          const member = Reflect.get(collection, method, collection);
          if (typeof member !== "function") return member;
          const mutators = collection instanceof Set ? ["add", "delete", "clear"] : ["set", "delete", "clear"];
          if (mutators.includes(method)) {
            return (...args) => {
              const before = collection.size;
              const result = member.apply(collection, args);
              if (collection.size !== before || method === "clear") {
                revision++;
                notify(path);
              }
              return result === collection ? collectionProxy : result;
            };
          }
          return member.bind(collection);
        },
      });
      proxies.set(value, collectionProxy);
      return collectionProxy;
    }
    const proxy = new Proxy(value, {
      get(target, key, receiver) {
        const next = Reflect.get(target, key, receiver);
        return wrap(next, [...path, key]);
      },
      set(target, key, next) {
        const before = target[key];
        if (Object.is(before, next)) return true;
        Reflect.set(target, key, next, target);
        revision++;
        notify([...path, key]);
        return true;
      },
      deleteProperty(target, key) {
        if (!Reflect.has(target, key)) return true;
        Reflect.deleteProperty(target, key);
        revision++;
        notify([...path, key]);
        return true;
      },
    });
    proxies.set(value, proxy);
    return proxy;
  };

  const ref = (key) =>
    new Proxy({}, {
      get(_target, property) {
        if (property === Symbol.toStringTag) return "MISStateRef";
        return wrap(state[key]?.[property], [key, property]);
      },
      set(_target, property, value) {
        if (!state[key] || typeof state[key] !== "object") state[key] = {};
        if (Object.is(state[key][property], value)) return true;
        state[key][property] = value;
        revision++;
        notify([key, property]);
        return true;
      },
      deleteProperty(_target, property) {
        if (!state[key] || !Reflect.has(state[key], property)) return true;
        delete state[key][property];
        revision++;
        notify([key, property]);
        return true;
      },
      ownKeys() {
        return Reflect.ownKeys(state[key] || {});
      },
      has(_target, property) {
        return property in (state[key] || {});
      },
      getOwnPropertyDescriptor(_target, property) {
        const descriptor = Object.getOwnPropertyDescriptor(state[key] || {}, property);
        return descriptor ? { ...descriptor, configurable: true } : undefined;
      },
    });

  return {
    getState: () => state,
    update(mutator) {
      const next = mutator(state);
      if (next !== undefined && next !== state) state = next;
      revision++;
      notify(["*"]);
      return state;
    },
    replace(key, value) {
      if (Object.is(state[key], value)) return state;
      state[key] = value;
      revision++;
      notify([key]);
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    ref,
  };
}
