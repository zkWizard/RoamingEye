/**
 * Postcard modal state. The UI reads this; tests drive the transitions
 * without a document.
 */

import {
  POSTCARD_CAPTION_MAX,
  POSTCARD_TITLE_MAX,
  clipPostcardLine,
  type PostcardFrame,
} from "./postcardMeta";

export type PostcardStatus =
  "idle" | "rendering" | "ready" | "copied" | "copy-blocked" | "error";

export interface PostcardState {
  open: boolean;
  frame: PostcardFrame;
  title: string;
  caption: string;
  status: PostcardStatus;
  message: string;
}

export type PostcardAction =
  | { type: "open"; title: string; caption?: string }
  | { type: "close" }
  | { type: "set-frame"; frame: PostcardFrame }
  | { type: "set-title"; title: string }
  | { type: "set-caption"; caption: string }
  | { type: "render-start" }
  | { type: "render-ready" }
  | { type: "copied" }
  | { type: "copy-blocked" }
  | { type: "fail"; message: string };

export function initialPostcardState(): PostcardState {
  return {
    open: false,
    frame: "dark",
    title: "Earth",
    caption: "",
    status: "idle",
    message: "",
  };
}

export function reducePostcard(
  state: PostcardState,
  action: PostcardAction
): PostcardState {
  switch (action.type) {
    case "open":
      return {
        open: true,
        frame: state.frame,
        title: clipPostcardLine(action.title, POSTCARD_TITLE_MAX) || "Earth",
        caption: clipPostcardLine(action.caption ?? "", POSTCARD_CAPTION_MAX),
        status: "rendering",
        message: "",
      };
    case "close":
      if (!state.open) return state;
      return {
        ...state,
        open: false,
        status: "idle",
        message: "",
      };
    case "set-frame":
      if (!state.open || state.frame === action.frame) return state;
      return {
        ...state,
        frame: action.frame,
        status: "rendering",
        message: "",
      };
    case "set-title":
      if (!state.open) return state;
      return {
        ...state,
        title: clipPostcardLine(action.title, POSTCARD_TITLE_MAX),
        status: "rendering",
        message: "",
      };
    case "set-caption":
      if (!state.open) return state;
      return {
        ...state,
        caption: clipPostcardLine(action.caption, POSTCARD_CAPTION_MAX),
        status: "rendering",
        message: "",
      };
    case "render-start":
      if (!state.open) return state;
      return {
        ...state,
        status: "rendering",
        message: "Making your postcard...",
      };
    case "render-ready":
      if (!state.open) return state;
      return { ...state, status: "ready", message: "" };
    case "copied":
      if (!state.open) return state;
      return { ...state, status: "copied", message: "Image copied" };
    case "copy-blocked":
      if (!state.open) return state;
      return {
        ...state,
        status: "copy-blocked",
        message: "Couldn't copy the image. Download the PNG instead.",
      };
    case "fail":
      if (!state.open) return state;
      return { ...state, status: "error", message: action.message };
    default:
      return state;
  }
}
