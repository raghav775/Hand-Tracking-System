import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

export class GestureManager {
    constructor(videoElement, canvasElement, onGestureUpdate) {
        this.video = videoElement;
        this.canvas = canvasElement;
        this.ctx = this.canvas.getContext('2d');
        this.onGestureUpdate = onGestureUpdate;
        
        this.hands = new Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });

        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.hands.onResults((results) => this.processResults(results));

        this.camera = new Camera(this.video, {
            onFrame: async () => {
                await this.hands.send({ image: this.video });
            },
            width: 640,
            height: 480
        });
    }

    start() {
        this.camera.start();
    }

    processResults(results) {
        this.ctx.save();
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.drawImage(results.image, 0, 0, this.canvas.width, this.canvas.height);

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            
            // Draw visual indicators for user feedback
            this.drawPoint(landmarks[4], '#ff2d55'); // Thumb
            this.drawPoint(landmarks[8], '#00ff88'); // Index

            // Calculate distance for pinch
            const thumb = landmarks[4];
            const index = landmarks[8];
            
            const distance = Math.hypot(
                thumb.x - index.x,
                thumb.y - index.y,
                thumb.z - index.z
            );

            // Normalized distance (approx 0.02 to 0.25) map to (5 to 40 size)
            const mappedSize = this.mapRange(distance, 0.03, 0.2, 5, 50);
            this.onGestureUpdate({
                distance: distance,
                size: mappedSize,
                detected: true
            });
        } else {
            this.onGestureUpdate({ detected: false });
        }
        this.ctx.restore();
    }

    drawPoint(landmark, color) {
        const x = landmark.x * this.canvas.width;
        const y = landmark.y * this.canvas.height;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 8, 0, 2 * Math.PI);
        this.ctx.fillStyle = color;
        this.ctx.fill();
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
    }

    mapRange(value, inMin, inMax, outMin, outMax) {
        const val = (value - inMin) * (outMax - outMin) / (inMax - inMin) + outMin;
        return Math.min(Math.max(val, outMin), outMax);
    }
}
