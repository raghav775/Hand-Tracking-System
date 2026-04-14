import * as THREE from 'three';

export class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.count = 5000;
        this.particles = null;
        this.geometry = new THREE.BufferGeometry();
        this.material = new THREE.PointsMaterial({
            size: 12,
            vertexColors: false,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
            map: this.createCircleTexture()
        });

        this.currentTemplate = 'hearts';
        this.currentColor = 0xff2d55;
        this.init();
    }

    createCircleTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.2, 'rgba(255,255,255,0.8)');
        gradient.addColorStop(0.5, 'rgba(255,255,255,0.2)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);

        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    init() {
        this.updateTemplate(this.currentTemplate);
        this.particles = new THREE.Points(this.geometry, this.material);
        this.scene.add(this.particles);
    }

    updateTemplate(type) {
        this.currentTemplate = type;
        const positions = new Float32Array(this.count * 3);

        for (let i = 0; i < this.count; i++) {
            let x, y, z;

            if (type === 'hearts') {
                const t = (i / this.count) * Math.PI * 2 * 10; 
                x = 16 * Math.pow(Math.sin(t), 3);
                y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
                z = (Math.random() - 0.5) * 5;
                // Add some randomness to fill volume
                const spread = Math.random();
                x *= spread;
                y *= spread;
            } 
            else if (type === 'flowers') {
                const n = i;
                const angle = n * 137.5 * (Math.PI / 180);
                const r = 0.5 * Math.sqrt(n) * 1.5;
                x = r * Math.cos(angle);
                y = r * Math.sin(angle);
                z = Math.sin(r * 0.5) * 5;
            } 
            else if (type === 'fireworks') {
                const r = 20 + Math.random() * 5;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                x = r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
                // Create streaks
                const streak = Math.random();
                x *= streak;
                y *= streak;
                z *= streak;
            }

            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
        }

        this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.geometry.attributes.position.needsUpdate = true;
    }

    setColor(hex) {
        this.currentColor = hex;
        this.material.color.set(hex);
    }

    setSize(targetSize) {
        // Target size based on pinch distance (approx 5 to 50)
        // Lerp for smooth transition
        this.material.size = THREE.MathUtils.lerp(this.material.size, targetSize, 0.1);
    }

    update(time) {
        if (!this.particles) return;
        
        // Slight rotation for life
        this.particles.rotation.y = time * 0.2;
        this.particles.rotation.x = time * 0.1;

        // Subtle wobble
        const positions = this.geometry.attributes.position.array;
        for (let i = 0; i < this.count; i++) {
            const ix = i * 3;
            const iy = i * 3 + 1;
            const iz = i * 3 + 2;

            positions[ix] += Math.sin(time + i) * 0.01;
            positions[iy] += Math.cos(time + i) * 0.01;
        }
        this.geometry.attributes.position.needsUpdate = true;
    }
}
