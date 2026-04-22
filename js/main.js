// ============================================================
// 后室 Level 0 — 主入口
// ============================================================
import * as THREE from 'three';
import { LevelGenerator } from './level-generator.js';
import { PlayerController } from './player-controller.js';
import { SanitySystem } from './sanity-system.js';
import { EntitySystem } from './entity-system.js';
import { AtmosphereSystem } from './atmosphere-system.js';
import { InteractionSystem } from './interaction-system.js';
import { NarrativeSystem } from './narrative-system.js';
import { HUD } from './hud.js';
import { MobileControls } from './mobile-controls.js';

class Game {
    constructor() {
        this.clock = new THREE.Clock();
        this.isRunning = false;
        this.isMobile = 'ontouchstart' in window;
        
        this.initRenderer();
        this.initScene();
        this.initCamera();
        
        // 系统初始化
        this.levelGenerator = new LevelGenerator(this);
        this.sanitySystem = new SanitySystem(this);
        this.playerController = new PlayerController(this);
        this.atmosphereSystem = new AtmosphereSystem(this);
        this.entitySystem = new EntitySystem(this);
        this.interactionSystem = new InteractionSystem(this);
        this.narrativeSystem = new NarrativeSystem(this);
        this.hud = new HUD(this);
        this.mobileControls = new MobileControls(this);
        
        this.setupStartScreen();
        this.animate();
    }
    
    initRenderer() {
        this.canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        
        window.addEventListener('resize', () => {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            if (this.camera) {
                this.camera.left = -this.cameraSize;
                this.camera.right = this.cameraSize;
                this.camera.top = this.cameraSize;
                this.camera.bottom = -this.cameraSize;
                this.camera.updateProjectionMatrix();
            }
        });
    }
    
    initScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1810);
        this.scene.fog = new THREE.FogExp2(0x1a1810, 0.015);
    }
    
    initCamera() {
        // 等距视角：正交投影，-35.264°/45° 旋转
        this.cameraSize = 10; // 正交尺寸的一半 = 20m / 2
        this.camera = new THREE.OrthographicCamera(
            -this.cameraSize, this.cameraSize,
            this.cameraSize, -this.cameraSize,
            0.1, 200
        );
        // 等距相机偏移：从玩家位置偏移到等距观察点
        // 标准等距：Y向上，XZ平面45度旋转
        const dist = 16; // 观察距离
        this.cameraOffset = new THREE.Vector3(
            dist * Math.cos(Math.PI / 4) * Math.cos(Math.atan(Math.sqrt(2) / 2)),
            dist * Math.sin(Math.atan(Math.sqrt(2) / 2)),
            dist * Math.sin(Math.PI / 4) * Math.cos(Math.atan(Math.sqrt(2) / 2))
        );
    }
    
    setupStartScreen() {
        const startScreen = document.getElementById('start-screen');
        startScreen.addEventListener('click', () => {
            startScreen.style.display = 'none';
            this.startGame();
        });
        startScreen.addEventListener('touchend', (e) => {
            e.preventDefault();
            startScreen.style.display = 'none';
            this.startGame();
        });
    }
    
    startGame() {
        // 生成关卡
        this.levelData = this.levelGenerator.generate(42); // 种子 42
        
        // 放置玩家
        this.playerController.spawn(this.levelData.spawnPoint);
        
        // 初始化系统
        this.sanitySystem.init();
        this.entitySystem.init();
        this.atmosphereSystem.init();
        this.interactionSystem.init();
        this.narrativeSystem.init();
        this.hud.init();
        this.mobileControls.init();
        
        this.isRunning = true;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (!this.isRunning) return;
        
        const delta = Math.min(this.clock.getDelta(), 0.05); // 限制最大帧间隔
        
        // 更新系统
        this.playerController.update(delta);
        this.sanitySystem.update(delta);
        this.entitySystem.update(delta);
        this.atmosphereSystem.update(delta);
        this.interactionSystem.update(delta);
        this.narrativeSystem.update(delta);
        this.hud.update(delta);
        
        // 相机跟随
        this.updateCamera();
        
        // 渲染
        this.renderer.render(this.scene, this.camera);
    }
    
    updateCamera() {
        if (!this.playerController.playerMesh) return;
        const target = this.playerController.playerMesh.position.clone();
        this.camera.position.copy(target).add(this.cameraOffset);
        this.camera.lookAt(target);
    }
    
    // 工具方法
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

// 启动
window.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});
