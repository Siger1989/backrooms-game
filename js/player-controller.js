// ============================================================
// 后室 Level 0 — 玩家控制器
// 等距视角移动 + 奔跑 + 蹲下 + 交互
// ============================================================
import * as THREE from 'three';

export class PlayerController {
    constructor(game) {
        this.game = game;
        this.playerMesh = null;
        this.position = new THREE.Vector3();
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();
        
        // 移动参数
        this.walkSpeed = 3.5;
        this.runSpeed = 6.3;
        this.crouchSpeed = 1.5;
        this.currentSpeed = this.walkSpeed;
        
        // 状态
        this.isRunning = false;
        this.isCrouching = false;
        this.isMoving = false;
        this.stamina = 100;
        this.maxStamina = 100;
        
        // 输入
        this.inputVector = new THREE.Vector2();
        this.keys = {};
        this.interactPressed = false;
        this.flashlightOn = false;
        this.hasFlashlight = false;
        this.battery = 300; // 5分钟
        this.maxBattery = 300;
        
        // 手电筒
        this.flashlight = null;
        this.flashlightCone = null;
        
        // 碰撞
        this.collisionRadius = 0.3;
        this.raycaster = new THREE.Raycaster();
        
        // 脚步声
        this.footstepTimer = 0;
        this.footstepInterval = 0.5; // 步行间隔
    }
    
    spawn(spawnPoint) {
        this.position.copy(spawnPoint);
        this.createPlayerMesh();
        this.createFlashlight();
        this.setupInput();
    }
    
    createPlayerMesh() {
        // 简单的人形：胶囊体
        const bodyGeo = new THREE.CapsuleGeometry(0.25, 1.0, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x4a4a4a,
            roughness: 0.8
        });
        this.playerMesh = new THREE.Mesh(bodyGeo, bodyMat);
        this.playerMesh.position.copy(this.position);
        this.playerMesh.position.y = 0.75;
        this.playerMesh.castShadow = true;
        this.game.scene.add(this.playerMesh);
        
        // 方向指示器（小三角）
        const arrowGeo = new THREE.ConeGeometry(0.12, 0.2, 3);
        arrowGeo.rotateX(Math.PI / 2);
        const arrowMat = new THREE.MeshBasicMaterial({ color: 0xC4A747 });
        this.directionArrow = new THREE.Mesh(arrowGeo, arrowMat);
        this.directionArrow.position.y = 1.8;
        this.playerMesh.add(this.directionArrow);
    }
    
    createFlashlight() {
        this.flashlight = new THREE.SpotLight(0xFFF8E1, 3, 12, Math.PI / 8, 0.5, 2);
        this.flashlight.visible = false;
        this.game.scene.add(this.flashlight);
        this.game.scene.add(this.flashlight.target);
    }
    
    setupInput() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.code === 'KeyE') this.interactPressed = true;
            if (e.code === 'KeyF') this.toggleFlashlight();
            if (e.code === 'KeyC') this.toggleCrouch();
            if (e.code === 'Tab') {
                e.preventDefault();
                this.game.hud.toggleNotebook();
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }
    
    update(delta) {
        if (!this.playerMesh) return;
        
        // 输入处理
        this.inputVector.set(0, 0);
        if (this.keys['KeyW'] || this.keys['ArrowUp']) this.inputVector.y += 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) this.inputVector.y -= 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) this.inputVector.x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) this.inputVector.x += 1;
        
        // 移动端输入
        if (this.game.mobileControls && this.game.mobileControls.inputVector) {
            this.inputVector.add(this.game.mobileControls.inputVector);
        }
        
        // 归一化
        if (this.inputVector.length() > 1) this.inputVector.normalize();
        
        // 奔跑
        this.isRunning = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.game.mobileControls?.isRunning) 
                          && this.stamina > 0 && this.inputVector.length() > 0;
        
        // 速度计算
        if (this.isCrouching) {
            this.currentSpeed = this.crouchSpeed;
        } else if (this.isRunning) {
            this.currentSpeed = this.runSpeed;
            this.stamina = Math.max(0, this.stamina - 15 * delta);
        } else {
            this.currentSpeed = this.walkSpeed;
        }
        
        // 体力恢复
        if (!this.isRunning) {
            const recoverRate = this.inputVector.length() > 0 ? 5 : 8;
            this.stamina = Math.min(this.maxStamina, this.stamina + recoverRate * delta);
        }
        
        // 体力耗尽
        if (this.stamina <= 0) {
            this.isRunning = false;
            this.currentSpeed = this.walkSpeed * 0.7; // 疲惫减速
        }
        
        // 移动方向（相对屏幕方向）
        const moveDir = new THREE.Vector3();
        moveDir.x = this.inputVector.x;
        moveDir.z = -this.inputVector.y; // 屏幕Y反转
        
        if (moveDir.length() > 0.01) {
            moveDir.normalize();
            this.isMoving = true;
            
            // 角色朝向
            const targetAngle = Math.atan2(moveDir.x, moveDir.z);
            this.playerMesh.rotation.y = targetAngle;
        } else {
            this.isMoving = false;
        }
        
        // 移动
        const movement = moveDir.multiplyScalar(this.currentSpeed * delta);
        const newPos = this.position.clone().add(movement);
        
        // 碰撞检测
        if (!this.checkCollision(newPos)) {
            this.position.copy(newPos);
        } else {
            // 尝试滑墙：分别检测X和Z
            const slideX = this.position.clone();
            slideX.x += movement.x;
            if (!this.checkCollision(slideX)) {
                this.position.copy(slideX);
            }
            
            const slideZ = this.position.clone();
            slideZ.z += movement.z;
            if (!this.checkCollision(slideZ)) {
                this.position.copy(slideZ);
            }
        }
        
        // 更新网格位置
        this.playerMesh.position.x = this.position.x;
        this.playerMesh.position.z = this.position.z;
        
        // 手电筒跟随
        if (this.flashlightOn && this.flashlight) {
            const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.playerMesh.rotation.y);
            this.flashlight.position.copy(this.playerMesh.position).add(new THREE.Vector3(0, 1.0, 0));
            this.flashlight.target.position.copy(this.playerMesh.position).add(forward.multiplyScalar(5).add(new THREE.Vector3(0, 1.0, 0)));
            
            // 电池消耗
            this.battery -= delta;
            if (this.battery <= 0) {
                this.toggleFlashlight();
                this.battery = 0;
            }
        }
        
        // 脚步声计时
        if (this.isMoving) {
            const interval = this.isRunning ? this.footstepInterval * 0.55 : this.footstepInterval;
            this.footstepTimer += delta;
            if (this.footstepTimer >= interval) {
                this.footstepTimer = 0;
                this.playFootstep();
            }
        }
    }
    
    checkCollision(pos) {
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        const gx = Math.floor(pos.x / ts);
        const gz = Math.floor(pos.z / ts);
        
        // 边界检查
        if (gx < 0 || gx >= levelGen.gridSize || gz < 0 || gz >= levelGen.gridSize) return true;
        
        const tile = levelGen.grid[gz]?.[gx];
        if (!tile) return true;
        
        // 墙块不可通行
        if (tile.type === 5) return true; // TILE.WALL
        
        // 墙壁碰撞（精细检测）
        const localX = pos.x - gx * ts;
        const localZ = pos.z - gz * ts;
        const margin = this.collisionRadius + 0.15; // 墙厚
        
        if (tile.walls.north && localZ < margin) return true;
        if (tile.walls.south && localZ > ts - margin) return true;
        if (tile.walls.west && localX < margin) return true;
        if (tile.walls.east && localX > ts - margin) return true;
        
        return false;
    }
    
    toggleFlashlight() {
        if (!this.hasFlashlight || this.battery <= 0) return;
        this.flashlightOn = !this.flashlightOn;
        if (this.flashlight) this.flashlight.visible = this.flashlightOn;
    }
    
    toggleCrouch() {
        this.isCrouching = !this.isCrouching;
        if (this.playerMesh) {
            this.playerMesh.scale.y = this.isCrouching ? 0.6 : 1.0;
        }
    }
    
    playFootstep() {
        // 简单的脚步声：用 AudioContext 生成
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = 80 + Math.random() * 40;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.05, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.15);
        } catch (e) {}
    }
    
    // 获取玩家脚步声强度（供实体感知使用）
    getNoiseLevel() {
        if (this.isRunning) return 1.0;
        if (this.isMoving) return 0.5;
        return 0.0;
    }
}