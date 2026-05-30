import fs from 'fs';
import * as THREE from 'three';
import JSZip from 'jszip';
import opentype from 'opentype.js';
import { createMarkerBodyMesh, create3DText } from './geometry.js';
import { exportTo3MF } from './exporter.js';

const LOCAL_FONT_PATH = './fonts/Roboto-Regular.ttf';
const OUTPUT_FILE = './cup_marker_sample.3mf';

async function main() {
    console.log("Starting 3MF sample generator test...");
    
    // 1. Read local font file
    console.log(`Reading local font file: ${LOCAL_FONT_PATH}...`);
    if (!fs.existsSync(LOCAL_FONT_PATH)) {
        throw new Error(`Font file not found at ${LOCAL_FONT_PATH}. Please run download_font.js first.`);
    }
    const data = fs.readFileSync(LOCAL_FONT_PATH);
    const arrayBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    
    console.log("Parsing font...");
    const font = opentype.parse(arrayBuffer);
    
    // 2. Set default parameters matching our app defaults
    const params = {
        length: 52,
        height: 16,
        thickness: 2.0,
        radius: 3.0,
        bevelSize: 0.4,
        
        slotGap: 2.2,
        slotDepth: 36,
        armThickness: 1.6,
        tension: 0.4,
        armShape: 'straight',
        
        fontSize: 8.5,
        depth: 1.0,
        type: 'embossed', // Raised text
        bodyThickness: 2.0,
        bodyBevelSize: 0.4,
        xOffset: 0,
        yOffset: 0,
        
        bodyColor: '#ff69b4', // Hot pink body
        textColorA: '#111111', // Charcoal Front
        textColorB: '#111111'  // Charcoal Back
    };
    
    console.log("Generating 3D meshes...");
    
    // Create Body Mesh
    const bodyMesh = createMarkerBodyMesh(params);
    
    // Create Front Text (Side A)
    const textMeshA = create3DText("Domantas", font, params, 'A');
    
    // Create Back Text (Side B)
    const textMeshB = create3DText("DomantasLongName", font, params, 'B');
    
    const activeMeshes = [bodyMesh, textMeshA, textMeshB].filter(m => m !== null);
    console.log(`Successfully generated ${activeMeshes.length} meshes.`);
    
    // 3. Serialize meshes to 3MF ZIP archive
    console.log("Serializing meshes to 3MF...");
    const blob = await exportTo3MF(activeMeshes, JSZip);
    
    // 4. Convert Blob to Node Buffer and write to disk
    console.log("Writing 3MF file to disk...");
    const buffer = Buffer.from(await blob.arrayBuffer());
    fs.writeFileSync(OUTPUT_FILE, buffer);
    
    console.log(`Done! Sample 3MF file generated successfully at: ${OUTPUT_FILE}`);
}

main().catch(err => {
    console.error("Test generation failed:", err);
    process.exit(1);
});
