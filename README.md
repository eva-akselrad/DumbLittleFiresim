# DumbLittleFiresim

A simple cellular automata-based fire and fluid simulation (Advanced Thermodynamics Lab).

## Features
- **Dynamic Simulations:**
  - Sand, Water, Lava (fluid dynamics)
  - Wood, Coal (burnable materials)
  - Fire, Smoke (gas/combustion)
  - Gas Leak (explosive)
- **Oxygen System:** Optional simulation of oxygen depletion and diffusion.
- **Interactive Tools:** Adjustable brush size, simulation speed, and material selection.
- **Demo Presets:** "Backdraft" and "Gas Chamber" scenarios.

## Technical Details
- Built with a pixel-based grid (Cellular Automata).
- Uses Canvas API for rendering with pixelated image-rendering.
- Responsive layout using TailwindCSS.

## Project Structure
- `index.html`: Main application entry point.
- `style.css`: Custom CSS for UI components.
- `script.js`: Simulation engine and interaction logic.

## Usage
Simply open `index.html` in any modern web browser to start the simulation.
- Click and drag to place materials.
- Use the toolbar to switch between elements.
- Toggle "Simulate Oxygen" to see how fire reacts to confined spaces.
