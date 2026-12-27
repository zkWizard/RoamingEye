/**
 * Share this view sheet state. The UI reads this; tests drive the
 * transitions without a document.
 */

export type ShareSheetStatus =
  | "idle"
  | "preview"
  | "ready"
  | "copied"
  | "copy-blocked"
  | "saved"
  | "save-failed"
  | "preview-failed";

export interface ShareSheetState {
  open: boolean;
  status: ShareSheetStatus;
  message: string;
  copyLabel: string;
}

export type ShareSheetAction =
  | { type: "open" }
  | { type: "close" }
  | { type: "preview-start" }
  | { type: "preview-ready" }
  | { type: "preview-failed"; message: string }
  | { type: "copied" }
  | { type: "copy-reset" }
  | { type: "copy-blocked"; message: string }
  | { type: "saved" }
  | { type: "save-failed"; message: string };

export function initialShareSheetState(): ShareSheetState {
  return {
    open: false,
    status: "idle",
    message: "",
    copyLabel: "Copy link",
  };
}

export function reduceShareSheet(
  state: ShareSheetState,
  action: ShareSheetAction
): ShareSheetState {
  switch (action.type) {
    case "open":
      return {
        open: true,
        status: "preview",
        message: "Making a picture of this view...",
        copyLabel: "Copy link",
      };
    case "close":
      if (!state.open) return state;
      return initialShareSheetState();
    case "preview-start":
      if (!state.open) return state;
      return {
        ...state,
        status: "preview",
        message: "Making a picture of this view...",
      };
    case "preview-ready":
      if (!state.open) return state;
      return { ...state, status: "ready", message: "" };
    case "preview-failed":
      if (!state.open) return state;
      return {
        ...state,
        status: "preview-failed",
        message: action.message,
      };
    case "copied":
      if (!state.open) return state;
      return {
        ...state,
        status: "copied",
        message: "",
        copyLabel: "Link copied!",
      };
    case "copy-reset":
      if (!state.open) return state;
      return {
        ...state,
        status: state.status === "copied" ? "ready" : state.status,
        message: state.status === "copied" ? "" : state.message,
        copyLabel: "Copy link",
      };
    case "copy-blocked":
      if (!state.open) return state;
      return {
        ...state,
        status: "copy-blocked",
        message: action.message,
        copyLabel: "Copy link",
      };
    case "saved":
      if (!state.open) return state;
      return { ...state, status: "saved", message: "Postcard saved" };
    case "save-failed":
      if (!state.open) return state;
      return {
        ...state,
        status: "save-failed",
        message: action.message,
      };
    default:
      return state;
  }
}
