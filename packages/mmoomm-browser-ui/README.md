# MMOOMM browser UI artifact

This package builds the framework-free PCUI DOM extension exposed by the root
product package at `@teknokomo/mmoomm-playcanvas/browser-ui`. Its browser entry
is a self-contained ESM file with PCUI runtime and styles bundled into the same
artifact. React, PlayCanvas runtime policy, and network access are not bundled.

The entry exports `descriptor` and `createMmoommBrowserUi`. The factory accepts
an owned DOM container, the versioned `PlayCanvasWidgetController`, and an
optional `en` or `ru` locale. The authenticated Platformo host may inject
Ringo, exploration, navigation, ship operations, pilot skills, ship integrity,
structure placement, remote factory, mission, logistics, onboarding, and
organization capabilities; unavailable optional capabilities leave their
workspace windows disabled. The product artifact receives no user identity,
credentials, or direct network access. Exploration scan requests
contain only an operation UUID and an empty payload. The server resolves the
controlled ship and live position, applies the scan policy and cooldown, and
records discoveries once. The UI renders only localized discovery names and
experience totals from the authorized journal. Missing or malformed controllers render a
localized unavailable state. The returned handle owns its subscription, PCUI
components, DOM listeners, and injected styles; call `dispose()` when the host
unmounts the UI. The game surface is the full-window PlayCanvas application;
these PCUI/DOM controls are mounted inside that host-owned renderer rather than
inside the legacy MUI canvas widget.

The UI follows the browser color preference by default. An ancestor with
`data-theme="light"` or `data-theme="dark"` explicitly overrides that
preference, including PCUI controls. Its responsive rules wrap long labels and
constrain dialog content on narrow viewports.

The browser module descriptor includes `artifactType`, `browserUiAbiVersion`,
`productId`, `productVersion`, `hostContractVersion`, and `moduleFormat`. The
product adapter publishes the trusted binding as
`manifest.browserUi = { artifactPath, descriptor }`, where the descriptor adds
`artifactHash`. The hash is computed from the exact generated ESM bytes and is
kept separate from the PlayCanvas engine adapter hash.

`pnpm --filter @teknokomo/mmoomm-browser-ui build` writes `dist/browser-ui.mjs`,
its public declarations, and `dist/browser-ui.integrity.json` with the artifact
SHA-256. The integrity manifest is build output, not a trust source: the host
must compare the digest with the trusted product release registry before
executing the artifact.
