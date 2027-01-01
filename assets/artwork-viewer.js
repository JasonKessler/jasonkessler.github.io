(() => {
  const dialog = document.createElement('dialog');
  dialog.className = 'artwork-viewer';
  dialog.setAttribute('aria-label', 'Full-size artwork');
  dialog.innerHTML = `
    <div class="artwork-viewer-toolbar">
      <button type="button" data-actual-size aria-pressed="false">Actual size</button>
      <button type="button" data-close-viewer autofocus>Close</button>
    </div>
    <div class="artwork-viewer-canvas"><img alt=""></div>
  `;
  document.body.append(dialog);

  const image = dialog.querySelector('img');
  const canvas = dialog.querySelector('.artwork-viewer-canvas');
  const actualSize = dialog.querySelector('[data-actual-size]');
  let trigger;

  function setActualSize(enabled) {
    dialog.classList.toggle('actual-size', enabled);
    actualSize.setAttribute('aria-pressed', String(enabled));
    actualSize.textContent = enabled ? 'Fit to screen' : 'Actual size';
    canvas.scrollTop = 0;
    canvas.scrollLeft = 0;
  }

  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-artwork-zoom]');
    if (!opener || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const preview = opener.querySelector('img');
    if (!preview || !preview.getAttribute('src')) return;
    event.preventDefault();
    trigger = opener;
    image.alt = preview.alt;
    image.src = preview.currentSrc || preview.src;
    setActualSize(false);
    if (!dialog.open) dialog.showModal();
  });

  actualSize.addEventListener('click', () => setActualSize(!dialog.classList.contains('actual-size')));
  dialog.querySelector('[data-close-viewer]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => trigger?.focus({ preventScroll: true }));
})();
