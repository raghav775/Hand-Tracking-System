import * as THREE from 'three';

// --- Hand Tracking Canvas Setup ---
const outputCanvas = document.getElementById('output_canvas');
const ctx = outputCanvas.getContext('2d');
outputCanvas.width = 320;
outputCanvas.height = 240;

// Full hand skeleton connections (MediaPipe landmark indices)
const HAND_CONNECTIONS = [
    [0,1],[1,2],[2,3],[3,4],        // Thumb
    [0,5],[5,6],[6,7],[7,8],        // Index finger
    [5,9],[9,10],[10,11],[11,12],   // Middle finger
    [9,13],[13,14],[14,15],[15,16], // Ring finger
    [13,17],[17,18],[18,19],[19,20],// Pinky
    [0,17]                          // Palm base
];

const FINGERTIPS = [4, 8, 12, 16, 20];
const KNUCKLES  = [2, 5, 9, 13, 17];

function drawHandSkeleton(landmarks) {
    const w = outputCanvas.width;
    const h = outputCanvas.height;

    // Draw connecting lines (skeleton)
    ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
        const ax = landmarks[a].x * w;
        const ay = landmarks[a].y * h;
        const bx = landmarks[b].x * w;
        const by = landmarks[b].y * h;

        // Gradient-style coloring per finger group
        const isThumb = a < 5 && b < 5;
        ctx.strokeStyle = isThumb ? 'rgba(255, 200, 0, 0.85)' : 'rgba(0, 255, 136, 0.75)';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
    }

    // Draw landmark dots
    for (let i = 0; i < landmarks.length; i++) {
        const x = landmarks[i].x * w;
        const y = landmarks[i].y * h;
        const isTip  = FINGERTIPS.includes(i);
        const isKnuc = KNUCKLES.includes(i);
        const isWrist = i === 0;

        const radius = isTip ? 7 : isWrist ? 6 : isKnuc ? 4 : 3;
        let fillColor;
        if (isTip)       fillColor = '#ff2d55';
        else if (isWrist) fillColor = '#ffffff';
        else              fillColor = '#00ff88';

        // Glow
        ctx.shadowColor = fillColor;
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
}

function drawGestureLabel(text, color) {
    const w = outputCanvas.width;
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.fillText(text, 8, 20);
    ctx.shadowBlur = 0;
}

// --- Three.js Setup ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('canvas-container').appendChild(renderer.domElement);
camera.position.z = 15;

// --- Particle System ---
class ParticleSystem {
    constructor(scene) {
        this.count = 15000;
        this.geometry = new THREE.BufferGeometry();
        this.positions = new Float32Array(this.count * 3);
        this.targetPositions = new Float32Array(this.count * 3);

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.material = new THREE.PointsMaterial({
            size: 0.015,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            color: 0xff2d55
        });

        this.points = new THREE.Points(this.geometry, this.material);
        scene.add(this.points);
        this.setTemplate('hearts');
    }

    setTemplate(type) {
        const pos = this.targetPositions;
        for (let i = 0; i < this.count; i++) {
            let x, y, z;
            if (type === 'hearts') {
                const a = Math.random() * Math.PI * 2;
                x = 16 * Math.pow(Math.sin(a), 3) * 0.35;
                y = (13 * Math.cos(a) - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a)) * 0.35;
                z = (Math.random() - 0.5) * 1.5;
            } else if (type === 'flowers') {
                const r = 5 * Math.sqrt(i / this.count);
                const theta = i * 2.39996;
                x = r * Math.cos(theta);
                y = r * Math.sin(theta);
                z = Math.sin(r * 2) * 0.8;
            } else {
                const r = Math.pow(Math.random(), 0.5) * 10;
                const phi = Math.acos(Math.random() * 2 - 1);
                const theta = Math.random() * Math.PI * 2;
                x = r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
            }
            pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        }
    }

    update(zoomVal, rotPos, cam, isLocked) {
        const pAttr = this.geometry.attributes.position;
        for (let i = 0; i < this.count * 3; i++) {
            this.positions[i] += (this.targetPositions[i] - this.positions[i]) * 0.1;
        }
        pAttr.needsUpdate = true;

        if (!isLocked && zoomVal > 0) {
            const normalized = Math.min(Math.max((zoomVal - 0.05) / 0.2, 0), 1);
            const targetZ = 20 - (normalized * 18);
            cam.position.z += (targetZ - cam.position.z) * 0.1;
        }

        if (rotPos) {
            this.points.rotation.x += ((rotPos.y - 0.5) * 4 - this.points.rotation.x) * 0.1;
            this.points.rotation.y += ((rotPos.x - 0.5) * 4 - this.points.rotation.y) * 0.1;
        }
    }
}

const particles = new ParticleSystem(scene);

// --- Gesture State ---
let palmSize = 0;
let indexPos = null;
let isLocked = false;
let lockDebounce = false;

function detectGesture(hand) {
    const tips = [hand[8], hand[12], hand[16], hand[20]];
    const isFist = tips.every(t =>
        Math.sqrt(Math.pow(t.x - hand[9].x, 2) + Math.pow(t.y - hand[9].y, 2)) < 0.1
    );

    // Open palm: all tips far from palm center
    const isOpenPalm = tips.every(t =>
        Math.sqrt(Math.pow(t.x - hand[9].x, 2) + Math.pow(t.y - hand[9].y, 2)) > 0.15
    );

    // Only index finger raised
    const indexUp = Math.sqrt(Math.pow(hand[8].x - hand[9].x, 2) + Math.pow(hand[8].y - hand[9].y, 2)) > 0.15;
    const othersDown = [hand[12], hand[16], hand[20]].every(t =>
        Math.sqrt(Math.pow(t.x - hand[9].x, 2) + Math.pow(t.y - hand[9].y, 2)) < 0.12
    );

    if (isFist) return 'FIST';
    if (isOpenPalm) return 'OPEN_PALM';
    if (indexUp && othersDown) return 'INDEX';
    return 'OTHER';
}

function onResults(results) {
    // Always draw the camera feed on the canvas
    ctx.clearRect(0, 0, outputCanvas.width, outputCanvas.height);
    ctx.drawImage(results.image, 0, 0, outputCanvas.width, outputCanvas.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];

        // Draw full hand skeleton
        drawHandSkeleton(hand);

        // Gesture detection
        const gesture = detectGesture(hand);

        // Zoom: wrist to middle knuckle distance
        const dx = hand[0].x - hand[9].x;
        const dy = hand[0].y - hand[9].y;
        palmSize = Math.sqrt(dx * dx + dy * dy);

        // Rotate: index finger tip position
        indexPos = { x: hand[8].x, y: hand[8].y };

        // Lock/unlock on fist
        if (gesture === 'FIST' && !lockDebounce) {
            isLocked = !isLocked;
            lockDebounce = true;
            document.getElementById('zoom-lock-indicator').style.display = isLocked ? 'block' : 'none';
            setTimeout(() => lockDebounce = false, 1000);
        }

        // Gesture label on preview
        const gestureLabels = {
            FIST:      { text: isLocked ? '✊ LOCKED' : '✊ FIST',     color: '#ff2d55' },
            OPEN_PALM: { text: '✋ ZOOM',    color: '#00ff88' },
            INDEX:     { text: '☝ ROTATE',  color: '#00aaff' },
            OTHER:     { text: '●  TRACKING', color: '#ffffff' }
        };
        const label = gestureLabels[gesture] || gestureLabels.OTHER;
        drawGestureLabel(label.text, label.color);

        document.getElementById('camera-status').innerText = 'Hand Detected';
        document.getElementById('camera-status').className = 'status-ready';
    } else {
        palmSize = 0;
        indexPos = null;
        drawGestureLabel('No Hand', 'rgba(255,255,255,0.4)');
        document.getElementById('camera-status').innerText = 'Show Your Hand';
        document.getElementById('camera-status').className = 'status-loading';
    }
}

// --- MediaPipe Setup ---
const hands = new Hands({
    locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
});
hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5
});
hands.onResults(onResults);

const webcamEl = document.getElementById('webcam');
const cam = new Camera(webcamEl, {
    onFrame: async () => { await hands.send({ image: webcamEl }); },
    width: 640,
    height: 480
});
cam.start();

// --- UI Controls ---
document.querySelectorAll('.template-btn').forEach(btn => {
    btn.onclick = (e) => {
        document.querySelectorAll('.template-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        particles.setTemplate(e.target.id.replace('btn-', ''));
    };
});

document.getElementById('color-picker').oninput = (e) => {
    particles.material.color.set(e.target.value);
    document.getElementById('color-display').style.background = e.target.value;
};

// Camera preview toggle
const toggleBtn = document.getElementById('toggle-camera');
const webcamContainer = document.getElementById('webcam-container');
let previewVisible = true;
toggleBtn.onclick = () => {
    previewVisible = !previewVisible;
    outputCanvas.style.display = previewVisible ? 'block' : 'none';
    toggleBtn.textContent = previewVisible ? '⊠' : '⊞';
};

// --- Animation Loop ---
function animate() {
    requestAnimationFrame(animate);
    particles.update(palmSize, indexPos, camera, isLocked);
    renderer.render(scene, camera);
}
animate();

window.onresize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
};
