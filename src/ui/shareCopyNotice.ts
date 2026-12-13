/**
 * Where a successful "Link copied!" shows.
 *
 * On a phone the Share view button lives in the More menu. That menu can
 * close as soon as the tap lands, so the label change has no box. A toast
 * on the page is what the visitor still sees. A picture-card Share press
 * clicks the same button while the menu is closed, and that button has no
 * box either, so it uses the toast too.
 *
 * On a desktop the button stays on screen and the light pill is the
 * confirmation. A second toast would say the same thing twice.
 */
export function shareCopyNotice(input: {
  phoneMenu: boolean;
  onScreen: boolean;
}): "toast" | "button" {
  if (input.phoneMenu || !input.onScreen) return "toast";
  return "button";
}
