// Interactive graph-theory canvas background (shared by index.html and 404.html).
// Drifting vertices connect when close; edges also reach toward the mouse pointer.
(function() {
    const canvas = document.getElementById('graph-network-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = window.devicePixelRatio || 1;
    let nodes = [];
    // Matches the root font-size scaling applied on very large displays (1 up to 2048px wide screens, then growing smoothly)
    let scale = 1;
    const mouse = { x: null, y: null, maxDist: 160 };

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = window.devicePixelRatio || 1;
        scale = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
        mouse.maxDist = 160 * scale;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        initNodes();
    }

    function initNodes() {
        // Adaptive node count based on screen width; larger-than-1080p screens keep the same node density (capped)
        const baseCount = width < 640 ? 24 : (width < 1024 ? 40 : 55);
        const count = Math.max(baseCount, Math.min(150, Math.round(width * height / (37700 * scale * scale))));
        nodes = [];
        for (let i = 0; i < count; i++) {
            nodes.push({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.35 * scale,
                vy: (Math.random() - 0.5) * 0.35 * scale,
                radius: (Math.random() * 1.4 + 1.8) * scale,
                pulse: Math.random() * Math.PI * 2,
                pulseSpeed: 0.015 + Math.random() * 0.02
            });
        }
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 100);
    });

    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
        mouse.x = null;
        mouse.y = null;
    });

    let darkMix = document.documentElement.classList.contains('dark') ? 1 : 0;
    let lastFrameTime = 0;

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function render(now) {
        ctx.clearRect(0, 0, width, height);

        const targetDark = document.documentElement.classList.contains('dark') ? 1 : 0;
        const dt = lastFrameTime ? Math.min(50, now - lastFrameTime) : 16;
        lastFrameTime = now;
        if (darkMix !== targetDark) {
            const step = dt / 300;
            darkMix = targetDark > darkMix ? Math.min(1, darkMix + step) : Math.max(0, darkMix - step);
        }

        // Color configuration: smoothly interpolates with eased 300ms curve matching CSS theme transitions
        const t = darkMix * darkMix * (3 - 2 * darkMix);
        const edgeStroke = t === 0 ? 'rgb(15, 118, 110)' : t === 1 ? 'rgb(45, 212, 191)' :
            `rgb(${Math.round(lerp(15, 45, t))}, ${Math.round(lerp(118, 212, t))}, ${Math.round(lerp(110, 191, t))})`;
        const nodeFill = t === 0 ? 'rgba(13, 148, 136, 0.45)' : t === 1 ? 'rgba(45, 212, 191, 0.65)' :
            `rgba(${Math.round(lerp(13, 45, t))}, ${Math.round(lerp(148, 212, t))}, ${Math.round(lerp(136, 191, t))}, ${lerp(0.45, 0.65, t).toFixed(3)})`;
        const nodeHalo = t === 0 ? 'rgba(13, 148, 136, 0.12)' : t === 1 ? 'rgba(45, 212, 191, 0.18)' :
            `rgba(${Math.round(lerp(13, 45, t))}, ${Math.round(lerp(148, 212, t))}, ${Math.round(lerp(136, 191, t))}, ${lerp(0.12, 0.18, t).toFixed(3)})`;
        const mouseEdgeStroke = t === 0 ? 'rgb(14, 165, 233)' : t === 1 ? 'rgb(56, 189, 248)' :
            `rgb(${Math.round(lerp(14, 56, t))}, ${Math.round(lerp(165, 189, t))}, ${Math.round(lerp(233, 248, t))})`;

        const maxDist = (width < 640 ? 100 : 135) * scale;
        const maxDistSq = maxDist * maxDist;
        const mouseMaxDistSq = mouse.maxDist * mouse.maxDist;
        const edgeAlpha = lerp(0.15, 0.22, t);
        const mouseEdgeAlpha = lerp(0.25, 0.35, t);
        const hasMouse = mouse.x !== null && mouse.y !== null;

        // 1. Update node positions & draw inter-node edges
        // (edge opacity is applied via globalAlpha so the stroke colour string is not rebuilt per edge)
        for (let i = 0; i < nodes.length; i++) {
            const n1 = nodes[i];

            n1.x += n1.vx;
            n1.y += n1.vy;
            n1.pulse += n1.pulseSpeed;

            // Bounce softly within window boundaries
            if (n1.x <= 0) { n1.x = 0; n1.vx *= -1; }
            else if (n1.x >= width) { n1.x = width; n1.vx *= -1; }
            if (n1.y <= 0) { n1.y = 0; n1.vy *= -1; }
            else if (n1.y >= height) { n1.y = height; n1.vy *= -1; }

            // Inter-node connections
            ctx.strokeStyle = edgeStroke;
            ctx.lineWidth = 0.85;
            for (let j = i + 1; j < nodes.length; j++) {
                const n2 = nodes[j];
                const dx = n1.x - n2.x;
                const dy = n1.y - n2.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < maxDistSq) {
                    ctx.globalAlpha = (1 - Math.sqrt(distSq) / maxDist) * edgeAlpha;
                    ctx.beginPath();
                    ctx.moveTo(n1.x, n1.y);
                    ctx.lineTo(n2.x, n2.y);
                    ctx.stroke();
                }
            }

            // Mouse proximity connections (interactive graph exploratory effect)
            if (hasMouse) {
                const mdx = n1.x - mouse.x;
                const mdy = n1.y - mouse.y;
                const mdistSq = mdx * mdx + mdy * mdy;

                if (mdistSq < mouseMaxDistSq) {
                    ctx.globalAlpha = (1 - Math.sqrt(mdistSq) / mouse.maxDist) * mouseEdgeAlpha;
                    ctx.strokeStyle = mouseEdgeStroke;
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.moveTo(n1.x, n1.y);
                    ctx.lineTo(mouse.x, mouse.y);
                    ctx.stroke();
                }
            }
        }
        ctx.globalAlpha = 1;

        // 2. Draw graph vertices (nodes)
        for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            const r = n.radius + Math.sin(n.pulse) * 0.45;

            // Subtle vertex halo
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 2.5 * scale, 0, Math.PI * 2);
            ctx.fillStyle = nodeHalo;
            ctx.fill();

            // Vertex core
            ctx.beginPath();
            ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
            ctx.fillStyle = nodeFill;
            ctx.fill();
        }

        requestAnimationFrame(render);
    }

    resize();
    requestAnimationFrame(render);
})();
