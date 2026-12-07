# Cute Icons (vendored drawings)

Spring-animated pictures used as small scan marks in the interface.

- **Upstream:** [goodnight000/cute-icons](https://github.com/goodnight000/cute-icons)
- **Pinned at:** commit `4a01218bbacdad68208678db9bd5e12143f1897c`
- **Credit:** drawings by [goodnight000](https://github.com/goodnight000). The repository has no LICENSE file. It was published publicly, and the owner of RoamingEye approved using these pictures here with credit. See the "Interface icons" section of `DATA_SOURCES.md`.

## Why a copy, not the whole library

The upstream package is a playground plus a React component. RoamingEye is plain TypeScript and does not take a React dependency. The copy keeps the drawing engine (`engine/spring.ts`, `engine/styles.ts`, `engine/choreography.ts`) and only the icons the interface shows (`icons.ts`). The Web Audio sounds and the React wrapper are not included. Nothing new goes through the lockfile.

## What is here

| File | Upstream | Local change |
| --- | --- | --- |
| `types.ts` | `src/types.ts` | none |
| `engine/spring.ts` | `src/engine/spring.ts` | none |
| `engine/styles.ts` | `src/engine/styles.ts` | none |
| `engine/choreography.ts` | `src/engine/choreography.ts` | per-icon motion kept only for the icons in `icons.ts`. Two comment dashes were rewritten as colons so this repo stays free of em dashes. |
| `icons.ts` | entries from `src/icons/packs/*.ts` | only the icons this app mounts |
| `mount.ts` | adapted from `src/vanilla.ts` | no sound, outline style, still when the reader prefers reduced motion |

Prettier skips this directory (`.prettierignore`), so the engine stays diffable against that commit.
