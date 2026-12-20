import { browserSpotStorage, loadSavedSpots } from "./savedSpots";
import type { MyPlacesDrawerHandle, MyPlacesHost } from "./myPlacesDrawer";

function paintBadge(count: number): void {
  const badge = document.querySelector<HTMLElement>("#my-places-badge");
  const trigger =
    document.querySelector<HTMLButtonElement>("#my-places-button");
  if (badge) {
    badge.hidden = count === 0;
    badge.textContent = count > 9 ? "9+" : String(count);
  }
  trigger?.setAttribute(
    "aria-label",
    count === 0
      ? "My Places"
      : count === 1
        ? "My Places, 1 saved spot"
        : `My Places, ${count} saved spots`
  );
}

/**
 * Wire Save spot and My Places. The drawer UI loads on the first press
 * so the first globe script stays small.
 */
export function mountMyPlaces(host: MyPlacesHost): void {
  const storage = browserSpotStorage();
  paintBadge(loadSavedSpots(storage).length);

  let drawer: Promise<MyPlacesDrawerHandle> | undefined;
  const loadDrawer = (): Promise<MyPlacesDrawerHandle> => {
    drawer ??= import("./myPlacesDrawer").then(({ mountMyPlacesDrawer }) =>
      mountMyPlacesDrawer(host, storage)
    );
    return drawer;
  };

  document.querySelector("#save-spot-button")?.addEventListener("click", () => {
    void loadDrawer().then((handle) => {
      handle.saveCurrent();
    });
  });

  document.querySelector("#my-places-button")?.addEventListener("click", () => {
    void loadDrawer().then((handle) => {
      handle.toggle();
    });
  });

  window.addEventListener("roamingeye:save-place", (event) => {
    const label = (event as CustomEvent<{ label?: string }>).detail?.label;
    void loadDrawer().then((handle) => {
      handle.saveCurrent(label);
    });
  });

  window.addEventListener("roamingeye:close-my-places", () => {
    void drawer?.then((handle) => {
      handle.close();
    });
  });
}
