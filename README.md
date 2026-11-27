# Meridian — portfolio globe

© 2026 Multiplicity LLC. All rights reserved. This is proprietary; see [LICENSE](LICENSE).

A scroll-driven 3D globe of every project, with a page per project showing a 3D view, updates, drawings, proposals and materials.

## Run locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Edit content

- **Projects:** `js/data.js`. Each project has a location, figures, updates, and optional `modelUrl` and `ue5StreamUrl` fields.
- **Story text and route:** `js/story.js`.
- **Google Photorealistic 3D cities:** `js/config.js`. Restrict the key to your domain before you add it, because the key is public on this site.

## Unreal Engine 5: playable 3D on a project page

Browsers can't run a UE5 game directly. The game runs on a computer with a GPU, and **Pixel Streaming** sends its video to the web page. Mouse, keyboard, touch and gamepad input go back to the game. The project page already has an **Unreal Engine live** tab that embeds the stream.

1. **Enable the plugin.** In your UE5 project, open Edit → Plugins, enable **Pixel Streaming 2**, and restart the editor.
2. **Make it playable.** Set a default Game Mode with a walkable pawn, for example the First Person template's character. Investors drive it with WASD and the mouse.
3. **Package it.** Use Platforms → Windows → Package Project with the Shipping configuration.
4. **Start the signalling server.** Download the [Pixel Streaming Infrastructure](https://github.com/EpicGamesExt/PixelStreamingInfrastructure) branch that matches your engine version and run `SignallingWebServer/platform_scripts/cmd/start_with_stun.bat`.
5. **Run the game connected to it:**
   ```
   MyProject.exe -PixelStreamingURL=ws://localhost:8888 -RenderOffscreen -ResX=1920 -ResY=1080
   ```
   Open http://localhost to check that it plays.
6. **Put it online over HTTPS.** This site is served over HTTPS, so the stream must be too. Pick one:
   - **Managed hosting (easiest):** Arcware Cloud, Vagon Streams, Eagle 3D Streaming or PureWeb. Upload the packaged build and they give you a player URL.
   - **Your own GPU server:** for example an AWS `g5`/`g6` or Azure NV-series Windows instance. Run steps 4 and 5 on it, then put a domain and TLS certificate in front of it.
7. **Connect it.** Paste the player URL into that project's `ue5StreamUrl` in `js/data.js`, then commit and push. The **Unreal Engine live** tab shows the game, and **Play full screen** gives it the whole screen.

**Cost:** each viewer uses one GPU instance while they're connected. For investor meetings, start the instance just before the meeting, or use a managed host that starts one on demand.

**Without streaming:** to show a model rather than a game, export it from Unreal as `.glb` (with the glTF Exporter plugin) and set `modelUrl`. It then renders right in the browser.
