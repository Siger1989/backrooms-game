// ============================================================
// 后室 Level 0 — 叙事系统
// 环境叙事节拍 + 笔记本
// ============================================================

export class NarrativeSystem {
    constructor(game) {
        this.game = game;
        this.discoveredBeats = new Set();
        this.notes = [];
        this.beatTimers = {};
    }
    
    init() {
        // 叙事节拍自动触发（基于位置和时间）
        this.beatTimers = {
            'beat_2': { triggered: false, minTime: 60 } // 1分钟后触发"第一次重复"
        };
    }
    
    update(delta) {
        // 检查自动触发的叙事节拍
        this.checkAutoBeats();
    }
    
    checkAutoBeats() {
        const gameTime = this.game.entitySystem?.gameTime || 0;
        
        // 节拍2：第一次重复（1分钟后）
        if (!this.beatTimers['beat_2'].triggered && gameTime > this.beatTimers['beat_2'].minTime) {
            this.triggerBeat('beat_2');
            this.beatTimers['beat_2'].triggered = true;
        }
    }
    
    triggerBeat(beatId) {
        if (this.discoveredBeats.has(beatId)) return;
        this.discoveredBeats.add(beatId);
        
        switch (beatId) {
            case 'beat_2':
                // 第一次重复：走廊微妙重复感
                // 通过灯光短暂闪烁来暗示
                this.flashNearbyLights();
                this.addNote('beat_2', '你走过一段走廊，感觉刚才来过这里。墙纸的剥落位置不同，但走廊的结构一模一样。这个地方不遵循正常规则。');
                break;
        }
    }
    
    flashNearbyLights() {
        const lights = this.game.levelGenerator.lights;
        const playerPos = this.game.playerController.position;
        
        for (const lightData of lights) {
            const dist = Math.sqrt(
                (lightData.light.position.x - playerPos.x) ** 2 +
                (lightData.light.position.z - playerPos.z) ** 2
            );
            if (dist < 15) {
                // 短暂闪烁
                const origState = lightData.state;
                lightData.state = 'flicker';
                setTimeout(() => {
                    lightData.state = origState;
                    lightData.light.intensity = lightData.baseIntensity;
                }, 2000);
            }
        }
    }
    
    addNote(id, text) {
        if (this.notes.find(n => n.id === id)) return;
        
        this.notes.push({ id, text, time: Date.now() });
        this.updateNotebookUI();
    }
    
    updateNotebookUI() {
        const container = document.getElementById('notebook-entries');
        if (!container) return;
        
        container.innerHTML = '';
        for (const note of this.notes) {
            const entry = document.createElement('div');
            entry.className = 'note-entry';
            entry.textContent = note.text;
            container.appendChild(entry);
        }
    }
}
