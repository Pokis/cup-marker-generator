import * as THREE from 'three';

/**
 * Serializes a Three.js mesh to a 3MF XML object definition.
 * Maps it to the base materials with a custom pid and pindex.
 */
function serializeMeshTo3MF(mesh, id, pindex) {
    const geometry = mesh.geometry;
    const positionAttr = geometry.attributes.position;
    const indexAttr = geometry.index;
    
    // Force update matrix world and apply it
    mesh.updateMatrixWorld(true);
    const matrix = mesh.matrixWorld;
    
    let xml = `    <object id="${id}" type="model" pid="1" pindex="${pindex}" name="${mesh.name}">\n`;
    xml += `      <mesh>\n`;
    xml += `        <vertices>\n`;
    
    const tempV = new THREE.Vector3();
    for (let i = 0; i < positionAttr.count; i++) {
        tempV.fromBufferAttribute(positionAttr, i);
        tempV.applyMatrix4(matrix); // Translate local vertex to world coordinates
        xml += `          <vertex x="${tempV.x.toFixed(4)}" y="${tempV.y.toFixed(4)}" z="${tempV.z.toFixed(4)}" />\n`;
    }
    xml += `        </vertices>\n`;
    
    xml += `        <triangles>\n`;
    if (indexAttr) {
        for (let i = 0; i < indexAttr.count; i += 3) {
            xml += `          <triangle v1="${indexAttr.getX(i)}" v2="${indexAttr.getX(i+1)}" v3="${indexAttr.getX(i+2)}" pid="1" pindex="${pindex}" />\n`;
        }
    } else {
        for (let i = 0; i < positionAttr.count; i += 3) {
            xml += `          <triangle v1="${i}" v2="${i+1}" v3="${i+2}" pid="1" pindex="${pindex}" />\n`;
        }
    }
    xml += `        </triangles>\n`;
    xml += `      </mesh>\n`;
    xml += `    </object>\n`;
    
    return xml;
}

/**
 * Creates the content of the 3dmodel.model XML file with base materials.
 */
function build3DModelXML(meshes) {
    // 1. Gather unique colors
    const uniqueColors = [];
    const colorToIndex = {};
    
    for (const mesh of meshes) {
        if (!mesh) continue;
        const colorHex = '#' + mesh.material.color.getHexString().toUpperCase() + 'FF'; // #RRGGBBAA
        if (!(colorHex in colorToIndex)) {
            colorToIndex[colorHex] = uniqueColors.length;
            uniqueColors.push(colorHex);
        }
    }
    
    // 2. Build materials XML
    let basematerialsXML = '    <basematerials id="1">\n';
    for (let i = 0; i < uniqueColors.length; i++) {
        basematerialsXML += `      <base name="color_${i}" displaycolor="${uniqueColors[i]}" />\n`;
    }
    basematerialsXML += '    </basematerials>\n';

    // 3. Build XML Header
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n`;
    xml += `  <metadata name="Title">Custom Cup Marker</metadata>\n`;
    xml += `  <metadata name="Designer">Antigravity Cup Marker Generator</metadata>\n`;
    xml += `  <resources>\n`;
    
    xml += basematerialsXML;
    
    // 4. Serialize each mesh as a resource (IDs starting from 2, since BaseMaterials is 1)
    let activeIds = [];
    let currentId = 2;
    
    for (const mesh of meshes) {
        if (!mesh) continue;
        const colorHex = '#' + mesh.material.color.getHexString().toUpperCase() + 'FF';
        const pindex = colorToIndex[colorHex];
        
        xml += serializeMeshTo3MF(mesh, currentId, pindex);
        activeIds.push({ id: currentId, name: mesh.name });
        currentId++;
    }
    
    // Create a single Assembly object containing all parts as components
    const assemblyId = currentId;
    xml += `    <object id="${assemblyId}" type="model" name="cup_marker_assembly">\n`;
    xml += `      <components>\n`;
    for (const item of activeIds) {
        xml += `        <component objectid="${item.id}" />\n`;
    }
    xml += `      </components>\n`;
    xml += `    </object>\n`;
    
    xml += `  </resources>\n`;
    
    // 5. Instantiate ONLY the assembly object in the build list
    xml += `  <build>\n`;
    xml += `    <item objectid="${assemblyId}" />\n`;
    xml += `  </build>\n`;
    xml += `</model>\n`;
    
    return xml;
}

/**
 * Exports the given Three.js meshes as a packaged 3MF ZIP archive.
 */
export async function exportTo3MF(meshes, JSZipLib) {
    const ZipConstructor = JSZipLib || (typeof window !== 'undefined' ? window.JSZip : null);
    if (!ZipConstructor) {
        throw new Error("JSZip library is not loaded.");
    }
    
    const zip = new ZipConstructor();
    
    // 1. Add [Content_Types].xml
    const contentTypesXML = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;
    zip.file("[Content_Types].xml", contentTypesXML);
    
    // 2. Add _rels/.rels
    const relsXML = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;
    zip.folder("_rels").file(".rels", relsXML);
    
    // 3. Add 3D/3dmodel.model containing meshes and base materials
    const modelXML = build3DModelXML(meshes);
    zip.folder("3D").file("3dmodel.model", modelXML);
    
    // 4. Generate the ZIP file as a binary Blob
    return await zip.generateAsync({ type: "blob", mimeType: "application/vnd.ms-package.3dmanufacturing" });
}

/**
 * Exports the meshes as a single merged Binary STL file.
 */
export function exportToSTL(meshes) {
    let totalTriangles = 0;
    
    const activeMeshes = meshes.filter(mesh => mesh !== null);
    
    const geometriesData = activeMeshes.map(mesh => {
        mesh.updateMatrixWorld(true);
        const matrix = mesh.matrixWorld;
        const geom = mesh.geometry;
        const positionAttr = geom.attributes.position;
        const indexAttr = geom.index;
        
        let count = indexAttr ? indexAttr.count : positionAttr.count;
        let triangles = count / 3;
        totalTriangles += triangles;
        
        return {
            positionAttr,
            indexAttr,
            matrix
        };
    });
    
    const bufferSize = 80 + 4 + totalTriangles * 50;
    const buffer = new ArrayBuffer(bufferSize);
    const view = new DataView(buffer);
    
    // Write empty header (80 bytes)
    // Write triangle count (4 bytes, uint32)
    view.setUint32(80, totalTriangles, true);
    
    let offset = 84;
    const tempV = new THREE.Vector3();
    
    for (const data of geometriesData) {
        const { positionAttr, indexAttr, matrix } = data;
        const count = indexAttr ? indexAttr.count : positionAttr.count;
        
        for (let i = 0; i < count; i += 3) {
            // Normals (12 bytes, can be 0, slicer will recompute)
            view.setFloat32(offset, 0, true);
            view.setFloat32(offset + 4, 0, true);
            view.setFloat32(offset + 8, 0, true);
            offset += 12;
            
            // 3 Vertices of the triangle
            for (let j = 0; j < 3; j++) {
                const idx = indexAttr ? indexAttr.getX(i + j) : (i + j);
                tempV.fromBufferAttribute(positionAttr, idx);
                tempV.applyMatrix4(matrix); // Translate to world coords
                
                view.setFloat32(offset, tempV.x, true);
                view.setFloat32(offset + 4, tempV.y, true);
                view.setFloat32(offset + 8, tempV.z, true);
                offset += 12;
            }
            
            // Attribute byte count (2 bytes, 0)
            view.setUint16(offset, 0, true);
            offset += 2;
        }
    }
    
    return new Blob([buffer], { type: 'application/octet-stream' });
}
