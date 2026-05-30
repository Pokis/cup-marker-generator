import * as THREE from 'three';
import opentype from 'opentype.js';
import fs from 'fs';
import { createMarkerBodyMesh, create3DText } from './geometry.js';

const FONT_PATH = './fonts/Roboto-Regular.ttf';

function calculateSignedVolume(geometry) {
    let volume = 0;
    const positionAttr = geometry.attributes.position;
    const indexAttr = geometry.index;
    
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    const p3 = new THREE.Vector3();
    
    if (indexAttr) {
        for (let i = 0; i < indexAttr.count; i += 3) {
            p1.fromBufferAttribute(positionAttr, indexAttr.getX(i));
            p2.fromBufferAttribute(positionAttr, indexAttr.getX(i + 1));
            p3.fromBufferAttribute(positionAttr, indexAttr.getX(i + 2));
            
            // Signed volume of tetrahedron from origin
            const v321 = p3.x * p2.y * p1.z;
            const v231 = p2.x * p3.y * p1.z;
            const v312 = p3.x * p1.y * p2.z;
            const v132 = p1.x * p3.y * p2.z;
            const v213 = p2.x * p1.y * p3.z;
            const v123 = p1.x * p2.y * p3.z;
            
            volume += (1.0 / 6.0) * (-v321 + v231 + v312 - v132 - v231 + v123); // Standard formula
        }
    } else {
        // Non-indexed
        for (let i = 0; i < positionAttr.count; i += 3) {
            p1.fromBufferAttribute(positionAttr, i);
            p2.fromBufferAttribute(positionAttr, i + 1);
            p3.fromBufferAttribute(positionAttr, i + 2);
            
            // Volume of tetrahedron from origin
            const v = (p1.x * p2.y * p3.z - p1.x * p3.y * p2.z - p2.x * p1.y * p3.z + p2.x * p3.y * p1.z + p3.x * p1.y * p2.z - p3.x * p2.y * p1.z);
            volume += v / 6.0;
        }
    }
    return volume;
}

async function main() {
    const data = fs.readFileSync(FONT_PATH);
    const font = opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    
    const params = {
        length: 52, height: 16, thickness: 2.0, radius: 3.0, bevelSize: 0.4,
        slotGap: 2.2, slotDepth: 36, armThickness: 1.6, tension: 0.4, armShape: 'straight',
        fontSize: 8.5, depth: 1.0, type: 'embossed', bodyThickness: 2.0, bodyBevelSize: 0.4,
        xOffset: 0, yOffset: 0
    };
    
    const bodyMesh = createMarkerBodyMesh(params);
    const textMeshA = create3DText("AMS Test", font, params, 'A');
    
    const bodyVol = calculateSignedVolume(bodyMesh.geometry);
    const textVol = calculateSignedVolume(textMeshA.geometry);
    
    console.log("=== Mesh Volume Analysis ===");
    console.log(`Body Mesh Volume: ${bodyVol.toFixed(4)} mm³ (${bodyVol > 0 ? 'Correct / Outward Normals' : 'Inverted / Inside-Out Normals'})`);
    console.log(`Text Mesh Volume: ${textVol.toFixed(4)} mm³ (${textVol > 0 ? 'Correct / Outward Normals' : 'Inverted / Inside-Out Normals'})`);
}

main().catch(console.error);
