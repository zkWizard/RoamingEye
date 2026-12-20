import type { WonderFilterId } from "./copy";
import { wonderById, type WonderPlace } from "./catalog";
import { filterWonders } from "./filter";

export interface WonderLayerState {
  on: boolean;
  filter: WonderFilterId;
  selectedId: string | null;
  listOpen: boolean;
}

export function closedWonderLayer(): WonderLayerState {
  return { on: false, filter: "all", selectedId: null, listOpen: false };
}

export function openWonderLayer(state: WonderLayerState): WonderLayerState {
  return { ...state, on: true, listOpen: true };
}

export function closeWonderLayer(): WonderLayerState {
  return closedWonderLayer();
}

export function setWonderFilter(
  state: WonderLayerState,
  filter: WonderFilterId
): WonderLayerState {
  const visible = filterWonders(filter);
  const stillThere =
    state.selectedId !== null &&
    visible.some((place) => place.id === state.selectedId);
  return {
    ...state,
    filter,
    selectedId: stillThere ? state.selectedId : null,
  };
}

export function selectWonder(
  state: WonderLayerState,
  id: string
): WonderLayerState {
  const place = wonderById(id);
  if (!place) return state;
  const visible = filterWonders(state.filter);
  if (!visible.some((entry) => entry.id === id)) return state;
  return { ...state, on: true, selectedId: id, listOpen: true };
}

export function clearWonderSelection(
  state: WonderLayerState
): WonderLayerState {
  return { ...state, selectedId: null };
}

export function selectedWonder(state: WonderLayerState): WonderPlace | null {
  if (!state.selectedId) return null;
  return wonderById(state.selectedId) ?? null;
}

/** Next place in the current filter, wrapping back to the first. */
export function nextWonder(state: WonderLayerState): WonderLayerState {
  const visible = filterWonders(state.filter);
  if (visible.length === 0) return { ...state, selectedId: null };
  const index = visible.findIndex((place) => place.id === state.selectedId);
  const next = visible[(index + 1) % visible.length];
  if (!next) return state;
  return { ...state, on: true, selectedId: next.id, listOpen: true };
}

export function visibleWonders(state: WonderLayerState): WonderPlace[] {
  if (!state.on) return [];
  return filterWonders(state.filter);
}
