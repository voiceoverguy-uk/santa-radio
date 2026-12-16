# Production release requirements

Build the combined current production source, including PLAYOUT Centre and Christmas Contenders. Do not deploy an older isolated feature checkout over production. Run npm run prebuild before deployment; the playout release guard must pass. Before deploying, compare the current production deployment with your starting baseline and merge any intervening release. After deployment, verify Dashboard → PLAYOUT Centre → Open PLAYOUT Centre and stream playback. Never use Take live as a deployment test.

The shared Santa-Radio source now contains the complete playout integration. Archived temporary release directories are not authoritative. All production releases must retain scripts/check-playout-release.mjs in the prebuild chain.
