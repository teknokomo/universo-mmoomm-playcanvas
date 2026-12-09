# MMOOMM MVP Plus runtime workflows

## Scope and evidence

The repository contains product source for the workflows below: PCUI browser panels, PlayCanvas widget controllers, contracts, server policies, generated authoring data, and acceptance-scenario definitions. Source presence describes an implemented code path; it does not prove that a Platformo revision imports, publishes, mounts, or successfully runs that path.

This guide records the product contract and the supported verification route. It makes no claim that browser, multiplayer, screenshot, or clean-database acceptance has passed.

## Runtime surface

The MMOOMM game application is authored as a full-window PlayCanvas application. Platformo owns the authenticated application route and renderer; this repository supplies the MMOOMM runtime and the separate `@teknokomo/mmoomm-playcanvas/browser-ui` PCUI artifact. The product UI is mounted inside the game workspace and does not create a second React runtime or access identity, credentials, or network APIs directly. The host injects the authenticated controller and optional capabilities.

The PCUI workspace uses a left icon rail and movable, resizable, minimizable, and maximizable section windows. It includes overview, controls, ship systems, integrity, production, missions, navigation, exploration, telemetry, communications, logistics, organization, and activity surfaces. Window layout is stored in browser-local storage. The game UI supports English and Russian and system, light, and dark themes; preference updates are sent through the onboarding host capability. Narrow-screen CSS exists, but its actual layout still needs browser review.

Panels that depend on a host capability are available only when the authenticated host supplies it. A missing or malformed controller produces a localized unavailable state. The product artifact itself is not the identity provider, persistence layer, application publisher, or realtime server.

## Player workflows

### First flight and preferences

The first-flight panel loads the player profile and lets the player choose a robot avatar, starter ship, and starting world. Training can be resumed, skipped, replayed, or advanced one configured step at a time. The player can save the interface language, theme, and camera-sensitivity preference. A changed starting selection may require reconnecting before entering that start. Mutations use versioned commands and refresh/retry states so an uncertain response is not shown as a confirmed save.

### Ship control, navigation, and gates

The game controller supplies the current flight state, movement/control actions, participant status, and HUD messages to the PlayCanvas UI. The navigation panel loads the authenticated ship's current world and reachable gates, shows distance and interaction range, and supports the gate-transfer lifecycle: reserve, commit, arrive, recover, or cancel where the current transfer state allows it. Gate and ship-world changes are server-authoritative; a browser action alone does not establish arrival.

The source includes multiple world and gate records for the generated scenario. It does not claim a seamless universe simulation or a fly-through animation for gate transfer.

### Fitting, inventory, market, and mining

The ship-operations panel shows the selected ship, equipment slots, cargo, mass/volume/power limits, nearby station inventory, and fitting presets. The player can preview a fit, apply a valid fit, save or apply a preset, and transfer supported items between ship cargo and a nearby station. The host and product policy validate ownership, slot compatibility, capacity, and operation results.

The PlayCanvas widget controller exposes the configured buy/sell market actions and mining action through the same PCUI workspace. Economy and mining policy validate station/market state, balance and cargo limits, active ship control, mining equipment, target range, remaining asteroid material, and cooldown before recording results. Mining output is credited through the authoritative operation path.

### Production chains

The production dialog is rendered in the PCUI workspace. It loads available facilities, worlds, recipes, jobs, and production state; the player can compose ordered recipe steps with batch counts, initialize a production state, reserve inputs, start and complete a job, cancel it, or recover an interrupted job when allowed. The server policy accounts for recipe inputs, output, queue and buffer capacities, power/fuel, elapsed progress, and configured offline-progress limits.

The generated production data and reusable chain policy are suitable source foundations for later digital-twin work. This source does not represent a connected factory, PLC, or live industrial control system.

### Remote factories and logistics

The remote-factory panel lists configured orbital sites and the player's installations. It supports installing a factory, queuing cycles, supplying configured inputs from ship cargo, starting, pausing, resuming, recovering, restarting, and collecting output. Factories are managed remotely as server-owned state; this workflow does not require a walkable planetary scene.

The logistics panel displays configured locations, carriers, inventory, and shipments. It supports reserving cargo, dispatching, delivering, or cancelling shipments according to their current state. The logistics policy checks available stock, active reservations, shipment capacity, units, and valid state transitions.

### Missions and organizations

The mission board lists available and active missions, progress, status, and rewards. Players can accept a mission, refresh event-derived progress, and claim a completed reward. Mission progression and reward claiming are policy-controlled and idempotent; generated scenarios include a gate-visit objective. These sources do not imply NPC dialogue or autonomous NPC behavior.

The organization panel supports organization creation and search, invitations and acceptance, member/role views, role-scoped shared-resource deposits and withdrawals, and refresh/retry flows. Authorization and balances must come from the host-backed organization service.

The activity window provides a paged, filterable journal of completed MMOOMM commands for the authenticated player in the current application and workspace. It displays localized event names and times, and only sends allowlisted destination hints when a player opens a related section. Opening the window or using Refresh checks for new events; the response contains no actor, workspace, operation, or private domain identifiers.

### Exploration and Ringo

Exploration allows an authorized player to scan an eligible nearby site and review a paged discovery journal with localized names, timestamps, and configured experience rewards. The trusted host resolves the controlled ship and live position, applies range/cooldown/eligibility policy, and records a discovery once. The browser sends an operation identifier rather than a client-supplied position.

Ringo is embedded as an optional PCUI communications panel over a host-provided shared provider. It can list providers and conversations, load paged message history, search eligible participants, add a participant, and send a message with an idempotency key. The provider remains responsible for membership and message authorization. The browser artifact receives no credentials or direct network access.

### Skills, ship integrity, and structures

The pilot-skills panel shows skill levels, prerequisites, training progress, and configured effects. Training can be started or cancelled; source policy exposes per-level mining-yield and production-speed modifiers for eligible skills.

The ship-integrity panel loads hull condition, damage history, and repair-material costs, and submits configured damage events or station repair actions through the host command path. Realtime update events can refresh the panel. The source does not claim a full combat-damage simulation.

The structure-placement panel loads configured zones and blueprints, shows required and available materials, and submits placement against the authoritative world revision. Server policy checks supported zone type, cost, position limits, overlap/collision, idempotency, and world-wide placement state. The browser adapter supports host-broadcast update events so mounted clients can refresh their snapshots. Zone records can describe orbital, surface, or industrial sites; this does not provide a walkable planet-landing feature.

## Renderer catalog note

The current generator catalog defines the MMOOMM game application with the `playcanvas-full-window` renderer and the `playcanvas` template. MMOOMM's in-game shell is this full-window PlayCanvas/PCUI application. The catalog also defines separate `platformo-mui` applications for companion services and domain workflows. Standalone Ringo uses the dedicated `messenger-app` layout, while the MMOOMM panel connects to the same Ringo provider. Migrating every companion application to PlayCanvas would require a separate catalog change. Generic Platformo MUI documentation remains platform documentation.

## Generation, import, and verification

Generate the product authoring data from the checked-in generator source rather than hand-writing metahub/application configuration:

```bash
pnpm bundle:generate --plan-only --out /tmp/mmoomm-plan.json
pnpm bundle:generate --bundle-only --out /tmp/mmoomm-bundle.json
```

The generator plan contains the authored metahubs, applications, world/domain data, product configuration, and scenario references needed by the host importer. The optional `mmoomm-bundle-archive` transport can pack a validated authoring bundle or generator plan into a bounded ZIP, then validate or unpack it. The ZIP contains exactly one `bundle.json` entry; it is not an arbitrary multi-file application installer and does not itself publish or run an application. The host owns import into Platformo, product-adapter verification, publication, identity/authorization, persistence, and runtime mounting. See [Testing](../guides/testing.md) for product-local checks and archive commands.

The product repository's source-level check commands are:

```bash
pnpm test:fast
pnpm test:bundle
pnpm build
pnpm lint
pnpm format:check
```

For a focused PCUI check, use `pnpm test:browser-ui`; build its browser artifact with `pnpm run build:browser-ui`. These commands check product sources and packed artifacts; they do not prove host import or runtime acceptance. See [Setup and development](../guides/setup.md) and [Testing](../guides/testing.md) for details.

For clean-database import and real application runtime, use the Platformo checkout's Playwright gate:

```bash
pnpm test:e2e:mmoomm-app-gate:local-supabase
```

Run that host command from the Platformo repository; the gate owns the minimal local Supabase setup and its Playwright import/run flow. Do not substitute `pnpm dev` for the E2E wrapper.

Runtime acceptance should record the exact product and host revisions and verify a fresh import, full-window PlayCanvas/PCUI mounting, representative workflows above, reconnect/retry behavior, and two authenticated users in separate browser contexts. Capture actual browser screenshots for English and Russian, light and dark themes, desktop/tablet/mobile sizes, and check keyboard operation and page-level horizontal overflow. These are required evidence points, not results asserted by this guide.

## Source map

- PCUI workspace and product panels: `packages/mmoomm-browser-ui/src/`.
- PlayCanvas host-controller adapters: `packages/runtime/src/adapter/` and `packages/runtime/src/mining/`.
- Product contracts and command shapes: `packages/contracts/src/`.
- Server-authoritative policies: `packages/server-policy/src/`.
- Generated application suite and acceptance-scenario definitions: `packages/authoring/src/generator/`.
