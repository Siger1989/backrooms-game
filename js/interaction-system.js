// ============================================================
// 后室 Level 0 — 交互系统
// 门/墙纸/道具交互
// ============================================================
import * as THREE from 'three';

export class InteractionSystem {
    constructor(game) {
        this.game = game;
        this.currentInteractable = null;
        this.interactRange = 2.0;
    }
    
    init() {
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyE' && this.currentInteractable) {
                this.interact(this.currentInteractable);
            }
        });
    }
    
    update(delta) {
        const playerPos = this.game.playerController.position;
        const interactables = this.game.levelGenerator.interactables;
        
        // 找最近的交互对象
        let nearest = null;
        let nearestDist = Infinity;
        
        for (const obj of interactables) {
            if (!obj.interactText) continue;
            const dist = Math.sqrt(
                (playerPos.x - obj.x) ** 2 + (playerPos.z - obj.z) ** 2
            );
            if (dist < this.interactRange && dist < nearestDist) {
                nearest = obj;
                nearestDist = dist;
            }
        }
        
        // 更新提示
        const prompt = document.getElementById('interaction-prompt');
        if (nearest) {
            this.currentInteractable = nearest;
            prompt.textContent = nearest.interactText;
            prompt.style.opacity = '1';
        } else {
            this.currentInteractable = null;
            prompt.style.opacity = '0';
        }
        
        // 移动端交互按钮
        const interactBtn = document.getElementById('btn-interact');
        if (interactBtn) {
            interactBtn.style.opacity = nearest ? '1' : '0.3';
        }
    }
    
    interact(obj) {
        if (obj.discovered) return;
        
        obj.discovered = true;
        
        // 添加到笔记本
        if (obj.discoverText) {
            this.game.narrativeSystem.addNote(obj.id, obj.discoverText);
        }
        
        // 特殊交互效果
        switch (obj.id) {
            case 'narrative_6': // 维修间 — 获得手电筒
                this.game.playerController.hasFlashlight = true;
                this.game.playerController.battery = 300;
                document.getElementById('battery-icon').style.opacity = '1';
                break;
            case 'narrative_9': // 出口线索
                // 微弱气流粒子效果
                this.createAirflowEffect(obj.x, obj.z);
                break;
        }
    }
    
    createAirflowEffect(x, z) {
        // 灰尘被吸入地面的粒子效果
        const particleCount = 20;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = x + (Math.random() - 0.5) * 0.5;
            positions[i * 3 + 1] = Math.random() * 1.5;
            positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const material = new THREE.PointsMaterial({
            color: 0x6B5D4A,
            size: 0.03,
            transparent: true,
            opacity: 0.5
        });
        
        const particles = new THREE.Points(geometry, material);
        this.game.scene.add(particles);
        
        // 动画：粒子向下移动
        const animate = () => {
            const pos = particles.geometry.attributes.position;
            for (let i = 0; i < particleCount; i++) {
                pos.array[i * 3 + 1] -= 0.01;
                if (pos.array[i * 3 + 1] < 0) {
                    pos.array[i * 3 + 1] = 1.5;
                    pos.array[i * 3] = x + (Math.random() - 0.5) * 0.5;
                    pos.array[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
                }
            }
            pos.needsUpdate = true;
            requestAnimationFrame(animate);
        };
        animate();
    }
}
