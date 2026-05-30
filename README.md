# 3D Cup Marker Generator

An interactive, browser-based 3D modeling tool designed to generate customizable cup markers (glass clips) with dual-sided text. The application exports directly as multi-part **3MF project files** (fully pre-aligned and ready for multi-filament printing with **Bambu Lab AMS** or **Prusa MMU**) or as binary **STL files**.

![Preview Diagram](https://raw.githubusercontent.com/google/material-design-icons/master/png/action/visibility/black/24dp/2x/outline_visibility_black_24dp.png) *Use the WebGL-powered viewer to review and calibrate your markers in real-time, clipped directly onto a virtual glass.*

---

## 🚀 Features

- **Interactive 3D Preview**: Rotatable, zoomable WebGL scene using Three.js, simulating the clip sitting on a semi-transparent glass tumbler.
- **AMS-Ready 3MF Export**: Packages meshes into a structured 3MF container. The text meshes and body mesh are exported as separate overlapping parts within a single assembly component. Bambu Studio preserves their alignment, allowing you to color them with a click.
- **Dual-Sided Text**: Inscribe names on Side A (front) and custom labels (e.g. beverage type) on Side B (back). Back text is automatically flipped so it reads correctly.
- **Text Styles**:
  - *Raised (Embossed)*: Sits proud of the clip face.
  - *Engraved (Recessed)*: Carved into the surface (prints flat on the bed without supports).
  - *Flush (Multi-color)*: Slices flush with the first layers, ideal for flat multi-color plates.
- **Custom Font Engine**: Loaded dynamically via `opentype.js`. Choose from presets (Roboto, Inter, Playfair Display) or drag-and-drop any local `.ttf` or `.otf` font file.
- **Calibration Controls**:
  - *Slot Gap*: Match the rim thickness of wine glasses (1.2mm), tumblers (2.2mm), or mugs (4.5mm).
  - *Arm Style*: Choose from Straight, Wavy, or Curved profiles.
  - *Pre-Tension*: Angles the flexible inner arm slightly tight to ensure a secure grip.

---

## 📂 File Structure

```
cup-marker-generator/
├── index.html        # Main HTML shell and settings controls
├── styles.css        # Premium dark glassmorphic UI design
├── app.js            # Main application loop, WebGL context, and event handling
├── geometry.js       # Core math and Three.js extrusions for the body & fonts
├── exporter.js       # ZIP-packaging 3MF serializer and binary STL writer
└── README.md         # Documentation
```

---

## 💻 Running Locally

Because the application uses ES Modules and dynamically fetches font files, **it must be run from a local web server** to prevent browser CORS security blocks.

### Quick Run using Node.js
If you have Node.js installed, open a command prompt in the workspace folder and run:

```bash
npx serve ./
```
Or use python:
```bash
python -m http.server 8000
```
Then open [http://localhost:3000](http://localhost:3000) or [http://localhost:8000](http://localhost:8000) in your web browser.

---

## 🖨️ Bambu Studio & AMS Slicing Guide

To achieve high-quality, readable results with your Bambu AMS setup:

1. **Importing the 3MF**:
   - Drag and drop the exported `.3mf` file into Bambu Studio.
   - Bambu Studio will prompt: *"Multiple objects detected, do you want to load them as a single multi-part object?"*
   - **Click "Yes"**. This keeps the body and text parts locked in place.
2. **Assigning Colors**:
   - Go to the **Objects** list in the left-hand sidebar of Bambu Studio.
   - Expand the imported clip object to see its sub-parts: `Body`, `Text_A`, and `Text_B`.
   - Right-click each text part and assign it to your text filament slot (e.g. Filament #2, Black), and the body to your clip filament slot (e.g. Filament #1, Pink).
3. **Printing Flat (No Supports)**:
   - Make sure the clip lies flat on the build plate (this is its default export orientation).
   - If using **Flush** or **Recessed** text styles, the bottom layer will be completely flat and print perfectly without support.
   - If you choose **Raised** text on both sides, printing it flat will require supports for the downward-facing raised text. For a clean finish, we recommend:
     - Set Front Text to **Raised** and Back Text to **Recessed** or **None**.
     - Or use **Flush** text for both sides, which makes a perfectly smooth, dual-sided multi-color plate!
4. **Material Recommendation**:
   - **PETG** is highly recommended for its natural flexibility and fatigue resistance, which helps the springy inner arm keep its grip over many uses.
   - **PLA** is also suitable, but may deform slightly if left on thick cups for long periods, or snap if bent excessively.
