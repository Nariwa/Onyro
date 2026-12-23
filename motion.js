(() => {
  if (!('IntersectionObserver' in window)) return;

  const standardMotion = matchMedia('(prefers-reduced-motion: no-preference)');
  const narrowScreen = matchMedia('(max-width: 767px)');
  let stop = () => {};

  for (const scene of document.querySelectorAll('.device-scene')) {
    const parts = scene.querySelectorAll('.slice, [data-caption="line"]');
    function highlight(index) {
      for (const part of parts) {
        part.classList.toggle('highlight', part.dataset.part === index);
      }
    }
    for (const target of scene.querySelectorAll('.layer-hit')) {
      target.addEventListener('pointerenter', () => highlight(target.dataset.part));
      target.addEventListener('pointerleave', () => highlight(null));
    }
    scene.addEventListener('transitionend', event => {
      if (event.propertyName === 'transform' && event.target.matches('.slice') &&
          scene.classList.contains('expanded')) {
        scene.classList.add('interactive');
      }
    });
  }

  function start() {
    stop();
    document.querySelectorAll('.device-scene').forEach(scene => {
      scene.classList.toggle('interactive', !standardMotion.matches);
    });
    if (!standardMotion.matches) return;
    const page = document.querySelector(narrowScreen.matches ? '.mobile' : '.desktop');
    const layers = page.querySelectorAll('[data-motion]');
    const sections = [...page.querySelectorAll('section')].slice(0, -1);
    const photos = [...page.querySelectorAll('.depth')];
    const designWidth = page.querySelector('svg').viewBox.baseVal.width;
    const images = photos.map(photo => photo.firstElementChild.getBBox());

    // Separate thresholds keep a moving layer from retriggering itself.
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const layer = entry.target;
        reveal.unobserve(layer);
        layer.classList.replace('waiting', 'entering');
        reset.observe(layer);
      }
    });
    const reset = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.boundingClientRect.top < innerHeight) continue;
        const layer = entry.target;
        reset.unobserve(layer);
        layer.classList.replace('entering', 'waiting');
        reveal.observe(layer);
      }
    }, { rootMargin: '0px 0px 120px' });
    for (const layer of layers) {
      layer.classList.add('waiting');
      reveal.observe(layer);
    }

    const scene = page.querySelector('.device-scene');
    const assembly = scene.querySelector('.assembly');
    const sky = page.querySelector('.sky');
    const dream = page.querySelector('.dream');
    const home = page.querySelector('section[id$="-home"]');
    const how = page.querySelector('section[id$="-how"]');
    page.classList.add('staged');

    function moveSky(event) {
      if (event.pointerType === 'touch') return;
      const rect = home.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      sky.style.transform = `translateY(${y * 86}px) rotate(${x * 5}deg)`;
      sky.style.opacity = 1 - Math.abs(x) * .14;
    }
    function clearSky() {
      sky.style.removeProperty('transform');
      sky.style.removeProperty('opacity');
    }
    home.addEventListener('pointermove', moveSky);
    home.addEventListener('pointerleave', clearSky);

    let frame = 0;
    function draw() {
      frame = 0;
      const height = innerHeight;
      const pageBounds = page.getBoundingClientRect();
      const unit = pageBounds.width / designWidth;
      const bounds = sections.map(section => section.getBoundingClientRect());
      const diagram = assembly.getBoundingClientRect();
      const visible = Math.min(height, diagram.bottom) - Math.max(0, diagram.top);
      if (visible >= .62 * Math.min(height, diagram.height)) {
        scene.classList.add('expanded');
      } else if (visible < -40) {
        scene.classList.remove('expanded', 'interactive');
      }

      const process = how.getBoundingClientRect();
      if (process.top < height && process.bottom > 0) {
        const progress = (height - process.top) / (height + process.height) - .5;
        dream.style.transform = `translate(${progress * 100}px, ${progress * 142}px) scale(${1 + progress * .36})`;
      }
      // Let the outgoing screen dissolve into the page colour at the top edge.
      sections.forEach((section, index) => {
        const { bottom, height: size } = bounds[index];
        const distance = Math.min(height, size) * .32;
        const leaving = bottom > 0 && bottom < distance;
        section.classList.toggle('departing', leaving);
        if (leaving) section.style.setProperty('--veil', (1 - bottom / distance) ** 2);
      });
      photos.forEach((photo, index) => {
        const image = images[index];
        const top = pageBounds.top + image.y * unit;
        const imageHeight = image.height * unit;
        if (top >= 0 || top + imageHeight <= 0) {
          if (photo.style.length) photo.style.removeProperty('--drift');
          return;
        }
        const drift = -top / imageHeight * (narrowScreen.matches ? 18 : 46);
        photo.style.setProperty('--drift', drift.toFixed(2) + 'px');
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    stop = () => {
      home.removeEventListener('pointermove', moveSky);
      home.removeEventListener('pointerleave', clearSky);
      clearSky();
      dream.style.removeProperty('transform');
      page.classList.remove('staged');
      scene.classList.remove('expanded', 'interactive');
      reveal.disconnect();
      reset.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      layers.forEach(layer => layer.classList.remove('waiting', 'entering'));
      photos.forEach(photo => photo.style.removeProperty('--drift'));
      sections.forEach(section => {
        section.classList.remove('departing');
        section.style.removeProperty('--veil');
      });
    };
  }
  standardMotion.addEventListener('change', start);
  narrowScreen.addEventListener('change', start);
  start();
})();
