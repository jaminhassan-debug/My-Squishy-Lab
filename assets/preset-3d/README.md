# My Squishy Lab: 32 estimated 3D presets

These are original game models estimated from real squishy toy product photos and, where published, product proportions. They are not scans or exact replicas. The game's existing names, faces and colourable sections are retained. Unseen backs, limb joins and small details are estimates.

The cube, cat, pig and gummy-bear references include Schylling's official product pages. Axolotls, cupcakes, butter bars, dumplings, paw shapes and other animals use the retailer references recorded in `manifest-v1.json`. Fantasy and glitter variants use the corresponding physical toy family as their body reference; their decorative designs remain original.

## Files

- `My_Squishy_Lab_3D_Assets.zip`: all 32 individual GLB files, embedded textures, materials and reference notes. Extract the archive before opening a GLB.
- `meshes-v1.bin`: the same geometry in the game's compact runtime format.
- `preview-atlas-v1.png`: actual front-quarter renders of the 32 models, used in the preset picker.
- `manifest-v1.json`: model names, geometry counts, depth estimates, materials and source URLs. Its `glb` names refer to files inside the ZIP.
- `model-inputs.json`: matching artwork and outline frames for reproducible export.

Models have rounded backs and solid depth. Printed artwork stays on the front. Every model has at most 1,800 vertices and a closed, connected surface, and uses the existing poke, squeeze and recovery system. Preset recolouring keeps the model. Changing the drawing silhouette falls back to the custom drawing mesh so added details are retained.

Existing saved drawings and toys keep their geometry and colouring. Newly selected presets use the new 3D model identity; that identity is retained in saved toys and backups.

## Rebuild and check

Python dependencies: numpy, scipy, scikit-image, trimesh and Pillow. Node image-export scripts require `@napi-rs/canvas` on NODE_PATH.

1. Run `scripts/export-preset-model-inputs.cjs` with Node.
2. Run `scripts/build-preset-3d.py` with Python.
3. Run `scripts/render-preset-3d.py` with Python.
4. Run `node --test tests/*.cjs` and the native Canvas check in `scripts/check-preset-3d-integration.cjs`.

Rendering, topology, colour binding, save/restore and simulated squeeze checks are automated. Real-device appearance and performance still require review on the target iPad/Fire/phone hardware.
