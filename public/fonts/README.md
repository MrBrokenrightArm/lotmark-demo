# Self-hosted fonts

Drop subset **.woff2** files here (Latin + the punctuation used). No external CDN — this keeps
the app CSP-clean and offline-capable. `app/globals.css` already declares the `@font-face` rules
pointing at these exact filenames:

- `HankenGrotesk-Medium.woff2`, `HankenGrotesk-SemiBold.woff2`, `HankenGrotesk-Bold.woff2`  (500/600/700)
- `IBMPlexSans-Regular.woff2`, `IBMPlexSans-Medium.woff2`, `IBMPlexSans-SemiBold.woff2`        (400/500/600)
- `IBMPlexMono-Regular.woff2`, `IBMPlexMono-Medium.woff2`                                       (400/500)

All three families are SIL OFL (free to self-host). Subset with e.g. `glyphhanger` or `fonttools`
to keep payload small. Until the files exist, the UI falls back to the system font stack.
