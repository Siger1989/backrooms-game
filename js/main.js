import * as THREE from 'three';
import { LevelGenerator } from './level-generator.js?v=20260423l';
import { PlayerController } from './player-controller.js?v=20260423l';
import { SanitySystem } from './sanity-system.js?v=20260423l';
import { EntitySystem } from './entity-system.js?v=20260423l';
import { AtmosphereSystem } from './atmosphere-system.js?v=20260423l';
import { InteractionSystem } from './interaction-system.js?v=20260423l';
import { NarrativeSystem } from './narrative-system.js?v=20260423l';
import { VisibilitySystem } from './visibility-system.js?v=20260423l';
import { HUD } from './hud.js?v=20260423l';
import { MobileControls } from './mobile-controls.js?v=20260423l';

class Game {
    constructor() {
        this.clock = new THREE.Clock();
        this.isRunning = false;
        this.hasStarted = false;
        this.isMobile = 'ontouchstart' in window;
        this.audioContext = null;

        this.initRenderer();
        this.initScene();
        this.initCamera();

        this.levelGenerator = new LevelGenerator(this);
        this.sanitySystem = new SanitySystem(this);
        this.playerController = new PlayerController(this);
        this.atmosphereSystem = new AtmosphereSystem(this);
        this.entitySystem = new EntitySystem(this);
        this.interactionSystem = new InteractionSystem(this);
        this.narrativeSystem = new NarrativeSystem(this);
        this.visibilitySystem = new VisibilitySystem(this);
        this.hud = new HUD(this);
        this.mobileControls = new MobileControls(this);

        this.setupStartScreen();
        this.checkAutoStart();
        this.animate();
    }

    initRenderer() {
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'game-canvas';
            document.body.appendChild(this.canvas);
        }

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x1b1d21, 1);
        this.renderer.shadowMap.enabled = false;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        window.addEventListener('resize', () => {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            if (!this.camera) return;

            const aspect = window.innerWidth / window.innerHeight;
            this.camera.left = -this.cameraSize * aspect;
            this.camera.right = this.cameraSize * aspect;
            this.camera.top = this.cameraSize;
            this.camera.bottom = -this.cameraSize;
            this.camera.updateProjectionMatrix();
        });
    }

    initScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1b1d21);
        this.scene.fog = new THREE.FogExp2(0x50545b, 0.0048);
    }

    initCamera() {
        this.cameraSize = 10;
        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.OrthographicCamera(
            -this.cameraSize * aspect,
            this.cameraSize * aspect,
            this.cameraSize,
            -this.cameraSize,
            0.1,
            100
        );

        this.cameraOffset = new THREE.Vector3(16, 16, 16);
        this.camera.position.copy(this.cameraOffset);
        this.camera.lookAt(0, 0, 0);
    }

    setupStartScreen() {
        const startScreen = document.getElementById('start-screen');
        if (!startScreen) return;

        const begin = (event) => {
            if (event?.type === 'touchend') {
                event.preventDefault();
            }

            startScreen.style.display = 'none';

            try {
                this.startGame();
            } catch (error) {
                console.error('Failed to start game:', error);
                this.hasStarted = false;
                startScreen.style.display = 'flex';
            }
        };

        startScreen.addEventListener('click', begin);
        startScreen.addEventListener('touchend', begin, { passive: false });
    }

    checkAutoStart() {
        const params = new URLSearchParams(window.location.search);
        if (!params.has('autostart')) return;

        const startScreen = document.getElementById('start-screen');
        if (startScreen) {
            startScreen.style.display = 'none';
        }

        this.startGame();
    }

    startGame() {
        if (this.hasStarted) return;
        this.hasStarted = true;
        this.resumeAudio();

        this.levelData = this.levelGenerator.generate(42);
        this.playerController.spawn(this.levelData.spawnPoint);

        this.sanitySystem.init();
        this.visibilitySystem.init();
        this.entitySystem.init();
        this.atmosphereSystem.init();
        this.interactionSystem.init();
        this.narrativeSystem.init();
        this.hud.init();
        this.mobileControls.init();

        this.isRunning = true;
    }

    getAudioContext() {
        if (!this.audioContext) {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtor) return null;
            this.audioContext = new AudioCtor();
        }
        return this.audioContext;
    }

    resumeAudio() {
        const ctx = this.getAudioContext();
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (this.isRunning) {
            const delta = Math.min(this.clock.getDelta(), 0.05);

            this.playerController?.update(delta);
            this.visibilitySystem?.update();
            this.sanitySystem?.update(delta);
            this.entitySystem?.update(delta);
            this.visibilitySystem?.syncDynamicVisibility();
            this.atmosphereSystem?.update(delta);
            this.interactionSystem?.update(delta);
            this.narrativeSystem?.update(delta);
            this.hud?.update(delta);

            this.updateCamera();
        }

        this.renderer.render(this.scene, this.camera);
    }

    updateCamera() {
        if (!this.playerController.playerMesh) return;
        const target = this.playerController.playerMesh.position.clone();
        this.camera.position.copy(target).add(this.cameraOffset);
        this.camera.lookAt(target);
    }

    worldToGrid(x, z) {
        return {
            gx: Math.floor(x / this.levelGenerator.tileSize),
            gz: Math.floor(z / this.levelGenerator.tileSize)
        };
    }

    gridToWorld(gx, gz) {
        const ts = this.levelGenerator.tileSize;
        return new THREE.Vector3(gx * ts + ts / 2, 0, gz * ts + ts / 2);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    try {
        window.game = new Game();
    } catch (error) {
        console.error('Game failed to start:', error);
    }
});
