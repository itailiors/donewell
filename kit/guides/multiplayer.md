# Multiplayer guide (Unity Netcode, multiplayer physics)

These go in the Definition of done of any networked game:
- Write down who owns what (server-authoritative or client-authoritative, per object type) in CLAUDE.md. FOLK
- Every networked change is tried with a host and at least one client (ParrelSync or a second build), not in a single
  Editor play mode. FOLK
- Physics objects shared by players: test with simulated latency and packet loss (e.g. 100 ms / 2 % loss) and
  say what was seen. FOLK. In Netcode for GameObjects 2.x that is the Network Simulator in the Multiplayer Tools package
  (`com.unity.multiplayer.tools`); Unity Transport's own `DebugSimulator` no longer does anything. OTHERS 2026-12-21
  https://docs.unity3d.com/Packages/com.unity.multiplayer.tools@2.2/manual/network-simulator.html and
  https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.8/api/Unity.Netcode.Transports.UTP.UnityTransport.html
- Proximity voice or chat: test with two clients at near and far range. FOLK
- What can't run in the cloud (Editor, builds, two clients) goes on the "Not checked" list with exact steps.
