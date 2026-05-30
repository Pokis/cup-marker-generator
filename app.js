import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as opentype from 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js';
import { createMarkerBodyMesh, create3DText } from './geometry.js?v=1.0.4';
import { exportTo3MF, exportToSTL } from './exporter.js?v=1.0.4';

// Default fonts configuration
const FONT_URLS = {
    roboto: './fonts/Roboto-Regular.ttf',
    outfit: 'https://raw.githubusercontent.com/google/fonts/main/ofl/outfit/Outfit%5Bwght%5D.ttf',
    playfair: 'https://raw.githubusercontent.com/google/fonts/main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf',
    lobster: 'https://raw.githubusercontent.com/google/fonts/main/ofl/lobster/Lobster-Regular.ttf'
};

// Application State
const state = {
    fontCache: {
        roboto: null,
        outfit: null,
        playfair: null,
        lobster: null,
        custom: null
    },
    currentFontName: 'roboto',
    activeTab: 'text-settings',
    showCup: true,
    
    // Meshes
    bodyMesh: null,
    textMeshA: null,
    textMeshB: null,
    glassCupGroup: null,
    markerGroup: null
};

// Three.js Globals
let scene, camera, renderer, controls;
let container;

// UI Elements
const els = {
    textFront: document.getElementById('text-front'),
    textBack: document.getElementById('text-back'),
    fontSelect: document.getElementById('font-select'),
    fontUploadGroup: document.getElementById('font-upload-group'),
    fontFileInput: document.getElementById('font-file-input'),
    fileUploadLabel: document.getElementById('file-upload-label'),
    fontBadge: document.getElementById('font-badge'),
    textType: document.getElementById('text-type'),
    fontSize: document.getElementById('font-size'),
    textDepth: document.getElementById('text-depth'),
    textOffsetX: document.getElementById('text-offset-x'),
    textOffsetY: document.getElementById('text-offset-y'),
    
    bodyLength: document.getElementById('body-length'),
    bodyHeight: document.getElementById('body-height'),
    bodyThickness: document.getElementById('body-thickness'),
    bodyRadius: document.getElementById('body-radius'),
    bevelSize: document.getElementById('bevel-size'),
    
    slotGap: document.getElementById('slot-gap'),
    slotDepth: document.getElementById('slot-depth'),
    armThickness: document.getElementById('arm-thickness'),
    clipTension: document.getElementById('clip-tension'),
    armStyle: document.getElementById('arm-style'),
    
    colorBody: document.getElementById('color-body'),
    colorTextA: document.getElementById('color-text-a'),
    colorTextB: document.getElementById('color-text-b'),
    colorBg: document.getElementById('color-bg'),
    
    btnExport3mf: document.getElementById('btn-export-3mf'),
    btnExportStl: document.getElementById('btn-export-stl'),
    toggleCup: document.getElementById('toggle-cup'),
    loadingOverlay: document.getElementById('loading-overlay'),
    loadingMessage: document.getElementById('loading-message'),
    
    tabs: document.querySelectorAll('.tab-btn'),
    sections: document.querySelectorAll('.form-section')
};

// Initialize Application
window.addEventListener('DOMContentLoaded', async () => {
    init3D();
    setupUI();
    
    // Load initial font (Roboto)
    updateLoadingMessage("Downloading font library...");
    try {
        state.fontCache.roboto = await loadFont(FONT_URLS.roboto);
        document.body.classList.add('loaded');
        rebuildMarker();
    } catch (err) {
        console.error("Failed to load initial font:", err);
        updateLoadingMessage("Error: Failed to load font assets. Please check your internet connection.");
    }
});

// Setup 3D Viewport
function init3D() {
    container = document.getElementById('viewer-container');
    
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(els.colorBg.value);
    
    // Camera
    camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 1, 1000);
    camera.position.set(0, 50, 110);
    
    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);
    
    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't orbit below floor too much
    controls.minDistance = 20;
    controls.maxDistance = 300;
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);
    
    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight1.position.set(50, 80, 50);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 2048;
    dirLight1.shadow.mapSize.height = 2048;
    dirLight1.shadow.camera.near = 10;
    dirLight1.shadow.camera.far = 250;
    const d = 40;
    dirLight1.shadow.camera.left = -d;
    dirLight1.shadow.camera.right = d;
    dirLight1.shadow.camera.top = d;
    dirLight1.shadow.camera.bottom = -d;
    dirLight1.shadow.bias = -0.0005;
    scene.add(dirLight1);
    
    const dirLight2 = new THREE.DirectionalLight(0xaaccff, 0.4);
    dirLight2.position.set(-50, 30, -50);
    scene.add(dirLight2);
    
    // Grid floor
    const grid = new THREE.GridHelper(200, 50, 0x333333, 0x1a1a1a);
    grid.position.y = -0.1;
    scene.add(grid);
    
    // Groups
    state.markerGroup = new THREE.Group();
    scene.add(state.markerGroup);
    
    // Build Glass visualization
    createGlassCup();
    
    // Resize Listener
    window.addEventListener('resize', onWindowResize);
    
    // Render loop
    animate();
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

function onWindowResize() {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// Generate the 3D Glass Cup model
function createGlassCup() {
    state.glassCupGroup = new THREE.Group();
    
    // Lathe points for a standard tumbler glass
    // x = radius, y = height
    const points = [];
    const height = 90;
    const rTop = 33.0; // Rim outer radius is 33mm (66mm diameter glass)
    const rBottom = 26.0;
    const thickness = 1.8;
    
    // Outer wall profile
    for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const y = t * height;
        const x = rBottom + t * (rTop - rBottom);
        points.push(new THREE.Vector2(x, y));
    }
    
    // Inner wall profile (going down inside)
    for (let i = 20; i >= 0; i--) {
        const t = i / 20;
        const y = Math.max(thickness, t * height); // leave thickness at bottom
        const x = rBottom - thickness + t * ((rTop - thickness) - (rBottom - thickness));
        points.push(new THREE.Vector2(x, y));
    }
    
    // Bottom flat face center
    points.push(new THREE.Vector2(0, thickness));
    points.push(new THREE.Vector2(0, 0));
    
    const geometry = new THREE.LatheGeometry(points, 48);
    
    const material = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        transmission: 0.9, // high glass transmission
        thickness: thickness, // physical refraction thickness
        opacity: 0.2,
        transparent: true,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        ior: 1.5,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    
    const glassMesh = new THREE.Mesh(geometry, material);
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;
    state.glassCupGroup.add(glassMesh);
    
    scene.add(state.glassCupGroup);
}

// Setup Event Listeners
function setupUI() {
    // 1. Sidebar Tab Navigation
    els.tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            els.tabs.forEach(t => t.classList.remove('active'));
            els.sections.forEach(s => s.classList.remove('active'));
            
            tab.classList.add('active');
            const targetId = tab.getAttribute('data-tab');
            document.getElementById(targetId).classList.add('active');
        });
    });
    
    // 2. Input Sliders Value display updater
    const sliders = [
        { el: els.fontSize, display: 'val-font-size', unit: 'mm' },
        { el: els.textDepth, display: 'val-text-depth', unit: 'mm' },
        { el: els.textOffsetX, display: 'val-text-offset-x', unit: 'mm' },
        { el: els.textOffsetY, display: 'val-text-offset-y', unit: 'mm' },
        { el: els.bodyLength, display: 'val-body-length', unit: 'mm' },
        { el: els.bodyHeight, display: 'val-body-height', unit: 'mm' },
        { el: els.bodyThickness, display: 'val-body-thickness', unit: 'mm' },
        { el: els.bodyRadius, display: 'val-body-radius', unit: 'mm' },
        { el: els.bevelSize, display: 'val-bevel-size', unit: 'mm' },
        { el: els.slotGap, display: 'val-slot-gap', unit: 'mm' },
        { el: els.slotDepth, display: 'val-slot-depth', unit: 'mm' },
        { el: els.armThickness, display: 'val-arm-thickness', unit: 'mm' },
        { el: els.clipTension, display: 'val-clip-tension', unit: 'mm' }
    ];
    
    sliders.forEach(slider => {
        const updateDisplay = () => {
            const displayEl = document.getElementById(slider.display);
            if (displayEl) {
                displayEl.textContent = `${slider.el.value}${slider.unit}`;
            }
        };
        
        slider.el.addEventListener('input', () => {
            updateDisplay();
            rebuildMarker();
        });
        updateDisplay(); // init
    });
    
    // 3. Text inputs, Select boxes, and Color Pickers change triggers
    const selectInputs = [els.textFront, els.textBack, els.textType, els.armStyle, els.fontSelect];
    selectInputs.forEach(input => {
        input.addEventListener('input', () => {
            if (input === els.fontSelect) {
                handleFontSelectChange();
            } else {
                rebuildMarker();
            }
        });
    });
    
    const colorPickers = [els.colorBody, els.colorTextA, els.colorTextB];
    colorPickers.forEach(picker => {
        picker.addEventListener('input', () => {
            updateMeshColors();
        });
    });
    
    els.colorBg.addEventListener('input', () => {
        scene.background.set(els.colorBg.value);
    });
    
    // 4. File input for custom font files
    els.fontFileInput.addEventListener('change', handleFontFileUpload);
    
    // 5. Cup toggle
    els.toggleCup.addEventListener('change', () => {
        state.showCup = els.toggleCup.checked;
        state.glassCupGroup.visible = state.showCup;
        rebuildMarker(); // Re-aligns position based on whether the glass is visible
        
        // Reset controls targets for optimal rotation
        if (state.showCup) {
            controls.target.set(0, 60, 0); // focus on top rim
            camera.position.set(0, 110, 110);
        } else {
            controls.target.set(0, 0, 0); // focus on center of clip
            camera.position.set(0, 15, 60);
        }
        controls.update();
    });
    
    // 6. Export Buttons
    els.btnExport3mf.addEventListener('click', trigger3MFExport);
    els.btnExportStl.addEventListener('click', triggerSTLExport);
    
    // Initial camera focus
    controls.target.set(0, 60, 0);
    controls.update();
}

// Loader text update helper
function updateLoadingMessage(msg) {
    els.loadingMessage.textContent = msg;
}

// Handle font selector dropdown change
async function handleFontSelectChange() {
    const selected = els.fontSelect.value;
    
    if (selected === 'custom') {
        els.fontUploadGroup.style.display = 'flex';
        if (state.fontCache.custom) {
            state.currentFontName = 'custom';
            rebuildMarker();
        }
    } else {
        els.fontUploadGroup.style.display = 'none';
        state.currentFontName = selected;
        
        // Load font if not cached
        if (!state.fontCache[selected]) {
            document.body.classList.remove('loaded');
            updateLoadingMessage(`Downloading ${selected.toUpperCase()} font...`);
            try {
                state.fontCache[selected] = await loadFont(FONT_URLS[selected]);
                document.body.classList.add('loaded');
            } catch (err) {
                console.error("Font failed to load:", err);
                alert("Failed to load selected Google Font. Reverting to Roboto.");
                els.fontSelect.value = 'roboto';
                state.currentFontName = 'roboto';
                document.body.classList.add('loaded');
                return;
            }
        }
        rebuildMarker();
    }
}

// Load a font arraybuffer and parse it using opentype.js
async function loadFont(url) {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    return opentype.parse(buffer);
}

// Handle local custom font file upload
function handleFontFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    els.fileUploadLabel.textContent = file.name;
    document.body.classList.remove('loaded');
    updateLoadingMessage("Parsing custom font file...");
    
    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const font = opentype.parse(evt.target.result);
            state.fontCache.custom = font;
            state.currentFontName = 'custom';
            els.fontBadge.style.display = 'flex';
            document.body.classList.add('loaded');
            rebuildMarker();
        } catch (err) {
            console.error("Failed to parse local font file:", err);
            alert("Error parsing font. Please ensure it is a valid TTF, OTF, or WOFF file.");
            els.fileUploadLabel.textContent = "Choose Font File";
            els.fontBadge.style.display = 'none';
            els.fontSelect.value = 'roboto';
            state.currentFontName = 'roboto';
            document.body.classList.add('loaded');
        }
    };
    reader.readAsArrayBuffer(file);
}

// Get the parameters for geometry creation from the input form elements
function getParams() {
    return {
        length: parseFloat(els.bodyLength.value),
        height: parseFloat(els.bodyHeight.value),
        thickness: parseFloat(els.bodyThickness.value),
        radius: parseFloat(els.bodyRadius.value),
        bevelSize: parseFloat(els.bevelSize.value),
        
        slotGap: parseFloat(els.slotGap.value),
        slotDepth: parseFloat(els.slotDepth.value),
        armThickness: parseFloat(els.armThickness.value),
        tension: parseFloat(els.clipTension.value),
        armShape: els.armStyle.value,
        
        fontSize: parseFloat(els.fontSize.value),
        depth: parseFloat(els.textDepth.value),
        type: els.textType.value,
        bodyThickness: parseFloat(els.bodyThickness.value),
        bodyBevelSize: parseFloat(els.bevelSize.value),
        xOffset: parseFloat(els.textOffsetX.value),
        yOffset: parseFloat(els.textOffsetY.value),
        
        bodyColor: els.colorBody.value,
        textColorA: els.colorTextA.value,
        textColorB: els.colorTextB.value
    };
}

// Rebuild the 3D meshes for the body and front/back texts
function rebuildMarker() {
    // Clear old meshes
    if (state.bodyMesh) state.markerGroup.remove(state.bodyMesh);
    if (state.textMeshA) state.markerGroup.remove(state.textMeshA);
    if (state.textMeshB) state.markerGroup.remove(state.textMeshB);
    
    const params = getParams();
    const font = state.fontCache[state.currentFontName] || state.fontCache.roboto;
    
    // 1. Create Marker Body
    state.bodyMesh = createMarkerBodyMesh(params);
    state.markerGroup.add(state.bodyMesh);
    
    // Compute Y-shift to align text with the body's name plate
    state.bodyMesh.geometry.computeBoundingBox();
    const bbox = state.bodyMesh.geometry.boundingBox;
    params.bodyYShift = bbox.max.y - params.height / 2;
    
    // 2. Create Side A (Front) Text
    if (els.textFront.value.trim() !== "") {
        state.textMeshA = create3DText(els.textFront.value, font, params, 'A');
        if (state.textMeshA) state.markerGroup.add(state.textMeshA);
    } else {
        state.textMeshA = null;
    }
    
    // 3. Create Side B (Back) Text
    if (els.textBack.value.trim() !== "") {
        state.textMeshB = create3DText(els.textBack.value, font, params, 'B');
        if (state.textMeshB) state.markerGroup.add(state.textMeshB);
    } else {
        state.textMeshB = null;
    }
    
    // Apply colors immediately
    updateMeshColors();
    
    // Position marker in scene
    alignMarkerPosition(params);
}

// Update mesh colors based on color pickers
function updateMeshColors() {
    if (state.bodyMesh) {
        state.bodyMesh.material.color.set(els.colorBody.value);
    }
    if (state.textMeshA) {
        state.textMeshA.material.color.set(els.colorTextA.value);
    }
    if (state.textMeshB) {
        state.textMeshB.material.color.set(els.colorTextB.value);
    }
}

// Align the position of the clip group.
// If the cup is shown, we clip it onto the top rim of the glass.
// If the cup is hidden, we center it at (0,0,0) for easy inspection.
function alignMarkerPosition(params) {
    if (state.showCup) {
        // The glass rim outer radius is 33mm. The top height of the glass is 90mm.
        // We want the clip to sit on the glass wall.
        // The glass wall thickness is 1.8mm.
        // The clip slot width is params.slotGap.
        
        // Find local dimensions of the centered body geometry
        state.bodyMesh.geometry.computeBoundingBox();
        const bbox = state.bodyMesh.geometry.boundingBox;
        const localCenterY = (bbox.max.y + bbox.min.y) / 2;
        
        // The top of the slot is the bottom edge of the name plate.
        // Locally, before centering, the bottom of the name plate was at y = -height/2.
        // After centering, the local Y coordinate of the bottom of the name plate is:
        const plateBottomLocalY = -params.height / 2 - localCenterY;
        
        // We align the bottom of the name plate (the top of the slot) with the top edge of the glass (Y = 90).
        // Plus we offset slightly for the bevel size.
        const alignmentY = 90 - plateBottomLocalY - params.bevelSize;
        
        // For X alignment, we want the slot center to coincide with the glass rim radius.
        // The glass rim radius is 33mm.
        // The center of the slot in X:
        // Before centering, the slot runs from x_closed = length/2 - slotDepth to the right edge length/2.
        // The midpoint of the slot is at x = length/2 - slotDepth/2.
        // After centering, the local X coordinate of this midpoint is:
        const localCenterX = (bbox.max.x + bbox.min.x) / 2;
        const slotMidpointLocalX = (params.length / 2 - params.slotDepth / 2) - localCenterX;
        
        // Place the slot center on the outer radius of the glass rim (X = 33)
        const alignmentX = 33 - slotMidpointLocalX;
        
        // Position the group
        state.markerGroup.position.set(alignmentX, alignmentY, 0);
        state.markerGroup.rotation.set(0, 0, 0); // Reset rotation to normal vertical orientation
    } else {
        // Center the marker at (0, 0, 0) and rotate slightly towards the camera for beautiful viewing
        state.markerGroup.position.set(0, 0, 0);
        state.markerGroup.rotation.set(0.2, 0.4, 0.0);
    }
}

// Trigger 3MF Project Export
async function trigger3MFExport() {
    const activeMeshes = [state.bodyMesh, state.textMeshA, state.textMeshB].filter(m => m !== null);
    if (activeMeshes.length === 0) {
        alert("Export failed: No 3D meshes generated yet.");
        return;
    }
    
    // Print diagnostic info to the browser console (F12)
    console.log(`=== 3MF Export Diagnostics ===`);
    console.log(`Total active meshes: ${activeMeshes.length}`);
    activeMeshes.forEach(m => {
        console.log(` - Mesh Name: "${m.name}", Vertices: ${m.geometry.attributes.position.count}`);
    });
    
    if (activeMeshes.length < 3) {
        const missing = [];
        if (!state.textMeshA) missing.push("Front Text (Side A)");
        if (!state.textMeshB) missing.push("Back Text (Side B)");
        console.warn(`Exporting with missing parts: ${missing.join(', ')}`);
        alert(`Note: Exporting with missing text parts: ${missing.join(', ')}. Check if the font has loaded correctly.`);
    }
    
    els.btnExport3mf.disabled = true;
    const oldLabel = els.btnExport3mf.innerHTML;
    els.btnExport3mf.innerHTML = "Generating 3MF...";
    
    try {
        const blob = await exportTo3MF(activeMeshes);
        
        // Generate filename from names
        const frontVal = els.textFront.value.trim().replace(/[^a-z0-9]/gi, '_');
        const filename = frontVal ? `cup_marker_${frontVal}.3mf` : 'cup_marker.3mf';
        
        // Download
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
    } catch (err) {
        console.error("Export failed:", err);
        alert("3MF Export failed: " + err.message);
    } finally {
        els.btnExport3mf.disabled = false;
        els.btnExport3mf.innerHTML = oldLabel;
    }
}

// Trigger Binary STL Export
function triggerSTLExport() {
    const activeMeshes = [state.bodyMesh, state.textMeshA, state.textMeshB].filter(m => m !== null);
    if (activeMeshes.length === 0) return;
    
    els.btnExportStl.disabled = true;
    const oldLabel = els.btnExportStl.innerHTML;
    els.btnExportStl.innerHTML = "Generating STL...";
    
    try {
        const blob = exportToSTL(activeMeshes);
        
        const frontVal = els.textFront.value.trim().replace(/[^a-z0-9]/gi, '_');
        const filename = frontVal ? `cup_marker_${frontVal}.stl` : 'cup_marker.stl';
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
    } catch (err) {
        console.error("STL Export failed:", err);
        alert("STL Export failed: " + err.message);
    } finally {
        els.btnExportStl.disabled = false;
        els.btnExportStl.innerHTML = oldLabel;
    }
}
