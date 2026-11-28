(() => {
    const button = document.getElementById('futureVisionButton');
    const status = document.getElementById('futureVisionStatus');
    const video = document.querySelector('video.scene-video');
    if (!button || !video) return;
    const label = button.querySelector('.future-vision-label');
    button.addEventListener('click', () => {
        const selected = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(selected));
        label.textContent = selected ? 'Current View' : 'Future Vision';
        document.dispatchEvent(new CustomEvent('scene:select', {
            detail: { source: selected ? button.dataset.futureVideo : button.dataset.currentVideo }
        }));
    });
    document.addEventListener('scene:state', event => {
        if (event.detail.source !== video.dataset.video) return;
        const busy = event.detail.state === 'loading';
        button.setAttribute('aria-busy', String(busy));
        status.textContent = busy
            ? (button.getAttribute('aria-pressed') === 'true' ? 'Loading future visionâ€¦' : 'Loading current viewâ€¦')
            : event.detail.state === 'error' ? 'Unable to play this view. Please try again.' : '';
    });
})();
