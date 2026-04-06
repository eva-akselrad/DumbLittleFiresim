# Oxygen Simulation Overhaul Plan

## 1. Core Problem Analysis
- **In-Place Bias:** The current oxygen update modifies the array while reading it, causing oxygen to "flow" faster toward the bottom-right and creating unstable behavior in enclosed spaces.
- **Leakage:** Oxygen can "leak" into rooms if the diffusion math doesn't strictly account for walls as total barriers.
- **Scale:** Simple background re-oxygenation was too aggressive, but the current diffusion might be too slow or biased to properly smother fire in a way that feels "right."

## 2. New Strategy: Stable Diffusion
- **Dual Buffers:** Introduce a `nextOxygen` buffer. We will calculate the new oxygen state based on the current state and then swap them. This eliminates directional bias.
- **Strict Boundary Conditions:**
    - **WALL:** Oxygen level is always 0. No diffusion allowed through walls.
    - **SKY/SIDES:** Top row and side edges are "Infinite Sources" (fixed at 100% oxygen).
    - **AIR/ELEMENTS:** Oxygen diffuses between neighbors.
- **Diffusion Math:** Use the standard Laplacian diffusion equation: 
  `Next = Current + (Average_of_Neighbors - Current) * Diffusion_Rate`.
- **Consumption:** Fire will consume oxygen from the `nextOxygen` buffer directly to ensure it has an immediate impact on the local concentration.

## 3. Implementation Steps
1.  **Initialize Buffer:** Create `nextOxygen = new Float32Array(width * height)`.
2.  **Rewrite Update Loop:**
    - Calculate diffusion for every non-wall pixel using the current `oxygen` values.
    - Apply "Infinite Source" logic to edges.
    - Ensure walls remain at 0.
3.  **Update Fire Consumption:** Increase fire oxygen consumption to make smothering more noticeable in sealed environments.
4.  **Visual Feedback:** Ensure the stats panel correctly reflects the "O2 SYSTEM" state and consider adding a small visual hint (like smoke color shifting) if oxygen is very low.

## 4. Gemini-Specific Testing & Debug Tools
- **Goal:** Provide programmatic access to the simulation state to verify oxygen smothering without manual clicking.
- **Strategy:**
    - **Global Debug Hooks:** Expose the `grid` and `oxygen` arrays on the `window` object so they can be inspected or modified via `run_shell_command` (if using a headless browser) or future automation.
    - **State Snapshot Tool:** Create a `debug/` folder containing a `tester.js` script. This script will:
        - Provide `buildRoom(x, y, w, h)` and `addMaterial(x, y, type, radius)` functions.
        - Include an `assertSmother(frames)` function that runs the simulation for a set number of frames and verifies if oxygen dropped below a threshold.
    - **Oxygen Visualizer:** Add a toggleable "Debug Layer" in the UI that colors pixels based on their oxygen level (e.g., blue overlay for 100%, red for 0%) so I can visually confirm diffusion patterns.

## 5. Implementation Steps
1.  **Initialize Buffer:** Create `nextOxygen = new Float32Array(width * height)`.
2.  **Rewrite Update Loop:**
    - Calculate diffusion for every non-wall pixel using the current `oxygen` values.
    - Apply "Infinite Source" logic to edges.
3.  **Update Fire Consumption:** Increase fire oxygen consumption to make smothering more noticeable in sealed environments.
4.  **Create Debug Tools:** 
    - Add `/debug/tester.js`.
    - Update `.gitignore` to exclude `/debug/` and any generated test artifacts.
5.  **Visual Feedback:** Add the Oxygen Debug Overlay to the UI.

## 6. Stability Check
- Ensure the diffusion rate `k` is less than `0.25` to prevent the simulation from exploding (mathematical stability limit for 2D grids).
