import * as THREE from 'three';

class SimpleGame {
    constructor() {
        console.log('SimpleGame constructor');
        this.initRenderer();
        this.initScene();
        this.initCamera();
        this.createTestObjects();
        this.animate();
        console.log('SimpleGame initialized');
    }
    
    initRenderer() {
        this.canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x222222);
    }
    
    initScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x222222);
    }
    
    initCamera() {
        this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
        this.camera.position.set(20, 20, 20);
        this.camera.lookAt(0, 0, 0);
    }
    
    createTestObjects() {
        // 灯光
        const ambient = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambient);
        
        const light = new THREE.DirectionalLight(0xffffff, 1);
        light.position.set(10, 20, 10);
        this.scene.add(light);
        
        // 地面
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(20, 20),
            new THREE.MeshStandardMaterial({ color: 0x6B5D4A })
        );
        floor.rotation.x = -Math.PI / 2;
        this.scene.add(floor);
        
        // 立方体
        const cube = new THREE.Mesh(
            new THREE.BoxGeometry(4, 4, 4),
            new THREE.MeshStandardMaterial({ color: 0xC4A747 })
        );
        cube.position.y = 2;
        this.scene.add(cube);
        this.cube = cube;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.cube.rotation.y += 0.01;
        this.renderer.render(this.scene, this.camera);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded');
    window.game = new SimpleGame();
});
