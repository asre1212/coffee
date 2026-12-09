# Startup without a splash

Coffee opens directly to the journal. The seasonal launch overlay, artwork,
styles and script have been removed at the owner's request. No startup delay or
replacement animation is added. Normal application loading, errors, saved data
and service-worker installation/update behavior remain separate.

`node tests/splash-ui.test.cjs` checks that ordinary and emulated standalone
launches never insert the seasonal overlay, and that manual entry survives a
reload. The historical test filename is retained for the no-splash regression.
This is local Chromium coverage, not physical iPhone or installed Safari testing.
