import { EditorScreen } from "./features/memos/EditorScreen";
import { ListScreen } from "./features/memos/ListScreen";
import { useRouteMatch, type RouteDefinition } from "./framework/router";

const routes: RouteDefinition[] = [
  { path: "/", screen: ListScreen },
  { path: "/edit/:id", screen: EditorScreen },
];

export function App() {
  const match = useRouteMatch(routes);
  const Screen = match.screen;
  return <Screen params={match.params} />;
}
