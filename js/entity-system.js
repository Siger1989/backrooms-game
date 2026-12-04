// ============================================================
// 后室 Level 0 — 实体系统
// 巡逻者 + 注视者 + 回声
// ============================================================
import * as THREE from 'three';

export class EntitySystem {
    constructor(game) {
        this.game = game;
        this.patroller = null;
        this.watcher = null;
        this.echo = null;
        this.spawnTimer = 0;
        this.gameTime = 0;
        this.entitiesSpawned = { echo: false, watcher: false, patroller: false };
    }
    
    init() {
        // 实体随时间渐次引入
    }
    
    update(delta) {
        this.gameTime += delta;
        this.spawnTimer += delta;
        
        // 渐次引入实体（理智 < 70 时开始）
        const sanity = this.game.sanitySystem.sanity;
        const canSpawnEntities = sanity < 70;

        if (canSpawnEntities && this.gameTime > 60 && !this.entitiesSpawned.echo) {
            this.spawnEcho();
            this.entitiesSpawned.echo = true;
        }

        if (canSpawnEntities && this.gameTime > 120 && !this.entitiesSpawned.watcher) {
            this.spawnWatcher();
            this.entitiesSpawned.watcher = true;
        }

        if (canSpawnEntities && this.gameTime > 180 && !this.entitiesSpawned.patroller) {
            this.spawnPatroller();
            this.entitiesSpawned.patroller = true;
        }
        
        // 回声：1分钟后出现
        if (canSpawnEntities && this.gameTime > 60 && !this.entitiesSpawned.echo) {
            this.spawnEcho();
            this.entitiesSpawned.echo = true;
        }
        
        // 注视者：2分钟后出现
        if (canSpawnEntities && this.gameTime > 120 && !this.entitiesSpawned.watcher) {
            this.spawnWatcher();
            this.entitiesSpawned.watcher = true;
        }
        
        // 巡逻者：3分钟后出现
        if (canSpawnEntities && this.gameTime > 180 && !this.entitiesSpawned.patroller) {
            this.spawnPatroller();
            this.entitiesSpawned.patroller = true;
        }
        
        // 更新实体
        if (this.echo) this.updateEcho(delta);
        if (this.watcher) this.updateWatcher(delta);
        if (this.patroller) this.updatePatroller(delta);
    }
    
    // ---- 巡逻者 ----
    spawnPatroller() {
        const spawnPos = this.getSpawnPosition(20);
        if (!spawnPos) return;
        
        // 创建巡逻者模型
        const bodyGeo = new THREE.CapsuleGeometry(0.3, 1.4, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x3a3a3a,
            roughness: 0.9,
            metalness: 0.1
        });
        const mesh = new THREE.Mesh(bodyGeo, bodyMat);
        mesh.position.copy(spawnPos);
        mesh.position.y = 1.0;
        mesh.castShadow = true;
        this.game.scene.add(mesh);
        
        this.patroller = {
            mesh,
            state: 'PATROL', // PATROL / INVESTIGATE / CHASE / LOSE_TARGET / RETURN
            speed: 2.0,
            chaseSpeed: 4.5,
            patrolPoints: this.generatePatrolRoute(spawnPos),
            currentPatrolIndex: 0,
            investigateTimer: 0,
            loseTargetTimer: 0,
            lastKnownPlayerPos: null,
            stateTimer: 0,
            pauseTimer: 0,
            footstepTimer: 0
        };
    }
    
    generatePatrolRoute(startPos) {
        // 沿走廊交叉点生成巡逻路线
        const points = [];
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        
        // 简单的巡逻路线：在走廊中随机走
        let pos = startPos.clone();
        for (let i = 0; i < 8; i++) {
            const gx = Math.floor(pos.x / ts);
            const gz = Math.floor(pos.z / ts);
            
            // 找可通行方向
            const dirs = [];
            if (gz > 0 && !levelGen.grid[gz][gx].walls.north) dirs.push({ dx: 0, dz: -1 });
            if (gz < levelGen.gridSize - 1 && !levelGen.grid[gz][gx].walls.south) dirs.push({ dx: 0, dz: 1 });
            if (gx > 0 && !levelGen.grid[gz][gx].walls.west) dirs.push({ dx: -1, dz: 0 });
            if (gx < levelGen.gridSize - 1 && !levelGen.grid[gz][gx].walls.east) dirs.push({ dx: 1, dz: 0 });
            
            if (dirs.length === 0) break;
            
            const dir = dirs[Math.floor(Math.random() * dirs.length)];
            const steps = 2 + Math.floor(Math.random() * 4);
            
            for (let s = 0; s < steps; s++) {
                const nx = gx + dir.dx * (s + 1);
                const nz = gz + dir.dz * (s + 1);
                if (nx >= 0 && nx < levelGen.gridSize && nz >= 0 && nz < levelGen.gridSize) {
                    if (levelGen.grid[nz][nx].type === 5) break; // WALL
                    points.push(new THREE.Vector3(nx * ts + ts / 2, 1.0, nz * ts + ts / 2));
                }
            }
            
            if (points.length > 0) {
                pos = points[points.length - 1].clone();
                pos.y = 0;
            }
        }
        
        return points.length > 0 ? points : [startPos.clone()];
    }
    
    updatePatroller(delta) {
        const p = this.patroller;
        if (!p) return;
        
        const playerPos = this.game.playerController.position;
        const distToPlayer = p.mesh.position.distanceTo(new THREE.Vector3(playerPos.x, p.mesh.position.y, playerPos.z));
        
        // 感知检测
        const noiseLevel = this.game.playerController.getNoiseLevel();
        const canHear = noiseLevel > 0.3 && distToPlayer < 8;
        const canSee = distToPlayer < 12 && this.hasLineOfSight(p.mesh.position, playerPos);
        
        // 状态机
        switch (p.state) {
            case 'PATROL':
                this.patrolMove(delta);
                if (canSee) {
                    p.state = 'CHASE';
                    p.lastKnownPlayerPos = playerPos.clone();
                } else if (canHear) {
                    p.state = 'INVESTIGATE';
                    p.lastKnownPlayerPos = playerPos.clone();
                    p.investigateTimer = 0;
                }
                break;
                
            case 'INVESTIGATE':
                p.investigateTimer += delta;
                if (canSee) {
                    p.state = 'CHASE';
                    p.lastKnownPlayerPos = playerPos.clone();
                } else if (p.investigateTimer > 5) {
                    p.state = 'RETURN';
                } else if (p.lastKnownPlayerPos) {
                    // 缓慢移向声音来源
                    this.moveToward(p, p.lastKnownPlayerPos, p.speed * 0.5, delta);
                }
                break;
                
            case 'CHASE':
                p.lastKnownPlayerPos = playerPos.clone();
                this.moveToward(p, playerPos, p.chaseSpeed, delta);
                
                // 脱离视线3秒后失去目标
                if (!canSee) {
                    p.loseTargetTimer += delta;
                    if (p.loseTargetTimer > 3) {
                        p.state = 'LOSE_TARGET';
                        p.loseTargetTimer = 0;
                    }
                } else {
                    p.loseTargetTimer = 0;
                }
                
                // 追逐脚步声
                p.footstepTimer += delta;
                if (p.footstepTimer > 0.3) {
                    p.footstepTimer = 0;
                    this.playEntitySound(60, 0.04);
                }
                break;
                
            case 'LOSE_TARGET':
                // 在最后目击位置徘徊
                if (p.lastKnownPlayerPos) {
                    this.moveToward(p, p.lastKnownPlayerPos, p.speed * 0.3, delta);
                }
                p.loseTargetTimer += delta;
                if (p.loseTargetTimer > 5) {
                    p.state = 'RETURN';
                    p.loseTargetTimer = 0;
                }
                if (canSee) {
                    p.state = 'CHASE';
                }
                break;
                
            case 'RETURN':
                // 回到巡逻路线
                if (p.patrolPoints.length > 0) {
                    const target = p.patrolPoints[p.currentPatrolIndex];
                    const dist = p.mesh.position.distanceTo(target);
                    if (dist < 1) {
                        p.currentPatrolIndex = (p.currentPatrolIndex + 1) % p.patrolPoints.length;
                    }
                    this.moveToward(p, target, p.speed, delta);
                }
                // 检查是否回到巡逻状态
                if (p.currentPatrolIndex === 0) {
                    p.state = 'PATROL';
                }
                if (canSee) {
                    p.state = 'CHASE';
                }
                break;
        }
        
        // 巡逻时偶尔停顿
        if (p.state === 'PATROL') {
            p.pauseTimer += delta;
            if (p.pauseTimer > 8 + Math.random() * 6) {
                p.pauseTimer = 0;
                p.stateTimer = 3 + Math.random() * 2; // 停3-5秒
            }
            if (p.stateTimer > 0) {
                p.stateTimer -= delta;
                return; // 不移动
            }
        }
        
        // 巡逻脚步声
        if (p.state === 'PATROL' || p.state === 'RETURN') {
            p.footstepTimer += delta;
            if (p.footstepTimer > 0.6) {
                p.footstepTimer = 0;
                this.playEntitySound(50, 0.02);
            }
        }
    }
    
    patrolMove(delta) {
        const p = this.patroller;
        if (p.patrolPoints.length === 0) return;
        
        const target = p.patrolPoints[p.currentPatrolIndex];
        const dist = p.mesh.position.distanceTo(target);
        
        if (dist < 0.5) {
            p.currentPatrolIndex = (p.currentPatrolIndex + 1) % p.patrolPoints.length;
        }
        
        this.moveToward(p, target, p.speed, delta);
    }
    
    moveToward(entity, targetPos, speed, delta) {
        const dir = new THREE.Vector3(targetPos.x, 0, targetPos.z)
            .sub(new THREE.Vector3(entity.mesh.position.x, 0, entity.mesh.position.z));
        
        if (dir.length() < 0.1) return;
        dir.normalize();
        
        const movement = dir.multiplyScalar(speed * delta);
        entity.mesh.position.add(movement);
        
        // 朝向
        const angle = Math.atan2(dir.x, dir.z);
        entity.mesh.rotation.y = angle;
    }
    
    hasLineOfSight(from, to) {
        // 简化版：检查两点之间是否有墙
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        
        const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
        const dist = dir.length();
        dir.normalize();
        
        const steps = Math.ceil(dist / (ts * 0.5));
        for (let i = 0; i < steps; i++) {
            const checkPos = new THREE.Vector3().copy(from).add(dir.clone().multiplyScalar(i * ts * 0.5));
            const gx = Math.floor(checkPos.x / ts);
            const gz = Math.floor(checkPos.z / ts);
            
            if (gx < 0 || gx >= levelGen.gridSize || gz < 0 || gz >= levelGen.gridSize) return false;
            if (levelGen.grid[gz][gx].type === 5) return false; // WALL
        }
        
        return true;
    }
    
    // ---- 注视者 ----
    spawnWatcher() {
        // 在长走廊尽头的墙壁上放置
        const pos = this.getSpawnPosition(15);
        if (!pos) return;
        
        const geo = new THREE.PlaneGeometry(0.8, 1.6);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            roughness: 0.9,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.position.y = 1.4;
        mesh.rotation.y = Math.PI; // 面向走廊
        this.game.scene.add(mesh);
        
        this.watcher = {
            mesh,
            mat,
            isWatching: false,
            watchTimer: 0,
            dormantTimer: 0,
            alpha: 0.15,
            pulsePhase: 0,
            state: 'EMBEDDED' // EMBEDDED / WATCHING / DORMANT / FADING
        };
    }
    
    updateWatcher(delta) {
        const w = this.watcher;
        if (!w) return;
        
        const playerPos = this.game.playerController.position;
        const dist = w.mesh.position.distanceTo(new THREE.Vector3(playerPos.x, w.mesh.position.y, playerPos.z));
        
        // 180° 前方检测
        const toPlayer = new THREE.Vector3(playerPos.x - w.mesh.position.x, 0, playerPos.z - w.mesh.position.z).normalize();
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(w.mesh.quaternion);
        const dot = toPlayer.dot(forward);
        
        switch (w.state) {
            case 'EMBEDDED':
                if (dot > 0 && dist < 20) {
                    w.state = 'WATCHING';
                    w.isWatching = true;
                }
                break;
                
            case 'WATCHING':
                w.watchTimer += delta;
                w.alpha = Math.min(0.8, w.alpha + delta * 0.5);
                w.mat.opacity = w.alpha;
                
                // 脉动
                w.pulsePhase += delta * 3;
                w.mat.emissive = new THREE.Color(0x1a1a1a);
                w.mat.emissiveIntensity = 0.3 + Math.sin(w.pulsePhase) * 0.2;
                
                if (dot <= 0 || dist > 25) {
                    w.state = 'DORMANT';
                    w.isWatching = false;
                    w.dormantTimer = 0;
                }
                
                if (w.watchTimer > 10) {
                    w.state = 'FADING';
                }
                break;
                
            case 'DORMANT':
                w.dormantTimer += delta;
                w.alpha = Math.max(0.15, w.alpha - delta * 0.3);
                w.mat.opacity = w.alpha;
                w.isWatching = false;
                
                if (w.dormantTimer > 30) {
                    w.state = 'EMBEDDED';
                }
                break;
                
            case 'FADING':
                w.alpha -= delta * 0.3;
                w.mat.opacity = Math.max(0, w.alpha);
                w.isWatching = false;
                
                if (w.alpha <= 0) {
                    // 重新在别处生成
                    this.game.scene.remove(w.mesh);
                    this.watcher = null;
                    setTimeout(() => this.spawnWatcher(), 30000);
                }
                break;
        }
    }
    
    // ---- 回声 ----
    spawnEcho() {
        this.echo = {
            isActive: true,
            delay: 2 + Math.random() * 3,
            footstepQueue: [],
            lastPlayerMoving: false,
            mimicTimer: 0
        };
    }
    
    updateEcho(delta) {
        const e = this.echo;
        if (!e || !e.isActive) return;
        
        const player = this.game.playerController;
        
        // 当玩家停下时，延迟后模仿一次脚步
        if (player.isMoving) {
            e.lastPlayerMoving = true;
            e.mimicTimer = 0;
        } else if (e.lastPlayerMoving) {
            e.mimicTimer += delta;
            if (e.mimicTimer > 2) {
                // 模仿一次脚步
                this.playEntitySound(70 + Math.random() * 30, 0.03);
                e.lastPlayerMoving = false;
                e.mimicTimer = 0;
            }
        }
    }
    
    // ---- 工具方法 ----
    getSpawnPosition(minDistToPlayer) {
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        const playerPos = this.game.playerController.position;
        
        // 在玩家东南方（视野背面）找合适位置
        for (let attempts = 0; attempts < 50; attempts++) {
            const gx = Math.floor(Math.random() * levelGen.gridSize);
            const gz = Math.floor(Math.random() * levelGen.gridSize);
            
            if (levelGen.grid[gz][gx].type === 5) continue; // WALL
            if (levelGen.grid[gz][gx].isSafe) continue;
            
            const worldPos = new THREE.Vector3(gx * ts + ts / 2, 0, gz * ts + ts / 2);
            const dist = worldPos.distanceTo(playerPos);
            
            if (dist >= minDistToPlayer && dist <= 40) {
                return worldPos;
            }
        }
        
        return null;
    }
    
    playEntitySound(freq, volume) {
        try {
            const ctx = this.game.getAudioContext();
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = freq;
            osc.type = 'sine';
            gain.gain.setValueAtTime(volume, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.2);
        } catch (e) {}
    }
}
