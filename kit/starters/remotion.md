# Starter: Remotion video

- 30 fps, 1080x1920 for shorts. Shared components are ask-first (`askFirst` in workflow.json); per-video files are free.
- Preview in Remotion Studio (`npm run dev`) instead of full renders; a preview file renders only the changed frames:
  `--frames=<a>-<b> --scale=0.5`.
- Checks: `npx tsc --noEmit`; a short render of what changed, looked at; plus `guides/video.md` checks for anything posted.
- Load the official `remotion-best-practices` skill when it is installed; check APIs in `remotion-docs` before relying on memory.
