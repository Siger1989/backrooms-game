// ============================================================
// 后室 Level 0 — 理智值系统
// 理智值取代血量，0-100，阈值效果
// ============================================================
import * as THREE from 'three';

export class SanitySystem {
    constructor(game) {
        this.game = game;
        this.sanity = 100;
        this.maxSanity = 100;
        this.decayRate = 0;
        this.recoveryRate = 0;
        
        // 阈值效果
        this.shakeTimer = 0;
        this.hallucinationTimer = 0;
        this.audioDistortLevel = 0;
        
        // 昏厥
        this.isFainting = false;
        this.faintTimer = 0;
        this.respawnPoint = null;
    }
    
    init() {
        this.respawnPoint = this.game.levelData.spawnPoint.clone();
    }
    
    update(delta) {
        if (this.isFainting) {
            this.updateFaint(delta);
            return;
        }
        
        // 计算理智衰减/恢复
        this.decayRate = 0;
        this.recoveryRate = 0;
        
        const player = this.game.playerController;
        const pos = player.position;
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;
        const gx = Math.floor(pos.x / ts);
        const gz = Math.floor(pos.z / ts);
        
        // 检查当前格子
        if (gx >= 0 && gx < levelGen.gridSize && gz >= 0 && gz < levelGen.gridSize) {
            const tile = levelGen.grid[gz][gx];
            
            // 安全区恢复
            if (tile.isSafe) {
                this.recoveryRate += 3.0;
            }
            
            // 黑暗区域衰减
            if (tile.lightState === 'off') {
                this.decayRate += 1.0;
            }
            
            // 死胡同微弱不安
            if (tile.type === 6) { // DEAD_END
                this.decayRate += 0.3;
            }
        }
        
        // 实体影响
        const entities = this.game.entitySystem;
        if (entities) {
            // 巡逻者追逐
            if (entities.patroller?.state === 'CHASE') {
                this.decayRate += 8.0;
            }
            // 注视者注视
            if (entities.watcher?.isWatching) {
                this.decayRate += this.sanity < 20 ? 10.0 : 5.0;
            }
            // 回声
            if (entities.echo?.isActive) {
                this.decayRate += 0.5;
            }
        }
        
        // 体力低时理智衰减 ×1.2
        if (player.stamina < 20) {
            this.decayRate *= 1.2;
        }
        
        // 应用
        this.sanity -= this.decayRate * delta;
        this.sanity += this.recoveryRate * delta;
        this.sanity = Math.max(0, Math.min(this.maxSanity, this.sanity));
        
        // 阈值效果
        this.updateThresholdEffects(delta);
        
        // 昏厥检查
        if (this.sanity <= 0) {
            this.triggerFaint();
        }
    }
    
    updateThresholdEffects(delta) {
        const overlay = document.getElementById('sanity-overlay');
        const vignette = document.getElementById('vignette');
        
        if (this.sanity >= 80) {
            // 正常
            overlay.style.background = 'transparent';
            overlay.style.opacity = '0';
            vignette.style.background = 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.6) 100%)';
        } else if (this.sanity >= 60) {
            // 轻微不安：偶尔屏幕微颤
            overlay.style.background = 'transparent';
            vignette.style.background = 'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.7) 100%)';
            this.shakeTimer += delta;
            if (this.shakeTimer > 15 + Math.random() * 15) {
                this.shakeTimer = 0;
                this.screenShake(0.3);
            }
        } else if (this.sanity >= 40) {
            // 焦虑：暗角加深，灯闪更频
            overlay.style.background = 'rgba(196,167,71,0.03)';
            overlay.style.opacity = '1';
            vignette.style.background = 'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.8) 100%)';
            this.shakeTimer += delta;
            if (this.shakeTimer > 8 + Math.random() * 8) {
                this.shakeTimer = 0;
                this.screenShake(0.5);
            }
        } else if (this.sanity >= 20) {
            // 恐慌：听觉幻觉，持续微颤
            overlay.style.background = 'rgba(158,131,50,0.06)';
            overlay.style.opacity = '1';
            vignette.style.background = 'radial-gradient(ellipse at center, transparent 20%, rgba(0,0,0,0.85) 100%)';
            this.shakeTimer += delta;
            if (this.shakeTimer > 4) {
                this.shakeTimer = 0;
                this.screenShake(0.8);
            }
            // 听觉幻觉
            this.hallucinationTimer += delta;
            if (this.hallucinationTimer > 10 + Math.random() * 10) {
                this.hallucinationTimer = 0;
                this.playHallucination();
            }
        } else {
            // 崩溃边缘：视觉幻觉，色彩饱和度下降
            overlay.style.background = 'rgba(74,63,50,0.1)';
            overlay.style.opacity = '1';
            vignette.style.background = 'radial-gradient(ellipse at center, transparent 10%, rgba(0,0,0,0.9) 100%)';
            this.screenShake(0.3); // 持续微颤
        }
        
        // 雾密度随理智变化
        if (this.game.scene.fog) {
            const baseDensity = 0.015;
            const sanityFactor = 1 - (this.sanity / 100) * 0.3;
            this.game.scene.fog.density = baseDensity * sanityFactor + (this.sanity < 20 ? 0.01 : 0);
        }
    }
    
    screenShake(intensity) {
        const canvas = document.getElementById('game-canvas');
        const x = (Math.random() - 0.5) * intensity * 4;
        const y = (Math.random() - 0.5) * intensity * 4;
        canvas.style.transform = `translate(${x}px, ${y}px)`;
        setTimeout(() => { canvas.style.transform = ''; }, 100);
    }
    
    playHallucination() {
        try {
        // 播放不存在的脚步声
        try {
            const ctx = this.game.getAudioContext();
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = 60 + Math.random() * 30;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.03, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.3);
        } catch (e) {}
    }
    
    triggerFaint() {
        this.isFainting = true;
        this.faintTimer = 0;
        
        // 找最近安全区
        const player = this.game.playerController;
        let nearestSafe = null;
        let nearestDist = Infinity;
        
        for (const zone of this.game.levelData.safeZones) {
            const ts = this.game.levelGenerator.tileSize;
            const worldPos = new THREE.Vector3(zone.x * ts + ts / 2, 0, zone.z * ts + ts / 2);
            const dist = player.position.distanceTo(worldPos);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestSafe = worldPos;
            }
        }
        
        this.respawnPoint = nearestSafe || this.game.levelData.spawnPoint.clone();
        
        // 渐黑效果
        const faintOverlay = document.getElementById('faint-overlay');
        faintOverlay.style.opacity = '1';
    }
    
    updateFaint(delta) {
        this.faintTimer += delta;
        
        if (this.faintTimer >= 3) {
            // 传送到安全区
            this.game.playerController.position.copy(this.respawnPoint);
            this.game.playerController.playerMesh.position.x = this.respawnPoint.x;
            this.game.playerController.playerMesh.position.z = this.respawnPoint.z;
            
            // 恢复理智到30
            this.sanity = 30;
            this.isFainting = false;
            
            // 渐亮
            const faintOverlay = document.getElementById('faint-overlay');
            faintOverlay.style.opacity = '0';
        }
    }
}
