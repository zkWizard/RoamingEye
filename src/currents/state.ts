import {
  currentById,
  OCEAN_CURRENTS,
  type CurrentKind,
  type OceanCurrent,
} from "./dataset";

export type CurrentFilter = "all" | "warm" | "cool";

export interface CurrentsViewState {
  filter: CurrentFilter;
  selectedId: string | null;
}

export function defaultCurrentsState(): CurrentsViewState {
  return { filter: "all", selectedId: null };
}

export function isCurrentFilter(value: string): value is CurrentFilter {
  return value === "all" || value === "warm" || value === "cool";
}

export function matchesFilter(
  current: OceanCurrent,
  filter: CurrentFilter
): boolean {
  if (filter === "all") return true;
  return current.kind === filter;
}

export function visibleCurrents(
  filter: CurrentFilter,
  catalog: readonly OceanCurrent[] = OCEAN_CURRENTS
): OceanCurrent[] {
  return catalog.filter((current) => matchesFilter(current, filter));
}

export function setCurrentFilter(
  state: CurrentsViewState,
  filter: CurrentFilter,
  catalog: readonly OceanCurrent[] = OCEAN_CURRENTS
): CurrentsViewState {
  const selected = state.selectedId
    ? catalog.find((current) => current.id === state.selectedId)
    : undefined;
  const keep =
    selected !== undefined && matchesFilter(selected, filter)
      ? selected.id
      : null;
  return { filter, selectedId: keep };
}

export function selectCurrent(
  state: CurrentsViewState,
  id: string | null,
  catalog: readonly OceanCurrent[] = OCEAN_CURRENTS
): CurrentsViewState {
  if (id === null) return { ...state, selectedId: null };
  const current = catalog.find((item) => item.id === id) ?? currentById(id);
  if (!current) return { ...state, selectedId: null };
  if (!matchesFilter(current, state.filter)) {
    return { filter: current.kind, selectedId: current.id };
  }
  return { ...state, selectedId: current.id };
}

export function selectedCurrent(
  state: CurrentsViewState,
  catalog: readonly OceanCurrent[] = OCEAN_CURRENTS
): OceanCurrent | null {
  if (!state.selectedId) return null;
  return catalog.find((current) => current.id === state.selectedId) ?? null;
}

export function filterLabel(filter: CurrentFilter): string {
  if (filter === "warm") return "Warm";
  if (filter === "cool") return "Cool";
  return "All";
}

export function kindForFilter(filter: CurrentFilter): CurrentKind | null {
  if (filter === "all") return null;
  return filter;
}
