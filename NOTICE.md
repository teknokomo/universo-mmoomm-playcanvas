# Third-Party Notices

This repository is licensed under the Omsk Open License 0.2.0; see [LICENSE.md](LICENSE.md). These notices summarize the root workspace's direct runtime dependencies and the browser runtime peer:

- PlayCanvas, Colyseus Schema, fflate, json-stable-stringify, yauzl, and Zod — MIT License (workspace runtime dependencies).
- PlayCanvas PCUI and @playcanvas/observer — MIT License (bundled into the MMOOMM browser UI artifact; full notice is included with the artifact package).
- Colyseus SDK — MIT License (required peer dependency for the browser runtime).
- Platformo React Contracts — Omsk Open License 0.2.0 (neutral host lifecycle and extension SDK contracts).

The CycloneDX SBOM (`sbom.cdx.json`) is the machine-readable inventory for resolved workspace dependencies, including development and transitive dependencies and available license identifiers. Verify its currency against the lockfile for a release. This summary does not replace each dependency's license text; consult the corresponding dependency package for its full terms.
