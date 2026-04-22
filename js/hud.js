// ============================================================
// 后室 Level 0 — HUD 系统
// 理智条 + 体力条 + 电池 + 交互提示
// ============================================================

export class HUD {
    constructor(game) {
        this.game = game;
        this.sanityVisible = false;
        this.staminaVisible = false;
    }
    
    init() {
        this.sanityBar = document.getElementById('sanity-bar');
        this.staminaBar = document.getElementById('stamina-bar');
        this.sanityContainer = document.getElementById('sanity-container');
        this.staminaContainer = document.getElementById('stamina-container');
        this.batteryIcon = document.getElementById('battery-icon');
    }
    
    update(delta) {
        if (!this.sanityBar) return;
        
        const sanity = this.game.sanitySystem.sanity;
        const stamina = this.game.playerController.stamina;
        const battery = this.game.playerController.battery;
        const maxBattery = this.game.playerController.maxBattery;
        const hasFlashlight = this.game.playerController.hasFlashlight;
        
        // 理智条：理智 < 80 时渐显
        this.sanityBar.style.width = sanity + '%';
        if (sanity < 80) {
            this.sanityContainer.style.opacity = '1';
            // 理智低时条变色
            if (sanity < 20) this.sanityBar.style.background = '#8B0000';
            else if (sanity < 40) this.sanityBar.style.background = '#B8860B';
            else this.sanityBar.style.background = '#C4A747';
        } else {
            this.sanityContainer.style.opacity = '0';
        }
        
        // 体力条：奔跑时显示
        if (this.game.playerController.isRunning || stamina < 80) {
            this.staminaContainer.style.opacity = '1';
            this.staminaBar.style.width = stamina + '%';
            if (stamina < 20) this.staminaBar.style.background = '#8B4513';
            else this.staminaBar.style.background = '#6B8E6B';
        } else {
            this.staminaContainer.style.opacity = '0';
        }
        
        // 电池图标
        if (hasFlashlight) {
            this.batteryIcon.style.opacity = '1';
            const pct = Math.round((battery / maxBattery) * 100);
            this.batteryIcon.textContent = `🔦 ${pct}%`;
            if (pct < 20) this.batteryIcon.style.color = '#8B0000';
            else this.batteryIcon.style.color = '#FFF8E1';
        }
    }
    
    toggleNotebook() {
        const notebook = document.getElementById('notebook');
        if (notebook.style.display === 'block') {
            notebook.style.display = 'none';
        } else {
            notebook.style.display = 'block';
        }
    }
}
