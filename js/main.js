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
        
        // 添加测试对象（简化版）
        const ambient = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambient);
        
        const light = new THREE.DirectionalLight(0xffffff, 1);
        light.position.set(10, 20, 10);
        this.scene.add(light);
        
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(20, 20),
            new THREE.MeshStandardMaterial({ color: 0x6B5D4A })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(0, 0, 0);
        this.scene.add(floor);
        
        const cube = new THREE.Mesh(
            new THREE.BoxGeometry(4, 4, 4),
            new THREE.MeshStandardMaterial({ color: 0xC4A747 })
        );
        cube.position.set(0, 2, 0);
        this.scene.add(cube);
        this.testCube = cube;
        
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
        if (!this.canvas) {
            console.error('Canvas not found!');
            // 创建新 canvas
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'game-canvas';
            document.body.appendChild(this.canvas);
        }
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x1a1810, 1);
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
        
        // 调试：添加一个大的绿色背景平面，确保能看到
        const bgGeo = new THREE.PlaneGeometry(100, 100);
        const bgMat = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        const bgPlane = new THREE.Mesh(bgGeo, bgMat);
        bgPlane.position.set(75, 0, 75);
        bgPlane.rotation.x = -Math.PI / 2;
        this.scene.add(bgPlane);
    }
    
    initCamera() {
        // 等距视角：正交投影
        this.cameraSize = 10;
        this.camera = new THREE.OrthographicCamera(
            -this.cameraSize, this.cameraSize,
            this.cameraSize, -this.cameraSize,
            0.1, 100
        );
        
        // 相机偏移量（等距视角）
        this.cameraOffset = new THREE.Vector3(20, 20, 20);
        
        // 初始相机位置
        this.camera.position.copy(this.cameraOffset);
        this.camera.lookAt(0, 0, 0);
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
        
        // 游戏运行时更新所有系统
        if (this.isRunning) {
            const delta = Math.min(this.clock.getDelta(), 0.05);
            
            // 更新系统
            if (this.playerController) this.playerController.update(delta);
            if (this.sanitySystem) this.sanitySystem.update(delta);
            if (this.entitySystem) this.entitySystem.update(delta);
            if (this.atmosphereSystem) this.atmosphereSystem.update(delta);
            if (this.interactionSystem) this.interactionSystem.update(delta);
            if (this.narrativeSystem) this.narrativeSystem.update(delta);
            if (this.hud) this.hud.update(delta);
            
            // 相机跟随
            this.updateCamera();
        }
        
        // 旋转测试立方体
        if (this.testCube) {
            this.testCube.rotation.y += 0.01;
        }
        
        // 始终渲染（开始画面时也能看到场景）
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
    console.log('DOM loaded, starting game...');
    try {
        window.game = new Game();
        console.log('Game started successfully');
    } catch (e) {
        console.error('Game failed to start:', e);
    }
});
