import * as THREE from 'three';

/**
 * Generates the 2D Shape for the Cup Marker Body.
 * The shape consists of a rounded name plate on top, a horizontal clip slot,
 * a springy inner arm below, and a connector U-bend on the left.
 */
export function createMarkerShape(params) {
    const {
        length = 50,
        height = 16,
        radius = 3,
        slotGap = 2.2,
        slotDepth = 35,
        armThickness = 1.5,
        armShape = 'straight', // 'straight', 'wavy', 'curved'
        tension = 0.4
    } = params;

    const shape = new THREE.Shape();

    // Coordinates layout:
    // Name plate top-right: (length/2, height/2)
    // Name plate top-left: (-length/2, height/2)
    // Name plate bottom-right: (length/2, -height/2)
    // Name plate bottom-left / slot end: (length/2 - slotDepth, -height/2)
    // Slot width = slotGap
    // Arm top: parallel to bottom of plate, slightly angled up if tension > 0
    // Arm thickness = armThickness

    const halfL = length / 2;
    const halfH = height / 2;
    const slotX = halfL - slotDepth; // X position where the slot ends (closed end)
    const armEndX = halfL - 4;       // Arm ends slightly before the plate end

    // 1. Start at the top-right corner, just before the round
    shape.moveTo(halfL - radius, halfH);

    // 2. Top-right corner round
    shape.quadraticCurveTo(halfL, halfH, halfL, halfH - radius);

    // 3. Right edge of the name plate
    shape.lineTo(halfL, -halfH + radius);

    // 4. Bottom-right corner round
    shape.quadraticCurveTo(halfL, -halfH, halfL - radius, -halfH);

    // 5. Bottom edge of the name plate (running left to the closed end of the slot)
    shape.lineTo(slotX, -halfH);

    // 6. Slot Closed End U-turn (inner bend)
    // We make a smooth semi-circular cutout going down to the top of the arm
    const slotRadius = slotGap / 2;
    shape.quadraticCurveTo(
        slotX - slotRadius * 1.5, -halfH - slotRadius, 
        slotX, -halfH - slotGap
    );

    // 7. Top edge of the inner arm (running right to the arm tip)
    // We add a slight tension angle if requested, tilting the arm upward
    const numPoints = 20;
    if (armShape === 'wavy') {
        // Generate a wavy profile for better grip
        for (let i = 1; i <= numPoints; i++) {
            const t = i / numPoints;
            const currX = slotX + t * (armEndX - slotX);
            const tensionOffset = t * tension; // Angling up towards the plate
            const wave = Math.sin(t * Math.PI * 4.5) * 0.5; // 2.25 wave cycles
            shape.lineTo(currX, -halfH - slotGap + tensionOffset + wave);
        }
    } else if (armShape === 'curved') {
        // Curved downwards to accommodate round glasses
        for (let i = 1; i <= numPoints; i++) {
            const t = i / numPoints;
            const currX = slotX + t * (armEndX - slotX);
            const tensionOffset = t * tension;
            const curve = Math.sin(t * Math.PI) * -1.0;
            shape.lineTo(currX, -halfH - slotGap + tensionOffset + curve);
        }
    } else {
        // Straight arm (with optional tension tilt)
        shape.lineTo(armEndX, -halfH - slotGap + tension);
    }

    // 8. Tip of the arm (semi-circle round)
    const armTipRadius = armThickness / 2;
    const finalArmTopY = -halfH - slotGap + (armShape === 'straight' ? tension : 0);
    const finalArmBottomY = finalArmTopY - armThickness;
    shape.quadraticCurveTo(
        armEndX + armTipRadius * 1.5, finalArmTopY - armTipRadius,
        armEndX, finalArmBottomY
    );

    // 9. Bottom edge of the inner arm (running left)
    if (armShape === 'wavy') {
        for (let i = numPoints - 1; i >= 0; i--) {
            const t = i / numPoints;
            const currX = slotX + t * (armEndX - slotX);
            const tensionOffset = t * tension;
            const wave = Math.sin(t * Math.PI * 4.5) * 0.5;
            shape.lineTo(currX, -halfH - slotGap + tensionOffset + wave - armThickness);
        }
    } else if (armShape === 'curved') {
        for (let i = numPoints - 1; i >= 0; i--) {
            const t = i / numPoints;
            const currX = slotX + t * (armEndX - slotX);
            const tensionOffset = t * tension;
            const curve = Math.sin(t * Math.PI) * -1.0;
            shape.lineTo(currX, -halfH - slotGap + tensionOffset + curve - armThickness);
        }
    } else {
        shape.lineTo(slotX, -halfH - slotGap - armThickness);
    }

    // 10. Outer Connector U-bend on the left
    // This connects the bottom-left of the arm to the top-left of the name plate.
    // It loops around the far left of the marker.
    const loopOuterRadius = (halfH - (-halfH - slotGap - armThickness)) / 2;
    const centerY = -halfH - slotGap - armThickness + loopOuterRadius;
    const startX = slotX;
    const outerX = -halfL;

    // Use a bezier curve to form a beautiful, sweeping U-bend on the left side
    shape.bezierCurveTo(
        outerX - 2, centerY - loopOuterRadius / 2,
        outerX - 2, centerY + loopOuterRadius / 2,
        -halfL + radius, halfH
    );

    // Close the shape
    shape.closePath();

    return shape;
}

/**
 * Creates a 3D Mesh of the marker body.
 */
export function createMarkerBodyMesh(params) {
    const shape = createMarkerShape(params);
    
    const extrudeSettings = {
        steps: 1,
        depth: params.thickness || 2.0,
        bevelEnabled: true,
        bevelThickness: params.bevelSize || 0.4,
        bevelSize: params.bevelSize || 0.4,
        bevelOffset: 0,
        bevelSegments: 3
    };

    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    
    // Center geometry so rotation/manipulation is easy
    geometry.center();
    
    const material = new THREE.MeshStandardMaterial({
        color: params.bodyColor || 0xff69b4, // Hot pink default
        roughness: 0.2,
        metalness: 0.1
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = "Body";

    return mesh;
}

/**
 * Flips the winding order of all triangles in a non-indexed BufferGeometry.
 * This corrects inside-out normals (flips them from inward to outward pointing).
 */
function flipGeometryFaces(geometry) {
    const positionAttr = geometry.attributes.position;
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    
    for (let i = 0; i < positionAttr.count; i += 3) {
        // Swap vertex i+1 and i+2 in the triangle triplet
        v1.fromBufferAttribute(positionAttr, i + 1);
        v2.fromBufferAttribute(positionAttr, i + 2);
        
        positionAttr.setXYZ(i + 1, v2.x, v2.y, v2.z);
        positionAttr.setXYZ(i + 2, v1.x, v1.y, v1.z);
    }
    
    positionAttr.needsUpdate = true;
    geometry.computeVertexNormals();
}

/**
 * Generates 3D text geometry using opentype.js loaded font and ExtrudeGeometry.
 */
export function create3DText(text, font, params, side) {
    if (!text || !font) return null;

    const {
        fontSize = 8,
        depth = 1.0,
        type = 'embossed', // 'embossed', 'recessed', 'flush'
        bodyThickness = 2.0,
        length = 52,
        radius = 3.0,
        xOffset = 0,
        yOffset = 0,
        bodyYShift = 0,
        bevelSize = 0.1
    } = params;

    // Auto-scale font size if the text width exceeds the available name plate length.
    // Allow a margin of radius * 2 + 2 for rounded corners and padding.
    const maxWidth = Math.max(10, length - radius * 2 - 2);
    let effectiveFontSize = fontSize;
    const textWidth = font.getAdvanceWidth(text, fontSize);
    if (textWidth > maxWidth) {
        effectiveFontSize = fontSize * (maxWidth / textWidth);
    }
    console.log(`[create3DText] Side ${side} - Text: "${text}", FontSize: ${fontSize}, Width: ${textWidth.toFixed(2)}, MaxWidth: ${maxWidth.toFixed(2)}, Effective: ${effectiveFontSize.toFixed(2)}`);

    // Get the vector path from opentype.js
    // Font coordinates are normalized, we define the font size in mm directly
    // The coordinate system of opentype.js: Y increases upwards, but we must use it correctly.
    // In opentype.js, path is drawn with base line at y = 0.
    const pathData = font.getPath(text, 0, 0, effectiveFontSize);
    
    // Convert to Three.js shapes
    const shapePath = new THREE.ShapePath();
    
    for (const cmd of pathData.commands) {
        switch (cmd.type) {
            case 'M':
                shapePath.moveTo(cmd.x, -cmd.y);
                break;
            case 'L':
                shapePath.lineTo(cmd.x, -cmd.y);
                break;
            case 'Q':
                shapePath.quadraticCurveTo(cmd.x1, -cmd.y1, cmd.x, -cmd.y);
                break;
            case 'C':
                shapePath.bezierCurveTo(cmd.x1, -cmd.y1, cmd.x2, -cmd.y2, cmd.x, -cmd.y);
                break;
            case 'Z':
                // Three.js ShapePath closes subpaths automatically
                break;
        }
    }

    const shapes = shapePath.toShapes(true);
    if (shapes.length === 0) return null;

    // Extrude text (beveling disabled for robust text rendering)
    const extrudeSettings = {
        steps: 1,
        depth: depth,
        bevelEnabled: false
    };

    const geometry = new THREE.ExtrudeGeometry(shapes, extrudeSettings);
    
    // Flip faces to correct inward-pointing normals
    flipGeometryFaces(geometry);
    
    // We want to center the text geometry in X and Y
    geometry.center();

    // Now, we position the text depending on which side it is on:
    // Side A is on the FRONT face of the name plate (Z = bodyThickness/2 + bevel)
    // Side B is on the BACK face of the name plate (Z = -bodyThickness/2 - bevel)
    // Note: The body mesh is centered at Z = 0. Its thickness extends from -T/2 to T/2 (plus bevel).
    // Let's compute actual thickness including bevel
    const totalBodyThick = bodyThickness + (params.bodyBevelSize || 0.4) * 2;
    
    const materialColor = side === 'A' ? params.textColorA : params.textColorB;
    const material = new THREE.MeshStandardMaterial({
        color: materialColor || 0x111111, // Dark charcoal text
        roughness: 0.3,
        metalness: 0.1
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.name = `Text_${side}`;

    const posY = yOffset + bodyYShift;
    let zPos = 0;

    // Apply scaling/mirroring and positioning
    if (side === 'A') {
        // Front text
        if (type === 'embossed') {
            zPos = totalBodyThick / 2 + depth / 2 - 0.3; // Protrude by (depth - 0.3), overlap by 0.3
        } else if (type === 'recessed') {
            zPos = totalBodyThick / 2 - depth / 2 + 0.1; // Recess by (depth - 0.1), protrude by 0.1 for visibility
        } else { // 'flush'
            zPos = totalBodyThick / 2 - depth / 2 + 0.05; // Flush with 0.05 protrusion to prevent Z-fighting
        }
        
        mesh.position.set(xOffset, posY, zPos);
    } else {
        // Back text
        // Must be mirrored horizontally so it reads correctly from behind!
        mesh.rotation.y = Math.PI; // Rotate 180 degrees
        
        if (type === 'embossed') {
            zPos = -totalBodyThick / 2 - depth / 2 + 0.3; // Protrude by (depth - 0.3), overlap by 0.3
        } else if (type === 'recessed') {
            zPos = -totalBodyThick / 2 + depth / 2 - 0.1; // Recess by (depth - 0.1), protrude by 0.1 for visibility
        } else { // 'flush'
            zPos = -totalBodyThick / 2 + depth / 2 - 0.05; // Flush with 0.05 protrusion to prevent Z-fighting
        }
        
        // Offset on X needs to account for rotation (which flips X).
        mesh.position.set(-xOffset, posY, zPos);
    }

    return mesh;
}
