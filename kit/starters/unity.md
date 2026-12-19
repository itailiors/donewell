# Starter: Unity game

- Files only if missing: a Unity `.gitignore` (Library/, Temp/, Obj/, Build/, Builds/, Logs/, UserSettings/,
  MemoryCaptures/, *.csproj, *.sln) and `.gitattributes` for LFS on binary assets if the project has big art or audio.
- CLAUDE.md names: Unity version (from `ProjectSettings/ProjectVersion.txt`), render pipeline, input system, the
  netcode package if any, the main scene, and the folder layout under `Assets/`.
- Checks for Definition of done: code compiles (in the cloud: `dotnet build` is not possible without Unity; say so).
  On the PC: the Editor console has no new errors; EditMode/PlayMode tests pass if they exist
  (`Unity -batchmode -runTests -testPlatform EditMode -projectPath .`); a play-through of the changed scene.
- Networked games add `guides/multiplayer.md`.
- Gotchas: never edit `.meta` GUIDs by hand; scene and prefab YAML merges break, so one session per scene; ask before
  changing Project Settings.
