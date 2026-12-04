// ============================================================
// 后室 Level 0 — 手机触控
// 虚拟摇杆 + 动作按钮
// ============================================================

export class MobileControls {
    constructor(game) {
        this.game = game;
        this.inputVector = { x: 0, y: 0 };
        this.isRunning = false;
        this.joystickActive = false;
        this.joystickStart = { x: 0, y: 0 };
    }
    
    init() {
        const ua = navigator.userAgent || '';
        const isMobile = navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        
        if (isMobile) {
            document.getElementById('joystick-area').style.display = 'block';
            document.getElementById('mobile-actions').style.display = 'flex';
            this.setupJoystick();
            this.setupButtons();
        }
    }
    
    setupJoystick() {
        const base = document.getElementById('joystick-base');
        const thumb = document.getElementById('joystick-thumb');
        const maxDist = 40;
        
        base.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.joystickActive = true;
            const touch = e.touches[0];
            const rect = base.getBoundingClientRect();
            this.joystickStart = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
            };
        });
        
        base.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (!this.joystickActive) return;
            
            const touch = e.touches[0];
            let dx = touch.clientX - this.joystickStart.x;
            let dy = touch.clientY - this.joystickStart.y;
            
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > maxDist) {
                dx = (dx / dist) * maxDist;
                dy = (dy / dist) * maxDist;
            }
            
            thumb.style.left = (40 + dx) + 'px';
            thumb.style.top = (40 + dy) + 'px';
            
            this.inputVector.x = dx / maxDist;
            this.inputVector.y = -dy / maxDist; // Y反转
        });
        
        const endTouch = () => {
            this.joystickActive = false;
            this.inputVector = { x: 0, y: 0 };
            thumb.style.left = '40px';
            thumb.style.top = '40px';
        };
        
        base.addEventListener('touchend', endTouch);
        base.addEventListener('touchcancel', endTouch);
    }
    
    setupButtons() {
        // 奔跑按钮
        const runBtn = document.getElementById('btn-run');
        runBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.isRunning = true;
            runBtn.style.background = 'rgba(196,167,71,0.5)';
        });
        runBtn.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.isRunning = false;
            runBtn.style.background = 'rgba(196,167,71,0.2)';
        });
        
        // 交互按钮
        const interactBtn = document.getElementById('btn-interact');
        interactBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const interactable = this.game.interactionSystem.currentInteractable;
            if (interactable) {
                this.game.interactionSystem.interact(interactable);
            }
        });
        
        // 手电筒按钮
        const flashlightBtn = document.getElementById('btn-flashlight');
        flashlightBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.game.playerController.toggleFlashlight();
        });
    }
}
