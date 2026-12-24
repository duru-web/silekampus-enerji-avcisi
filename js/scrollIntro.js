/**
 * GSAP + ScrollTrigger "Elektrikler Kesiliyor" Giriş Hikâyesi
 */

export function initScrollIntro({ onStartGame } = {}) {
    const storySection = document.getElementById('story');
    const starsContainer = document.getElementById('story-stars');
    const ctaWrap = document.getElementById('story-cta-wrap');
    const startBtn = document.getElementById('btn-hero-start');
    const skipBtn = document.getElementById('story-skip-btn');

    if (!storySection) return;

    // Arka plan yıldızlarını oluştur
    if (starsContainer) {
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < 65; i += 1) {
            const star = document.createElement('span');
            star.className = 'story-star';
            const size = (Math.random() * 2.4 + 1).toFixed(1);
            star.style.width = `${size}px`;
            star.style.height = `${size}px`;
            star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
            star.style.top = `${(Math.random() * 68).toFixed(2)}%`;
            star.style.opacity = (Math.random() * 0.55 + 0.35).toFixed(2);
            fragment.appendChild(star);
        }
        starsContainer.appendChild(fragment);
    }

    const triggerStart = () => {
        const gameSection = document.getElementById('game-section');
        if (gameSection) {
            gameSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (typeof onStartGame === 'function') {
            setTimeout(() => onStartGame(), 420);
        }
    };

    if (startBtn) {
        startBtn.addEventListener('click', triggerStart);
    }

    if (skipBtn) {
        skipBtn.addEventListener('click', () => {
            const gameSection = document.getElementById('game-section');
            if (gameSection) {
                gameSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    }

    // GSAP yoksa güvenli geri dönüş
    if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
        if (ctaWrap) {
            ctaWrap.style.opacity = '1';
            ctaWrap.style.transform = 'none';
            ctaWrap.classList.add('is-ready');
        }
        return;
    }

    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);

    // Pencereleri soldan sağa sırala (elektrik kesintisi dalgası)
    const windows = Array.from(document.querySelectorAll('#story-windows .win')).sort((a, b) => {
        const colA = Number(a.getAttribute('data-col') || 0);
        const colB = Number(b.getAttribute('data-col') || 0);
        return colA - colB;
    });

    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: storySection,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1,
            onUpdate: (self) => {
                if (ctaWrap) {
                    if (self.progress >= 0.78) {
                        ctaWrap.classList.add('is-ready');
                    } else {
                        ctaWrap.classList.remove('is-ready');
                    }
                }
            }
        }
    });

    // 1. Gökyüzü fırtına siyah/lacivertine geçiş & yıldızların belirmesi
    tl.to('#story-sky-storm', { opacity: 1, duration: 2.2, ease: 'power1.inOut' }, 0)
        .to('#story-stars', { opacity: 0.95, duration: 1.8, ease: 'power1.out' }, 0.3)
        .to('#story-moon', { opacity: 0.38, scale: 0.92, duration: 2.2, ease: 'none' }, 0.2)
        .to('#story-glow', { opacity: 0.12, scale: 0.78, duration: 2.4, ease: 'power1.in' }, 0.4)
        .to('#story-scroll-hint', { opacity: 0, y: 12, duration: 0.45 }, 0.1);

    // 2. Pencere ışıkları soldan sağa dalga halinde tek tek sönsün
    tl.to(
        windows,
        {
            fill: '#18243e',
            opacity: 0.2,
            duration: 0.22,
            stagger: {
                each: 0.045,
                from: 'start'
            },
            ease: 'power2.inOut'
        },
        0.35
    );

    // 3. Hikâye metinleri sırayla aşağıdan yukarı fade-in / fade-out
    tl.fromTo(
        '#story-beat-1',
        { opacity: 0, y: 36 },
        { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
        0.18
    )
        .to('#story-beat-1', { opacity: 0, y: -28, duration: 0.45, ease: 'power2.in' }, 1.1)

        .fromTo(
            '#story-beat-2',
            { opacity: 0, y: 36 },
            { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
            1.35
        )
        .to('#story-beat-2', { opacity: 0, y: -28, duration: 0.45, ease: 'power2.in' }, 2.25)

        .fromTo(
            '#story-beat-3',
            { opacity: 0, y: 36 },
            { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
            2.5
        )
        .to('#story-beat-3', { opacity: 0, y: -26, duration: 0.4, ease: 'power2.in' }, 3.35);

    // 4. Finalde parlayan OYUNA BAŞLA butonu belirsin
    tl.fromTo(
        '#story-cta-wrap',
        { opacity: 0, y: 30, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'back.out(1.4)' },
        3.55
    );

    // Pencere yenilemesinde ScrollTrigger ölçülerini güncelle
    window.addEventListener('resize', () => {
        ScrollTrigger.refresh();
    });
}
