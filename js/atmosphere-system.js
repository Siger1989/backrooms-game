// ============================================================
// 后室 Level 0 — 氛围系统
// 荧光灯闪烁 + 雾效 + 环境音
// ============================================================

export class AtmosphereSystem {
    constructor(game) {
        this.game = game;
        this.ambientTimer = 0;
        this.dripTimer = 0;
        this.humOscillator = null;
        this.humGain = null;
        this.audioCtx = null;
    }
    
    init() {
        this.startAmbientHum();
    }
    
    update(delta) {
        // 荧光灯闪烁
        this.updateFlickering(delta);
        
        // 环境音事件
        this.ambientTimer += delta;
        this.dripTimer += delta;
        
        // 随机水滴声
        if (this.dripTimer > 5 + Math.random() * 10) {
            this.dripTimer = 0;
            this.playDrip();
        }
        
        // 随机远处电流声
        if (this.ambientTimer > 15 + Math.random() * 20) {
            this.ambientTimer = 0;
            this.playDistantHum();
        }
    }
    
    updateFlickering(delta) {
        const lights = this.game.levelGenerator.lights;
        
        for (const lightData of lights) {
            if (lightData.state === 'flicker') {
                lightData.flickerTimer += delta;
                
                // 不规则闪烁模式
                const t = lightData.flickerTimer;
                const flicker = Math.sin(t * 15) * Math.sin(t * 7.3) * Math.sin(t * 23.1);
                
                if (flicker < -0.3) {
                    // 灯灭
                    lightData.light.intensity = 0;
                    lightData.mesh.material = this.game.levelGenerator.materials.fluorescentOff;
                } else {
                    // 灯亮（强度波动）
                    lightData.light.intensity = lightData.baseIntensity * (0.5 + flicker * 0.5);
                    lightData.mesh.material = this.game.levelGenerator.materials.fluorescentOn;
                    lightData.mesh.material.emissiveIntensity = 1.0 + flicker * 0.5;
                }
            }
        }
    }
    
    startAmbientHum() {
        try {
            this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            
            // 荧光灯嗡嗡声
            this.humOscillator = this.audioCtx.createOscillator();
            this.humGain = this.audioCtx.createGain();
            
            const filter = this.audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 200;
            
            this.humOscillator.connect(filter);
            filter.connect(this.humGain);
            this.humGain.connect(this.audioCtx.destination);
            
            this.humOscillator.frequency.value = 120; // 60Hz 二次谐波
            this.humOscillator.type = 'sawtooth';
            this.humGain.gain.value = 0.015;
            
            this.humOscillator.start();
        } catch (e) {}
    }
    
    playDrip() {
        if (!this.audioCtx) return;
        try {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.frequency.value = 800 + Math.random() * 400;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.02, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.1);
            osc.start(this.audioCtx.currentTime);
            osc.stop(this.audioCtx.currentTime + 0.1);
        } catch (e) {}
    }
    
    playDistantHum() {
        if (!this.audioCtx) return;
        try {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            const filter = this.audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 150;
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.audioCtx.destination);
            
            osc.frequency.value = 50 + Math.random() * 30;
            osc.type = 'sawtooth';
            gain.gain.setValueAtTime(0.01, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 2);
            osc.start(this.audioCtx.currentTime);
            osc.stop(this.audioCtx.currentTime + 2);
        } catch (e) {}
    }
}
