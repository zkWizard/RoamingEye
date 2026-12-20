/**
 * Wire the Where to go menu item and search opens. The catalog and drawer
 * load on the first open.
 */

import type {
  WhereToGoHandle,
  WhereToGoHost,
  WhereToGoOpenOptions,
} from "./drawer";
import { isMoodId } from "./moods";

export const WHERE_TO_GO_EVENT = "roamingeye-where-to-go";

export function mountWhereToGo(host: WhereToGoHost): void {
  const button = document.querySelector<HTMLButtonElement>("#where-to-go-link");

  let drawer: Promise<WhereToGoHandle> | undefined;
  const loadDrawer = (): Promise<WhereToGoHandle> => {
    drawer ??= import("./drawer").then(({ mountWhereToGoDrawer }) =>
      mountWhereToGoDrawer(host)
    );
    return drawer;
  };

  const open = (options?: WhereToGoOpenOptions): void => {
    void loadDrawer().then((handle) => {
      handle.open(options);
    });
  };

  button?.addEventListener("click", () => {
    void loadDrawer().then((handle) => {
      handle.toggle();
    });
  });

  window.addEventListener(WHERE_TO_GO_EVENT, (event) => {
    const detail = (event as CustomEvent<WhereToGoOpenOptions>).detail ?? {};
    const mood =
      typeof detail.mood === "string" && isMoodId(detail.mood)
        ? detail.mood
        : undefined;
    open({
      month: typeof detail.month === "number" ? detail.month : undefined,
      mood,
    });
  });
}
