# Desktop timing diagnosis — fresh finish session, 10 December 2026

The isolated current-tree 1024×576 context completed every gameplay assertion
with errors `[]`. Ten punch inputs produced ten starts over 1507.4ms,
then idle after 391.3ms. Ten cross inputs produced ten starts over 1477.5ms,
then idle after 486.3ms. The scheduled host burst is nine 160ms intervals
(1440ms); the in-page span, rather than CDP acknowledgement time, remains
subject to the unchanged 2000ms assertion.

Comparison with bfcbbfb shows no change to action(), attack restart,
300ms punch / 340ms cross cadence, simulation flushing on attack input,
or latest-press cancellation. The added movement branch sets walk playback
direction only during walk/idle; dash direction is captured only for dash.
The KO and CPU adjustments do not run on the lab attack path. Runtime files
match tested-tree.json byte for byte. No runtime timing adjustment was needed.

Diagnosis: harness/host dispatch contention, not an attack-cadence regression.
The prior retry PID 89659 was still alive at the start of this session, with
two Chromium process trees. It was explicitly terminated before isolation.
The original failure log has no numeric failing span, so its exact overrun
cannot be reconstructed. The passing current-tree numbers above establish
that the supplied visual repair does not inherently exceed the timing gate;
they do not identify a particular Chromium compositor stall conclusively.

The harness now writes host dispatch/acknowledgement durations and in-page
spans before asserting, so a future overrun retains the diagnostic numbers.
Its final context-count assertion now respects an explicit viewport filter;
an unfiltered fresh run still requires all three contexts. The initial
isolated run had passed its context but exited 1 solely at that old final
three-context assertion. Its receipt is retained in desktop-isolated/ and
must not be represented as a full-suite exit-zero receipt.

Dedicated plain-public-build defense check: three real CDP dash starts each
cancelled into guard after 78.4ms, 98.8ms and 93.2ms. Position moved from
-0.900 to -1.521, facing stayed +1, errors were empty. The screencast delivered
zero frames; the event receipt and final screenshot prove the check, with no
claim that this is a motion recording.

The full fresh suite independently passed the desktop bursts too: punch
10 inputs / 10 starts, host dispatch 1494ms, acknowledgement 1910ms,
in-page span 1891.2ms and recovery 388.8ms; cross 10/10, host dispatch
1468ms, acknowledgement 1482ms, span 1478.0ms and recovery 487.8ms.
The punch span widened by about 397ms beyond the host dispatch window while
its recovery remained normal. This is direct evidence of variable browser
input delivery under software rendering rather than a changed attack duration.
The two-second gate still measures that delivered span and remains intact.
