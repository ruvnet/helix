# ADR 052 | Local signal exchange with SOMA

Proposed on 1 January 2027. Applies to the research viewer, mobile shell and console.

## Context

SOMA records device data. Helix reads dated observations. Neither application establishes that an imported recording belongs to a study or a particular person. The console also contains synthetic sample records.

## Decision

Exchange a single user selected JSON file. Both applications implement [the same validator](../../ui/exchange.js). The exact keys are `format`, `origin`, `kind`, `unit`, `t` and `values`. The format is `soma.helix/1`. The origin names the most recent writer, either `soma` or `helix`. It provides no authentication. Every import is unverified even after a second export.

Accept up to 1,000,000 bytes and 12,000 finite samples over at most 366 days. Elapsed seconds start at zero and strictly increase. Heart rate and resting heart rate use separate channels. Motion uses acceleration magnitude. Camera light is the mean green channel. USB and file CSI carry normalized deviation only. Bounds constrain storage. They do not assess health.

The [health adapter](../../ui/health-signals.js) runs behind a dedicated worker using the packaged Rust WASM. It accepts Apple Health XML up to 32 MB or FHIR R4 JSON up to 4 MB. It selects coded pulse observations, rejects conflicting timestamps, and filters to supported units. FHIR imports accept final, amended and corrected statuses and require a timezone. Mixed subject references are rejected. Missing references cannot prove identity. Users must select one person's file. Unsupported rows are excluded. No file input is treated as a complete medical record.

## Alternatives considered

URL parameters expose readings to history. Automatic account linking would require identity, access, retention and revocation controls. Explicit file handoff works with separate origins and requires neither.

## Consequences

Files are plaintext and can remain in downloads or synced folders. The apps exchange no names, wall clock times, source filenames, images, clinical notes or identifiers. Readings may still be sensitive. A clear action invalidates pending reads. The exchange page never writes to a dossier, score or diagnostic workflow. The main console keeps user records separate from the demo.

The mobile worker precaches eight explicit assets. Updates must bump its cache version. The compact console build omits the optional OpenMed bindings. Library defaults retain them. The console loads pinned OCR assets from its own origin only on image selection. See [OCR provenance](../../ui/ocr/README.md).

## Verification and rollback

Run `node --test ui/*.test.mjs`, then `node validation/soma-exchange.mjs ../sona` against the companion checkout. Rebuild the console with [the build script](../../validation/build-console.sh). Reverting the exchange UI requires no storage migration. If reverting service worker code, preserve the restricted cache policy and bump its version. Keep dependency fixes in place.

## Open questions

Record physical device results for Apple mobile browsers and BLE capture before claiming hardware interoperability. Authenticated file provenance and encrypted exports require a separate design.

## References

[A] [Mobile cache tests](../../ui/mobile.test.mjs), [compiled importer tests](../../ui/health-signals.test.mjs) and [cross repository contract](../../validation/soma-exchange.mjs).
