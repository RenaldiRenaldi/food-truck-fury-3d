# deep-fix-play test decision

Keep CHROME_PATH support (browser selection only). Replace the conditional round
restart with a dedicated fresh sidestep round, then a dedicated bare timer round.
No game clocks, health, poses, or gameplay are mutated. Timer tolerance remains
0.94–1.06; phone-check.cjs is byte-identical to 08e2230.

The previous 0.6038465 result was measured immediately after
finish-ko-retry/390-sidestep-recovered.png. Its paired JSON has 19.5001 seconds
remaining before capture and 2.0569 after capture. A subsequent 3+ second timer
probe crosses zero and round end. This is a clipped measurement window, not
proof of slow game time. The new sample requires fight with timer <58.5 in a
fresh local round, records both phase values, runs for >10 seconds without
capture, and fails if either endpoint is not fight.

KO acceptance additionally reads actual K.O. text/class/font size and YOU WIN
DOM text alongside screenshots. A TIME finish or missing KO capture fails.

The original hypothesis that the 0.604 result sampled the round intro is not
supported by the retained screenshot receipt: the timer was nearly expired.
The fresh-round / already-ticking precondition covers both errors. It does not
loosen the timer ratio or alter the runtime timer.

Fresh 390 dedicated timer result: 10.0041 game seconds / 10.0718 wall seconds
= 0.9932783, both endpoints fight, no capture during the sample. Its 0.0677s
difference is below the unchanged 6% gate and consistent with snapshot timing
on a busy software-rendered page. This is not evidence for a 0.604 game clock.

The first fresh CPU KO attempt correctly failed: the large K.O. screenshot was
captured, but Taco lost (player HP 0, rival HP 58.376), and the new DOM assertion
rejected YOU LOSE. Evidence remains in ko-cpu-loss/ and ko-cpu-loss.log. Thus a
KO alone cannot pass the winner gate. For repeatable winner/UI acceptance the
finishing round now uses the public local mode with real attacks and actual
health reduction; no game-state writes. CPU behavior remains tested separately
by phone-check.cjs's natural CPU round in every viewport. This makes the test's
scope explicit instead of depending on a random CPU loss/win under SwiftShader.

A second local attempt recorded timer 0.9999026, natural KO (player 110 / rival
0), and visible YOU WIN, but exited by signal 143 before its final receipt;
it is retained as incomplete in ko/. The final run is separate in ko-final/.
Capture now sends the screenshot request before state reads, so diagnostics do
not defer the KO image until the phase has passed. This affects the test only.
