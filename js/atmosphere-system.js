export class AtmosphereSystem {
    constructor(game) {
        this.game = game;
        this.ambientTimer = 0;
        this.dripTimer = 0;
        this.lightRefreshTimer = 0;
        this.humOscillator = null;
        this.humGain = null;
    }

    init() {
        this.refreshActiveLights();
        this.startAmbientHum();
    }

    update(delta) {
        this.lightRefreshTimer += delta;
        if (this.lightRefreshTimer >= 0.12) {
            this.lightRefreshTimer = 0;
            this.refreshActiveLights();
        }

        this.updateFlickering(delta);

        this.ambientTimer += delta;
        this.dripTimer += delta;

        if (this.dripTimer > 5 + Math.random() * 10) {
            this.dripTimer = 0;
            this.playDrip();
        }

        if (this.ambientTimer > 15 + Math.random() * 20) {
            this.ambientTimer = 0;
            this.playDistantHum();
        }
    }

    updateFlickering(delta) {
        const lights = this.game.levelGenerator.lights;

        for (const lightData of lights) {
            if (!lightData.isActive) continue;

            if (lightData.state === 'flicker') {
                lightData.flickerTimer += delta;
                const t = lightData.flickerTimer;
                const flicker = Math.sin(t * 15) * Math.sin(t * 7.3) * Math.sin(t * 23.1);

                if (flicker < -0.3) {
                    lightData.light.intensity = 0;
                    lightData.mesh.material = this.game.levelGenerator.materials.fluorescentOff;
                } else {
                    lightData.light.intensity = lightData.baseIntensity * (0.5 + flicker * 0.5);
                    lightData.mesh.material = this.game.levelGenerator.materials.fluorescentOn;
                    lightData.mesh.material.emissiveIntensity = 1.0 + flicker * 0.5;
                }
            } else {
                lightData.light.intensity = lightData.baseIntensity;
                lightData.mesh.material = this.game.levelGenerator.materials.fluorescentOn;
            }
        }
    }

    refreshActiveLights() {
        const lights = this.game.levelGenerator.lights;
        const player = this.game.playerController;
        if (!player?.playerMesh) return;

        const visibility = this.game.visibilitySystem;
        const { gx: playerGx, gz: playerGz } = this.game.worldToGrid(player.position.x, player.position.z);
        const activeRadiusSq = 25;

        for (const lightData of lights) {
            const dx = lightData.gx - playerGx;
            const dz = lightData.gz - playerGz;
            const isNearby = dx * dx + dz * dz <= activeRadiusSq;
            const isVisible = visibility ? visibility.isTileVisible(lightData.gx, lightData.gz) : isNearby;
            const shouldBeActive = isNearby && isVisible;

            lightData.isActive = shouldBeActive;
            lightData.light.visible = shouldBeActive;
            lightData.mesh.visible = isVisible;

            if (!shouldBeActive) {
                lightData.light.intensity = 0;
            }
        }
    }

    startAmbientHum() {
        try {
            const audioCtx = this.game.getAudioContext();
            if (!audioCtx || this.humOscillator) return;

            this.humOscillator = audioCtx.createOscillator();
            this.humGain = audioCtx.createGain();

            const filter = audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 200;

            this.humOscillator.connect(filter);
            filter.connect(this.humGain);
            this.humGain.connect(audioCtx.destination);

            this.humOscillator.frequency.value = 120;
            this.humOscillator.type = 'sawtooth';
            this.humGain.gain.value = 0.015;

            this.humOscillator.start();
        } catch (e) {}
    }

    playDrip() {
        const audioCtx = this.game.getAudioContext();
        if (!audioCtx) return;

        try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.frequency.value = 800 + Math.random() * 400;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
            osc.start(audioCtx.currentTime);
            osc.stop(audioCtx.currentTime + 0.1);
        } catch (e) {}
    }

    playDistantHum() {
        const audioCtx = this.game.getAudioContext();
        if (!audioCtx) return;

        try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 150;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(audioCtx.destination);

            osc.frequency.value = 50 + Math.random() * 30;
            osc.type = 'sawtooth';
            gain.gain.setValueAtTime(0.01, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 2);
            osc.start(audioCtx.currentTime);
            osc.stop(audioCtx.currentTime + 2);
        } catch (e) {}
    }
}
