import { useSyncExternalStore, type ReactNode } from "react";

export type RouteParams = Record<string, string>;

export type RouteScreen = (props: { params: RouteParams }) => ReactNode;

export type RouteDefinition = {
  path: string;
  screen: RouteScreen;
};

type Match = {
  screen: RouteScreen;
  params: RouteParams;
};

type Compiled = {
  keys: string[];
  pattern: RegExp;
};

const compiled = new WeakMap<RouteDefinition, Compiled>();

function compile(path: string): Compiled {
  const keys: string[] = [];
  const source = path
    .replace(/^\//, "")
    .split("/")
    .filter((part) => part.length > 0)
    .map((part) => {
      if (part.startsWith(":")) {
        keys.push(part.slice(1));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { keys, pattern: new RegExp(`^/${source}$`) };
}

function patternFor(route: RouteDefinition) {
  const cached = compiled.get(route);
  if (cached) return cached;
  const compiledRoute = compile(route.path);
  compiled.set(route, compiledRoute);
  return compiledRoute;
}

function matchRoutes(path: string, routes: RouteDefinition[]): Match {
  for (const route of routes) {
    const { keys, pattern } = patternFor(route);
    const match = pattern.exec(path);
    if (!match) continue;
    const params: RouteParams = {};
    for (let index = 0; index < keys.length; index += 1) {
      params[keys[index]] = decodeURIComponent(match[index + 1]);
    }
    return { screen: route.screen, params };
  }
  const fallback = routes.find((route) => route.path === "/");
  const screen = fallback?.screen ?? routes[0]?.screen;
  return { screen: screen ?? emptyScreen, params: {} };
}

function emptyScreen() {
  return null;
}

function pathFromHash(hash: string) {
  const path = hash.replace(/^#/, "") || "/";
  return path.startsWith("/") ? path : `/${path}`;
}

let cachedHash = "\0";
let cachedRoutes: RouteDefinition[] | null = null;
let cachedMatch: Match = { screen: emptyScreen, params: {} };

function snapshot(routes: RouteDefinition[]) {
  const hash = location.hash;
  if (hash === cachedHash && routes === cachedRoutes) return cachedMatch;
  cachedHash = hash;
  cachedRoutes = routes;
  cachedMatch = matchRoutes(pathFromHash(hash), routes);
  return cachedMatch;
}

function subscribe(onHashChange: () => void) {
  window.addEventListener("hashchange", onHashChange);
  return () => window.removeEventListener("hashchange", onHashChange);
}

export function go(path: string) {
  const hash = `#${path.replace(/^#/, "")}`;
  if (location.hash !== hash) location.hash = hash;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function useRouteMatch(routes: RouteDefinition[]) {
  return useSyncExternalStore(
    subscribe,
    () => snapshot(routes),
    () => snapshot(routes),
  );
}
