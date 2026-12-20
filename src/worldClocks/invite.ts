/**
 * Plain text someone can paste into a message when inviting people
 * to a call.
 */

export interface InviteRow {
  name: string;
  clock: string;
  day: string;
}

export function formatInviteTimes(
  rows: readonly InviteRow[],
  whenLabel: string,
  toneLabel: string
): string {
  const lines = [
    "Meeting times",
    whenLabel,
    "",
    ...rows.map((row) => `${row.name}: ${row.clock} (${row.day})`),
    "",
    toneLabel,
  ];
  return lines.join("\n");
}
