import * as THREE from 'three';

export class PlayerController {
    constructor(game) {
        this.game = game;
        this.playerMesh = null;
        this.position = new THREE.Vector3();
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();

        this.walkSpeed = 3.5;
        this.runSpeed = 6.3;
        this.crouchSpeed = 1.5;
        this.currentSpeed = this.walkSpeed;

        this.isRunning = false;
        this.isCrouching = false;
        this.isMoving = false;
        this.stamina = 100;
        this.maxStamina = 100;

        this.inputVector = new THREE.Vector2();
        this.keys = {};
        this.interactPressed = false;
        this.flashlightOn = false;
        this.hasFlashlight = false;
        this.battery = 300;
        this.maxBattery = 300;

        this.flashlight = null;
        this.flashlightCone = null;
        this.fillLight = null;
        this.visualRoot = null;
        this.torso = null;
        this.leftArm = null;
        this.rightArm = null;
        this.leftLeg = null;
        this.rightLeg = null;
        this.shadowMesh = null;
        this.walkCycle = 0;

        this.collisionRadius = 0.3;
        this.raycaster = new THREE.Raycaster();

        this.footstepTimer = 0;
        this.footstepInterval = 0.5;
    }

    spawn(spawnPoint) {
        this.position.copy(spawnPoint);
        this.createPlayerMesh();
        this.createFlashlight();
        this.setupInput();
    }

    createPlayerMesh() {
        this.playerMesh = new THREE.Group();
        this.playerMesh.position.copy(this.position);
        this.game.scene.add(this.playerMesh);

        const coatMat = new THREE.MeshStandardMaterial({
            color: 0x171717,
            roughness: 0.9,
            metalness: 0.02
        });
        const clothMat = new THREE.MeshStandardMaterial({
            color: 0x262626,
            roughness: 0.86,
            metalness: 0.02
        });
        const shadowMat = new THREE.MeshBasicMaterial({
            color: 0x050505,
            transparent: true,
            opacity: 0.38,
            depthTest: false,
            depthWrite: false
        });

        this.visualRoot = new THREE.Group();
        this.playerMesh.add(this.visualRoot);

        const hips = new THREE.Mesh(
            new THREE.SphereGeometry(0.17, 14, 14),
            clothMat
        );
        hips.scale.set(1.15, 0.82, 1.05);
        hips.position.y = 0.58;
        this.visualRoot.add(hips);

        this.torso = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.18, 0.72, 4, 8),
            coatMat
        );
        this.torso.position.y = 1.02;
        this.visualRoot.add(this.torso);

        const shoulders = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.14, 0.2),
            clothMat
        );
        shoulders.position.y = 1.24;
        this.visualRoot.add(shoulders);

        const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.17, 16, 16),
            new THREE.MeshStandardMaterial({
                color: 0x222222,
                roughness: 0.72,
                metalness: 0.02
            })
        );
        head.position.y = 1.62;
        this.visualRoot.add(head);

        const backpack = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.34, 0.12),
            new THREE.MeshStandardMaterial({
                color: 0x101010,
                roughness: 0.95
            })
        );
        backpack.position.set(0, 1.02, 0.16);
        this.visualRoot.add(backpack);

        const armGeometry = new THREE.CapsuleGeometry(0.07, 0.52, 4, 6);
        this.leftArm = new THREE.Mesh(armGeometry, clothMat);
        this.leftArm.position.set(-0.28, 1.04, 0);
        this.leftArm.rotation.z = 0.08;
        this.visualRoot.add(this.leftArm);

        this.rightArm = new THREE.Mesh(armGeometry, clothMat);
        this.rightArm.position.set(0.28, 1.04, 0);
        this.rightArm.rotation.z = -0.08;
        this.visualRoot.add(this.rightArm);

        const legGeometry = new THREE.CapsuleGeometry(0.085, 0.62, 4, 6);
        this.leftLeg = new THREE.Mesh(legGeometry, coatMat);
        this.leftLeg.position.set(-0.12, 0.34, 0);
        this.visualRoot.add(this.leftLeg);

        this.rightLeg = new THREE.Mesh(legGeometry, coatMat);
        this.rightLeg.position.set(0.12, 0.34, 0);
        this.visualRoot.add(this.rightLeg);

        this.shadowMesh = new THREE.Mesh(
            new THREE.CircleGeometry(0.26, 24),
            shadowMat
        );
        this.shadowMesh.rotation.x = -Math.PI / 2;
        this.shadowMesh.scale.set(1.42, 0.82, 1);
        this.shadowMesh.position.y = 0.02;
        this.shadowMesh.renderOrder = 90;
        this.playerMesh.add(this.shadowMesh);
    }

    createFlashlight() {
        this.flashlight = new THREE.SpotLight(0xFFF8E1, 3, 12, Math.PI / 8, 0.5, 2);
        this.flashlight.visible = false;
        this.game.scene.add(this.flashlight);
        this.game.scene.add(this.flashlight.target);

        this.fillLight = new THREE.PointLight(0xEFE6CB, 0.32, 4.8, 2);
        this.fillLight.position.set(this.position.x, 1.9, this.position.z);
        this.game.scene.add(this.fillLight);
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

        this.inputVector.set(0, 0);
        if (this.keys['KeyW'] || this.keys['ArrowUp']) this.inputVector.y += 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) this.inputVector.y -= 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) this.inputVector.x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) this.inputVector.x += 1;

        if (this.game.mobileControls && this.game.mobileControls.inputVector) {
            this.inputVector.add(this.game.mobileControls.inputVector);
        }

        if (this.inputVector.length() > 1) this.inputVector.normalize();

        this.isRunning = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.game.mobileControls?.isRunning)
            && this.stamina > 0
            && this.inputVector.length() > 0;

        if (this.isCrouching) {
            this.currentSpeed = this.crouchSpeed;
        } else if (this.isRunning) {
            this.currentSpeed = this.runSpeed;
            this.stamina = Math.max(0, this.stamina - 15 * delta);
        } else {
            this.currentSpeed = this.walkSpeed;
        }

        if (!this.isRunning) {
            const recoverRate = this.inputVector.length() > 0 ? 5 : 8;
            this.stamina = Math.min(this.maxStamina, this.stamina + recoverRate * delta);
        }

        if (this.stamina <= 0) {
            this.isRunning = false;
            this.currentSpeed = this.walkSpeed * 0.7;
        }

        const moveDir = new THREE.Vector3();
        moveDir.x = this.inputVector.x;
        moveDir.z = -this.inputVector.y;

        if (moveDir.length() > 0.01) {
            moveDir.normalize();
            this.isMoving = true;
            const targetAngle = Math.atan2(moveDir.x, moveDir.z);
            this.playerMesh.rotation.y = targetAngle;
        } else {
            this.isMoving = false;
        }

        const movement = moveDir.multiplyScalar(this.currentSpeed * delta);
        const newPos = this.position.clone().add(movement);

        if (!this.checkCollision(newPos)) {
            this.position.copy(newPos);
        } else {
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

        this.playerMesh.position.x = this.position.x;
        this.playerMesh.position.z = this.position.z;

        if (this.fillLight) {
            this.fillLight.position.set(this.playerMesh.position.x, 1.9, this.playerMesh.position.z);
        }

        if (this.flashlightOn && this.flashlight) {
            const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(
                new THREE.Vector3(0, 1, 0),
                this.playerMesh.rotation.y
            );
            this.flashlight.position.copy(this.playerMesh.position).add(new THREE.Vector3(0, 1.0, 0));
            this.flashlight.target.position.copy(this.playerMesh.position).add(
                forward.multiplyScalar(5).add(new THREE.Vector3(0, 1.0, 0))
            );

            this.battery -= delta;
            if (this.battery <= 0) {
                this.toggleFlashlight();
                this.battery = 0;
            }
        }

        this.updateWalkAnimation(delta);

        if (this.isMoving) {
            const interval = this.isRunning ? this.footstepInterval * 0.55 : this.footstepInterval;
            this.footstepTimer += delta;
            if (this.footstepTimer >= interval) {
                this.footstepTimer = 0;
                this.playFootstep();
            }
        }
    }

    updateWalkAnimation(delta) {
        if (!this.visualRoot || !this.leftArm || !this.rightArm || !this.leftLeg || !this.rightLeg) return;

        if (this.isMoving) {
            this.walkCycle += delta * (this.isRunning ? 10 : 6.5);
        }

        const targetSwing = this.isMoving ? (this.isRunning ? 0.78 : 0.46) : 0;
        const swing = Math.sin(this.walkCycle) * targetSwing;
        const bob = Math.abs(Math.sin(this.walkCycle * 0.9)) * targetSwing * 0.08;
        const leanTarget = this.isRunning ? 0.16 : this.isMoving ? 0.07 : 0;

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, swing, 0.22);
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -swing, 0.22);
        this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -swing * 0.92, 0.22);
        this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, swing * 0.92, 0.22);
        this.visualRoot.position.y = THREE.MathUtils.lerp(this.visualRoot.position.y, bob, 0.2);
        this.visualRoot.rotation.x = THREE.MathUtils.lerp(this.visualRoot.rotation.x, leanTarget, 0.14);

        if (this.torso) {
            this.torso.rotation.z = THREE.MathUtils.lerp(
                this.torso.rotation.z,
                this.isMoving ? Math.sin(this.walkCycle * 0.5) * targetSwing * 0.08 : 0,
                0.14
            );
        }

        if (this.shadowMesh) {
            this.shadowMesh.material.opacity = this.isMoving ? 0.44 : 0.34;
        }
    }

    checkCollision(pos) {
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        const gx = Math.floor(pos.x / ts);
        const gz = Math.floor(pos.z / ts);

        if (gx < 0 || gx >= levelGen.gridSize || gz < 0 || gz >= levelGen.gridSize) return true;

        const tile = levelGen.grid[gz]?.[gx];
        if (!tile) return true;
        if (tile.type === 5) return true;

        const localX = pos.x - gx * ts;
        const localZ = pos.z - gz * ts;
        const margin = this.collisionRadius + 0.15;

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
        try {
            const ctx = this.game.getAudioContext();
            if (!ctx) return;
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

    getNoiseLevel() {
        if (this.isRunning) return 1.0;
        if (this.isMoving) return 0.5;
        return 0.0;
    }
}
