# Security

Use [private vulnerability reporting](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new) for a suspected vulnerability. Include the app version, device type and a minimal reproduction with dummy data. Do not attach live credentials, raw telemetry, personal identifiers or signing material.

Keep TCP 2942 (game), 2943 (profile sync) and 2944 (LAN Crew) on a trusted network. Internet Crew uses WebRTC and does not require forwarding these ports. Never share a profile pairing key or a game passphrase as a Crew invitation. If a room code leaks, lock entry, remove unknown players and change the code before reopening.

For persistent Crew rooms, share only the invitation or short code. Protect your personal seat key and the room creation key. Remove compromised seats and rotate the invitation. Do not include real room links or keys in public screenshots.

If a passphrase is exposed, disconnect, disable actions, restore Local Only and regenerate the passphrase in game. Contact [RSI Support](https://support.robertsspaceindustries.com/) privately for incidents affecting the game or its players. See the [CIG developer terms](app/src/main/assets/cig/LICENSE).
