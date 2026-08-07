import * as THREE from 'three';

let scene, camera, renderer;
let nodes = [], edges = [];
let nodeMeshes, edgeLines;
let clock = new THREE.Clock();
let mouseX = 0, mouseY = 0;
// Mood palette — mirrors frontend/css/tokens.css --mood-* (kept in sync manually,
// since this runs before any CSS var can be read reliably across browsers/timing).
const MOOD = {
    calm: 0x7bf1c4,
    neutral: 0x5fa8ff,
    high: 0xff6b85,
};
let targetColor = new THREE.Color(MOOD.calm);
let currentColor = new THREE.Color(MOOD.calm);
let pulseIntensity = 0;
let animationPaused = false;

// Kept deliberately restrained — this is ambient texture behind the hero,
// not the loudest thing on the page. (Full perf pass is Phase 10.)
const NODE_COUNT = 180;
const EDGE_COUNT = 260;

// Brain shape parameters
const BRAIN_SCALE_X = 6;
const BRAIN_SCALE_Y = 4.5;
const BRAIN_SCALE_Z = 5;

export function initThreeScene() {
    const container = document.getElementById('three-container');
    if (!container) return;

    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0f0f1a, 0.04);

    // Camera
    const aspect = container.clientWidth / container.clientHeight;
    camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 100);
    camera.position.z = 12; // Pull back slightly for the larger brain

    // Renderer
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Create neural network
    createNeuralNetwork();

    // Mouse tracking
    document.addEventListener('mousemove', onMouseMove);

    // Resize
    window.addEventListener('resize', () => {
        if (!container) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });

    // Don't burn CPU/GPU animating a canvas nobody can see. This is pure
    // ambient texture — there's no cost to freezing it on a backgrounded tab.
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            animationPaused = true;
        } else if (animationPaused) {
            animationPaused = false;
            clock.getDelta(); // drop the elapsed-while-hidden gap so motion doesn't jump
            animate();
        }
    });

    animate();
}

// Generate points inside a brain-like volume
function getBrainPoint() {
    while (true) {
        // Random point in a bounding box
        const x = (Math.random() - 0.5) * 2.0;
        const y = (Math.random() - 0.5) * 2.0;
        const z = (Math.random() - 0.5) * 2.0;
        
        // Hemisphere separation (gap in the middle X-axis)
        if (Math.abs(x) < 0.05) continue;
        
        // Approximate brain volume equation (ellipsoid with flattened bottom)
        const d = (x*x) + (y*y*1.2) + (z*z);
        if (d < 1.0) {
            // Flatten the bottom slightly
            if (y < -0.6 && Math.random() > 0.2) continue;
            
            return {
                x: x * BRAIN_SCALE_X,
                y: y * BRAIN_SCALE_Y,
                z: z * BRAIN_SCALE_Z
            };
        }
    }
}

function createNeuralNetwork() {
    // --- NODES (neurons) ---
    nodes = [];
    const nodePositions = new Float32Array(NODE_COUNT * 3);
    const nodeSizes = new Float32Array(NODE_COUNT);
    const nodeAlphas = new Float32Array(NODE_COUNT);

    for (let i = 0; i < NODE_COUNT; i++) {
        const pt = getBrainPoint();
        nodes.push({ x: pt.x, y: pt.y, z: pt.z, vx: 0, vy: 0, vz: 0, baseX: pt.x, baseY: pt.y, baseZ: pt.z });
        nodePositions[i * 3] = pt.x;
        nodePositions[i * 3 + 1] = pt.y;
        nodePositions[i * 3 + 2] = pt.z;
        nodeSizes[i] = Math.random() * 2 + 1.0; // Slightly smaller nodes for higher density
        nodeAlphas[i] = Math.random() * 0.5 + 0.3;
    }

    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    nodeGeo.setAttribute('size', new THREE.BufferAttribute(nodeSizes, 1));

    // Custom shader for glowing neurons
    const nodeMat = new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(MOOD.calm) },
            uGlowColor: { value: new THREE.Color(MOOD.calm).multiplyScalar(1.3) },
            uTime: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: `
            attribute float size;
            uniform float uTime;
            uniform float uPulse;
            varying float vAlpha;
            void main() {
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                float pulse = sin(uTime * 2.0 + position.x * 0.5 + position.y * 0.3) * 0.5 + 0.5;
                float dynamicSize = size * (1.0 + pulse * 0.4 + uPulse * 0.6);
                gl_PointSize = dynamicSize * (200.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
                vAlpha = 0.4 + pulse * 0.4 + uPulse * 0.3;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uGlowColor;
            uniform float uPulse;
            varying float vAlpha;
            void main() {
                float dist = length(gl_PointCoord - vec2(0.5));
                if (dist > 0.5) discard;
                float glow = smoothstep(0.5, 0.0, dist);
                float core = smoothstep(0.2, 0.0, dist);
                vec3 color = mix(uColor, uGlowColor, core + uPulse * 0.3);
                float alpha = glow * vAlpha;
                gl_FragColor = vec4(color, alpha);
            }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    nodeMeshes = new THREE.Points(nodeGeo, nodeMat);
    scene.add(nodeMeshes);

    // --- EDGES (synapses) ---
    edges = [];
    const edgePositions = new Float32Array(EDGE_COUNT * 6); // 2 points per line

    // Connect nodes based on distance to form localized clusters
    for (let i = 0; i < EDGE_COUNT; i++) {
        const a = Math.floor(Math.random() * NODE_COUNT);
        let b = Math.floor(Math.random() * NODE_COUNT);
        while (b === a) b = Math.floor(Math.random() * NODE_COUNT);

        const dx = nodes[a].x - nodes[b].x;
        const dy = nodes[a].y - nodes[b].y;
        const dz = nodes[a].z - nodes[b].z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        // Allow slightly longer connections for inter-hemisphere bridging, but mostly local
        const maxDist = (nodes[a].x * nodes[b].x < 0) ? 5.0 : 2.5; 

        if (dist > maxDist) { i--; continue; } // Retry if too far

        edges.push({ a, b, dist });
        edgePositions[i * 6] = nodes[a].x;
        edgePositions[i * 6 + 1] = nodes[a].y;
        edgePositions[i * 6 + 2] = nodes[a].z;
        edgePositions[i * 6 + 3] = nodes[b].x;
        edgePositions[i * 6 + 4] = nodes[b].y;
        edgePositions[i * 6 + 5] = nodes[b].z;
    }

    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));

    const edgeMat = new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(MOOD.calm) },
            uTime: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: `
            uniform float uTime;
            varying float vAlpha;
            void main() {
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                float wave = sin(uTime * 1.5 + position.x * 0.8 + position.y * 0.5) * 0.5 + 0.5;
                vAlpha = 0.08 + wave * 0.15; // Slightly lower opacity for more edges
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uPulse;
            varying float vAlpha;
            void main() {
                vec3 col = uColor * (1.0 + uPulse * 0.5);
                gl_FragColor = vec4(col, vAlpha + uPulse * 0.1);
            }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    scene.add(edgeLines);
    
    // Rotate the brain slightly for a better angle
    nodeMeshes.rotation.y = Math.PI / 6;
    edgeLines.rotation.y = Math.PI / 6;
}

function onMouseMove(e) {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
}

// CSS media queries can't stop a requestAnimationFrame loop — this needs
// its own check. Covers both the OS-level setting and the header's
// manual "reduce motion" toggle (html.reduced-motion, see app.js).
function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduced-motion');
}

function animate() {
    if (animationPaused) return; // resumed by the visibilitychange listener above
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const reduceMotion = prefersReducedMotion();

    // Smooth color transition — kept even under reduced motion, since it
    // conveys live mood state rather than decorative movement.
    currentColor.lerp(targetColor, 0.03);
    pulseIntensity *= 0.97; // decay

    // Gentle global rotation of the brain — idle decoration, skip it
    if (nodeMeshes && edgeLines && !reduceMotion) {
        nodeMeshes.rotation.y = (Math.PI / 6) + Math.sin(t * 0.1) * 0.1;
        edgeLines.rotation.y = (Math.PI / 6) + Math.sin(t * 0.1) * 0.1;

        nodeMeshes.rotation.x = Math.sin(t * 0.05) * 0.05;
        edgeLines.rotation.x = Math.sin(t * 0.05) * 0.05;
    }

    // Update node positions (react to mouse + idle drift)
    if (nodeMeshes) {
        const positions = nodeMeshes.geometry.attributes.position.array;

        for (let i = 0; i < NODE_COUNT; i++) {
            const node = nodes[i];

            if (!reduceMotion) {
                // Mouse repulsion
                const screenX = node.x / BRAIN_SCALE_X;
                const screenY = node.y / BRAIN_SCALE_Y;
                const dxm = mouseX - screenX;
                const dym = mouseY - screenY;
                const distMouse = Math.sqrt(dxm * dxm + dym * dym);
                const mouseForce = Math.max(0, 1 - distMouse) * 0.015;

                // Push away from mouse
                node.vx -= dxm * mouseForce;
                node.vy -= dym * mouseForce;

                // Idle drift (makes it feel alive) — the part reduced
                // motion is specifically for
                node.vx += Math.sin(t * 0.5 + i * 0.1) * 0.0003;
                node.vy += Math.cos(t * 0.3 + i * 0.15) * 0.0003;
            }

            // Spring back to base position — always runs, so reduced
            // motion still settles to a static arrangement rather than
            // freezing mid-drift.
            node.vx += (node.baseX - node.x) * 0.01;
            node.vy += (node.baseY - node.y) * 0.01;
            node.vz += (node.baseZ - node.z) * 0.01;

            // Damping
            node.vx *= 0.95;
            node.vy *= 0.95;
            node.vz *= 0.95;

            // Apply
            node.x += node.vx;
            node.y += node.vy;
            node.z += node.vz;

            positions[i * 3] = node.x;
            positions[i * 3 + 1] = node.y;
            positions[i * 3 + 2] = node.z;
        }

        nodeMeshes.geometry.attributes.position.needsUpdate = true;

        // Update uniforms
        nodeMeshes.material.uniforms.uTime.value = t;
        nodeMeshes.material.uniforms.uColor.value.copy(currentColor);
        nodeMeshes.material.uniforms.uGlowColor.value.copy(currentColor).multiplyScalar(1.5);
        nodeMeshes.material.uniforms.uPulse.value = pulseIntensity;
    }

    // Update edge positions to follow nodes
    if (edgeLines && edges.length > 0) {
        const edgePos = edgeLines.geometry.attributes.position.array;

        for (let i = 0; i < edges.length; i++) {
            const e = edges[i];
            const a = nodes[e.a];
            const b = nodes[e.b];

            edgePos[i * 6] = a.x;
            edgePos[i * 6 + 1] = a.y;
            edgePos[i * 6 + 2] = a.z;
            edgePos[i * 6 + 3] = b.x;
            edgePos[i * 6 + 4] = b.y;
            edgePos[i * 6 + 5] = b.z;
        }

        edgeLines.geometry.attributes.position.needsUpdate = true;
        edgeLines.material.uniforms.uTime.value = t;
        edgeLines.material.uniforms.uColor.value.copy(currentColor);
        edgeLines.material.uniforms.uPulse.value = pulseIntensity;
    }

    // Camera subtle parallax from mouse — skip under reduced motion
    if (!reduceMotion) {
        camera.position.x += (mouseX * 1.5 - camera.position.x) * 0.02;
        camera.position.y += (mouseY * 1.0 - camera.position.y) * 0.02;
    }
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
}

// Function to trigger a color pulse wave (used by dashboard)
export function updateParticleColor(stressValue) {
    if (stressValue < 0.5) {
        targetColor.set(MOOD.calm);
    } else if (stressValue < 1.2) {
        targetColor.set(MOOD.neutral);
    } else {
        targetColor.set(MOOD.high);
    }
    pulseIntensity = 1.0;
}
