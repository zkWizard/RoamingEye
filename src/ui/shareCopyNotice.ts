/**
 * What a successful "Link copied!" draws.
 *
 * On a phone, Share view lives in the More menu. Leaving that menu open
 * paints the words on the row and again in a toast over the next row.
 * The menu closes, the row keeps "Share view", and the toast is the only
 * confirmation.
 *
 * A picture-card Share press clicks the same button while the menu is
 * already closed, so the button has no box. That case uses the toast too.
 *
 * On a desktop the button stays on screen. Its own pill is the
 * confirmation. A second toast would say the same thing twice.
 */

export interface ShareCopyInput {
  /** Share view is inside the phone More menu. */
  inPhoneMenu: boolean;
  /** That menu is open, so its rows are on screen. */
  menuOpen: boolean;
  /** The button has a box. */
  onScreen: boolean;
}

export interface ShareCopiedView {
  /** Words on the Share view button after the copy. */
  buttonLabel: string;
  /** Inverse pill on the button. */
  buttonCopied: boolean;
  /** Floating pill text, or none when the button is the confirmation. */
  toastText: string | null;
  /** Whether the phone More menu stays open. */
  menuOpen: boolean;
}

const SHARE_LABEL = "Share view";

export function shareCopiedView(
  input: ShareCopyInput,
  copiedLabel = "Link copied!"
): ShareCopiedView {
  if (input.inPhoneMenu && input.menuOpen) {
    return {
      buttonLabel: SHARE_LABEL,
      buttonCopied: false,
      toastText: copiedLabel,
      menuOpen: false,
    };
  }
  if (!input.onScreen) {
    return {
      buttonLabel: SHARE_LABEL,
      buttonCopied: false,
      toastText: copiedLabel,
      menuOpen: input.menuOpen,
    };
  }
  return {
    buttonLabel: copiedLabel,
    buttonCopied: true,
    toastText: null,
    menuOpen: input.menuOpen,
  };
}

/** How many "Link copied!" pills this view puts on screen. */
export function visibleCopiedPills(view: ShareCopiedView): number {
  return (view.toastText ? 1 : 0) + (view.buttonCopied ? 1 : 0);
}
