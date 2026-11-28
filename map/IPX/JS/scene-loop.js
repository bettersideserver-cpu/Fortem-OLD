// Download only the selected scene; the browser handles playback and looping.
(() => {
    let cleanup = null;
    async function startScene() {
        if (document.hidden || cleanup) return;
        const img = document.getElementById('mainImage');
        const video = document.querySelector('video.scene-video');
        if (!img || !video?.dataset.video) return;
        const source = video.dataset.video;
        const report = state => document.dispatchEvent(new CustomEvent('scene:state', {
            detail: { state, source }
        }));
        const abort = new AbortController();
        let stopped = false, objectURL, observer, starting = false;
        const syncSize = () => {
            video.style.width = `${img.offsetWidth}px`;
            video.style.height = `${img.offsetHeight}px`;
        };
        const reveal = () => {
            if (!stopped && !video.paused && video.readyState >= 2) {
                video.classList.add('is-ready');
                video.style.opacity = '1';
                report('playing');
            }
        };
        const removeRetry = () => {
            document.removeEventListener('pointerdown', play);
            document.removeEventListener('keydown', play);
        };
        const stop = () => {
            if (stopped) return;
            stopped = true;
            abort.abort();
            removeRetry();
            observer?.disconnect();
            img.removeEventListener('load', syncSize);
            window.removeEventListener('resize', syncSize);
            video.removeEventListener('playing', reveal);
            video.removeEventListener('error', onError);
            video.pause();
            video.style.opacity = '0';
            video.classList.remove('is-ready');
            video.removeAttribute('src');
            video.load();
            if (objectURL) URL.revokeObjectURL(objectURL);
            cleanup = null;
        };
        function onError() {
            if (!stopped) report('error');
            stop();
        }
        async function play() {
            if (starting || stopped) return;
            starting = true;
            try {
                await video.play();
                if (!stopped) { reveal(); removeRetry(); }
            } catch (error) {
                if (!stopped && error.name === 'NotAllowedError') {
                    document.addEventListener('pointerdown', play);
                    document.addEventListener('keydown', play);
                } else if (!stopped) onError();
            } finally { starting = false; }
        }
        cleanup = stop;
        report('loading');
        video.loop = true;
        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.style.opacity = '0';
        video.style.transition = '';
        video.classList.remove('is-ready');
        video.addEventListener('playing', reveal);
        video.addEventListener('error', onError);
        img.addEventListener('load', syncSize);
        window.addEventListener('resize', syncSize);
        syncSize();
        if ('ResizeObserver' in window) {
            observer = new ResizeObserver(syncSize);
            observer.observe(img);
        }
        // The WebP is visible immediately. Upgrade it without blocking video loading.
        const full = img.getAttribute('data-full');
        if (full && img.getAttribute('src') !== full) {
            const hi = new Image();
            hi.decoding = 'async';
            hi.onload = () => {
                if (document.hidden) return;
                img.src = full;
                img.classList.add('is-loaded');
                const intro = document.querySelector('.explore-bg');
                if (intro) intro.style.backgroundImage = `url("${full}")`;
            };
            hi.src = full;
        }
        try {
            const response = await fetch(source, { signal: abort.signal });
            if (!response.ok) throw new Error('Video unavailable');
            const blob = await response.blob();
            if (stopped) return;
            objectURL = URL.createObjectURL(blob);
            video.src = objectURL;
            video.load();
            await play();
        } catch { if (!stopped) onError(); }
    }
    document.addEventListener('scene:select', event => {
        const video = document.querySelector('video.scene-video');
        if (!video || !event.detail?.source) return;
        cleanup?.();
        video.dataset.video = event.detail.source;
        void startScene();
    });
    window.addEventListener('DOMContentLoaded', startScene);
    window.addEventListener('pagehide', () => cleanup?.());
    window.addEventListener('pageshow', event => { if (event.persisted) void startScene(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) cleanup?.();
        else void startScene();
    });
})();
