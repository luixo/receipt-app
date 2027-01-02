# Validate `hermes-intl` on Receipt App

Compare `test/native-hermes-intl` with `fix/native-intl-supported-values` (`37f42a1d3`, FormatJS). Both start from `aa7c3bb44`; unmodified main lacks the startup fix. The first candidate commit (`5db04302e`) is the mobile swap alone. The next adds the development check and this plan. No regional-format branches are included.

## Build and run

Use separate clean checkouts, Bun 1.5.0, Node 26, the same reachable test backend (`EXPO_PUBLIC_API_BASE_URL`) and a test account. Run from the repo root. Use a Mac for iOS.

1. `bun run install:immutable`, then `bun run native:prebuild`. Rebuild each binary; Expo Go, reloading JS and an OTA update cannot supply the native module.
2. `bun run native:run:ios` or `bun run native:run:android`. Stop the other checkout's Metro first. Cold-launch, reload and reopen a receipt. Fail on a missing native module warning, a startup exception or a blank screen.
3. On the candidate, sign in, open the currency picker and wait for the list. Close the picker, open the Expo developer menu (shake or press `m` in Metro), then select **Check receipt Intl**. Capture the result on both platforms. The check reads the cached `currency.getList` response; it makes no requests or writes.
4. Repeat the manual checks below in release builds (`bun run native:run:ios --configuration Release` / `bun run native:run:android --variant release`). There is no diagnostic menu in release.

## Acceptance checks

- **Money:** The menu checks exact bigint formatting, Russian plurals and ₽, locale overrides, Arabic digits, a New York DST jump, and nonempty names or fallbacks and amounts for every server code in English and Russian. Expect 306 server codes on Bun 1.5.0, including 145 absent from the package's list (161 after removing XDR). Investigate different counts; never filter the picker to the device list. Verify SLE, XCG and ZWG labels and select CLF and UYW despite their absence from the device list.
- **Editing:** Create and reopen test receipts or debts with JPY `1234`, USD `12.00`, BHD `1.234` and CLF `1.2345`. Check symbols, placement, grouping, trailing zeros, blank vs zero and unchanged blur. Verify the same minor units on web. Block on any precision loss or rejected server currency.
- **Region:** Try en-US, ru-RU, de-DE, English with German region, sv-SE and Arabic digits. Compare display, keyboard input, paste and blur. Check grouped spaces, alternate decimal separators, non-ASCII minus and bidirectional marks. Change region and custom separators, foreground, then restart. Record device preferences separately from locale defaults. This branch does **not** implement live Expo preference sync or localized parsing; distinguish pre-existing limitations from newly uneditable output.
- **Dates:** Confirm receipt dates do not shift a day, and zoned times follow the intended time zone across DST. Try 12/24-hour clocks and a non-Gregorian calendar. Temporal is still polyfilled and `DateTimeFormat` is still platform-backed. Retest calendar, date order, first weekday and separator overrides with their respective regional branches when integrated.
- **Release:** On the same physical devices, alternate five cold launches per binary. Compare median time to usable receipt, first and repeat picker opens, memory and installed size. Size growth is accepted; investigate consistent stalls or crashes. Do not time the diagnostic itself.

Record commit, OS/device, build mode, locale/region, time zone, menu result and any failing value with expected vs actual output. Require both platforms to pass before promoting the swap. Keep the FormatJS baseline available for rollback; never send the candidate JS to older binaries.
