/* ============================================
   张兆亿 · 虚拟现实 个人作品集
   Interactive Logic
   ============================================ */

(function () {
  'use strict';

  // =============================================
  // SPLASH SCREEN — Real Earth Texture
  // =============================================
  var splash = document.getElementById('splash');
  var splashDismissed = false;
  var splashContainer = document.getElementById('splashEarthContainer');

  var scene, camera, renderer, earth, stars, atmosphere;
  var isDragging = false;
  var prevMouse = { x: 0, y: 0 };
  var dragDistance = 0;
  var autoRotate = true;
  var earthGroup;
  var rotY = 0;
  var rotX = 0.35;
  var targetRotY = 0;
  var targetRotX = 0.35;
  var animId = null;

  // Multiple fallback texture URLs
  var TEXTURE_URLS = [
    'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
    'https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg'
  ];

  function createEarthWithTexture(texture) {
    if (earth) {
      earthGroup.remove(earth);
      if (earth.material) earth.material.dispose();
      if (earth.geometry) earth.geometry.dispose();
    }

    texture.colorSpace = THREE.SRGBColorSpace;
    var geom = new THREE.SphereGeometry(1.2, 72, 72);
    var mat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.82,
      metalness: 0.03
    });
    earth = new THREE.Mesh(geom, mat);
    earthGroup.add(earth);
  }

  function tryLoadTexture(urlIndex) {
    if (urlIndex >= TEXTURE_URLS.length) {
      // All URLs failed — use a simple but clean Earth-like sphere
      var geom = new THREE.SphereGeometry(1.2, 72, 72);
      var mat = new THREE.MeshStandardMaterial({
        color: 0x2266aa,
        roughness: 0.7,
        metalness: 0.05
      });
      earth = new THREE.Mesh(geom, mat);
      earthGroup.add(earth);
      return;
    }

    var loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      TEXTURE_URLS[urlIndex],
      function (texture) {
        // Success!
        createEarthWithTexture(texture);
      },
      undefined, // onProgress
      function () {
        // Failed — try next URL
        tryLoadTexture(urlIndex + 1);
      }
    );
  }

  function initSplashEarth() {
    var w = window.innerWidth;
    var h = window.innerHeight;

    // Scene
    scene = new THREE.Scene();

    // Camera
    camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 1000);
    camera.position.z = 4;

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    splashContainer.appendChild(renderer.domElement);

    // ---- Stars (varied sizes & brightness) ----
    var starsGeom = new THREE.BufferGeometry();
    var starsCount = 2000;
    var starsPositions = new Float32Array(starsCount * 3);
    var colors = new Float32Array(starsCount * 3);
    for (var i = 0; i < starsCount * 3; i += 3) {
      starsPositions[i] = (Math.random() - 0.5) * 40;
      starsPositions[i + 1] = (Math.random() - 0.5) * 40;
      starsPositions[i + 2] = -Math.random() * 20 - 3;

      // Slightly warm/cool variation in star color
      var brightness = 0.6 + Math.random() * 0.4;
      var tint = Math.random() * 0.15;
      colors[i] = brightness;
      colors[i + 1] = brightness;
      colors[i + 2] = brightness - tint;
    }
    starsGeom.setAttribute('position', new THREE.BufferAttribute(starsPositions, 3));
    starsGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    var starsMat = new THREE.PointsMaterial({
      size: 0.015,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true
    });
    stars = new THREE.Points(starsGeom, starsMat);
    scene.add(stars);

    // ---- Earth group ----
    earthGroup = new THREE.Group();
    earthGroup.rotation.x = rotX;
    earthGroup.rotation.y = rotY;
    scene.add(earthGroup);

    // ---- Load real Earth texture ----
    tryLoadTexture(0);

    // ---- Atmosphere (subtle blue rim) ----
    var atmoGeom = new THREE.SphereGeometry(1.215, 72, 72);
    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: [
        'varying vec3 vNormal;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
        '  vNormal = normalize(mat3(modelViewMatrix) * normal);',
        '  vViewDir = normalize(-mvPosition.xyz);',
        '  gl_Position = projectionMatrix * mvPosition;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vNormal;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  float fresnel = 1.0 - abs(dot(vViewDir, vNormal));',
        '  fresnel = pow(fresnel, 5.0);',
        '  float alpha = fresnel * 0.15;',
        '  gl_FragColor = vec4(0.35, 0.6, 0.9, alpha);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false
    });
    atmosphere = new THREE.Mesh(atmoGeom, atmoMat);
    earthGroup.add(atmosphere);

    // ---- Lighting ----
    var ambient = new THREE.AmbientLight(0x1a2a3a, 0.5);
    scene.add(ambient);

    var sunLight = new THREE.DirectionalLight(0xfffaf0, 3.5);
    sunLight.position.set(5, 1, 4);
    scene.add(sunLight);

    var fillLight = new THREE.DirectionalLight(0x334466, 0.35);
    fillLight.position.set(-3, -1, -3);
    scene.add(fillLight);

    // Start render loop
    animateEarth();
  }

  function animateEarth() {
    if (splashDismissed) return;
    animId = requestAnimationFrame(animateEarth);

    if (autoRotate) {
      targetRotY += 0.0015;
    }
    rotY += (targetRotY - rotY) * 0.08;
    rotX += (targetRotX - rotX) * 0.08;

    if (earthGroup) {
      earthGroup.rotation.y = rotY;
      earthGroup.rotation.x = rotX;
    }

    if (stars) {
      stars.rotation.y += 0.00008;
    }

    renderer.render(scene, camera);
  }

  function stopSplashEarth() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (renderer) {
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    }
  }

  function dismissSplash() {
    if (splashDismissed) return;
    splashDismissed = true;
    splash.classList.add('splash--hidden');
    stopSplashEarth();

    setTimeout(function () {
      if (splash && splash.parentNode) {
        splash.parentNode.removeChild(splash);
      }
    }, 900);
  }

  // =============================================
  // SPLASH INTERACTION
  // =============================================

  // Pointer down — start potential drag
  splash.addEventListener('pointerdown', function (e) {
    prevMouse.x = e.clientX;
    prevMouse.y = e.clientY;
    isDragging = true;
    dragDistance = 0;
    autoRotate = false;
    splash.setPointerCapture(e.pointerId);
  });

  // Pointer move — rotate earth
  splash.addEventListener('pointermove', function (e) {
    if (!isDragging) return;
    var dx = e.clientX - prevMouse.x;
    var dy = e.clientY - prevMouse.y;
    dragDistance += Math.sqrt(dx * dx + dy * dy);

    targetRotY += dx * 0.005;
    targetRotX += dy * 0.005;
    // Clamp vertical rotation
    targetRotX = Math.max(-1.2, Math.min(1.2, targetRotX));

    prevMouse.x = e.clientX;
    prevMouse.y = e.clientY;
  });

  // Pointer up — decide: click to enter, or resume auto-rotate
  splash.addEventListener('pointerup', function (e) {
    isDragging = false;
    autoRotate = true;

    // If barely moved, treat as click → enter
    if (dragDistance < 5) {
      dismissSplash();
    }
  });

  // Resize handler
  window.addEventListener('resize', function () {
    if (splashDismissed || !renderer) return;
    var w = window.innerWidth;
    var h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // Boot the 3D Earth
  initSplashEarth();

  // =============================================
  // CANVAS PARTICLE SYSTEM
  // =============================================
  const canvas = document.getElementById('particleCanvas');
  const ctx = canvas.getContext('2d');

  let mouseX = null;
  let mouseY = null;
  let mouseActive = false;
  let particles = [];
  let animationId = null;
  const MOUSE_RADIUS = 120;
  const CONNECTION_DIST = 150;
  const PARTICLE_COLOR = '45, 212, 191'; // accent color as RGB

  function getParticleCount() {
    const w = window.innerWidth;
    if (w <= 640) return 50;
    if (w <= 1024) return 80;
    return 100;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
  }

  function createParticles() {
    particles = [];
    const count = getParticleCount();
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        radius: Math.random() * 2 + 1,
        opacity: Math.random() * 0.4 + 0.15
      });
    }
  }

  function updateParticles() {
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      // Move
      p.x += p.vx;
      p.y += p.vy;

      // Wrap around edges
      if (p.x < -50) p.x = w + 50;
      if (p.x > w + 50) p.x = -50;
      if (p.y < -50) p.y = h + 50;
      if (p.y > h + 50) p.y = -50;

      // Mouse repulsion
      if (mouseActive && mouseX !== null && mouseY !== null) {
        const dx = p.x - mouseX;
        const dy = p.y - mouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < MOUSE_RADIUS) {
          const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS;
          const angle = Math.atan2(dy, dx);
          p.x += Math.cos(angle) * force * 2;
          p.y += Math.sin(angle) * force * 2;
        }
      }
    }
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < CONNECTION_DIST) {
          const opacity = (1 - dist / CONNECTION_DIST) * 0.15;
          ctx.strokeStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${p.opacity})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function animate() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    if (!document.hidden) {
      updateParticles();
      drawConnections();
      drawParticles();
    }

    animationId = requestAnimationFrame(animate);
  }

  function initCanvas() {
    resizeCanvas();
    createParticles();

    if (animationId) {
      cancelAnimationFrame(animationId);
    }
    animate();
  }

  // Mouse events (only on hero section)
  const hero = document.getElementById('home');

  hero.addEventListener('mousemove', function (e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
    mouseActive = true;
  });

  hero.addEventListener('mouseleave', function () {
    mouseActive = false;
  });

  // Pause particles when invisible
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      mouseActive = false;
    }
  });

  // Resize handler
  let resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resizeCanvas();
      createParticles();
    }, 250);
  });

  // Init
  initCanvas();

  // =============================================
  // NAVIGATION
  // =============================================
  const navbar = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  const navLinks = document.querySelectorAll('.nav-link');
  const mobileLinks = document.querySelectorAll('.mobile-link');

  // Navbar scroll state
  function updateNavState() {
    if (window.scrollY > 50) {
      navbar.classList.add('navbar--scrolled');
    } else {
      navbar.classList.remove('navbar--scrolled');
    }
  }

  // Throttled scroll handler
  let scrollTicking = false;
  window.addEventListener('scroll', function () {
    if (!scrollTicking) {
      requestAnimationFrame(function () {
        updateNavState();
        scrollTicking = false;
      });
      scrollTicking = true;
    }
  });

  // Initial nav state
  updateNavState();

  // Smooth scroll for nav links
  function smoothScrollTo(targetId) {
    const target = document.getElementById(targetId);
    if (!target) return;

    const navHeight = navbar.offsetHeight;
    const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight;

    window.scrollTo({
      top: targetPosition,
      behavior: 'smooth'
    });
  }

  // Desktop nav clicks
  navLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      const sectionId = this.getAttribute('data-section');
      smoothScrollTo(sectionId);

      // Close mobile menu if open
      if (document.body.classList.contains('nav-open')) {
        closeMobileMenu();
      }
    });
  });

  // Handle all internal anchor links (hero CTA, etc.)
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    // Skip nav-link and mobile-link (already handled above)
    if (anchor.classList.contains('nav-link') || anchor.classList.contains('mobile-link')) {
      return;
    }
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const sectionId = this.getAttribute('href').replace('#', '');
      smoothScrollTo(sectionId);

      if (document.body.classList.contains('nav-open')) {
        closeMobileMenu();
      }
    });
  });

  // Mobile nav clicks
  mobileLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      const href = this.getAttribute('href');
      const sectionId = href.replace('#', '');
      closeMobileMenu();
      // Small delay so menu close anim starts before scroll
      setTimeout(function () {
        smoothScrollTo(sectionId);
      }, 150);
    });
  });

  // Mobile menu toggle
  function openMobileMenu() {
    document.body.classList.add('nav-open');
    mobileMenu.setAttribute('aria-hidden', 'false');
    hamburger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileMenu() {
    document.body.classList.remove('nav-open');
    mobileMenu.setAttribute('aria-hidden', 'true');
    hamburger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  hamburger.addEventListener('click', function () {
    if (document.body.classList.contains('nav-open')) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  });

  // =============================================
  // ACTIVE SECTION TRACKING
  // =============================================
  const sections = document.querySelectorAll('section[id]');
  const sectionIds = [];

  sections.forEach(function (section) {
    sectionIds.push(section.id);
  });

  const sectionObserver = new IntersectionObserver(
    function (entries) {
      // Find the section with the highest intersection ratio
      let maxRatio = 0;
      let activeSection = null;

      entries.forEach(function (entry) {
        if (entry.intersectionRatio > maxRatio) {
          maxRatio = entry.intersectionRatio;
          activeSection = entry.target.id;
        }
      });

      if (activeSection) {
        navLinks.forEach(function (link) {
          if (link.getAttribute('data-section') === activeSection) {
            link.classList.add('active');
          } else {
            link.classList.remove('active');
          }
        });
      }
    },
    {
      threshold: [0.15, 0.3, 0.5]
    }
  );

  sections.forEach(function (section) {
    sectionObserver.observe(section);
  });

  // =============================================
  // SCROLL REVEAL
  // =============================================
  const revealElements = document.querySelectorAll('.reveal');

  const revealObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          // Once revealed, stop observing
          revealObserver.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.15,
      rootMargin: '0px 0px -50px 0px'
    }
  );

  revealElements.forEach(function (el) {
    revealObserver.observe(el);
  });

  // =============================================
  // COUNTER ANIMATION
  // =============================================
  const statNumbers = document.querySelectorAll('.stat-number[data-target]');
  let countersAnimated = false;

  const counterObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !countersAnimated) {
          countersAnimated = true;
          animateCounters();
          counterObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );

  // Observe the first stat item's parent
  const statsRow = document.querySelector('.stats-row');
  if (statsRow) {
    counterObserver.observe(statsRow);
  }

  function animateCounters() {
    const duration = 1500; // ms
    const startTime = performance.now();

    // Store targets
    const targets = [];
    statNumbers.forEach(function (el) {
      targets.push({
        el: el,
        target: parseInt(el.getAttribute('data-target'), 10)
      });
    });

    function easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    }

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easedProgress = easeOutCubic(progress);

      targets.forEach(function (item) {
        const currentValue = Math.round(item.target * easedProgress);
        item.el.textContent = currentValue;
      });

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }

    requestAnimationFrame(update);
  }

  // =============================================
  // INITIAL STATE
  // =============================================
  // Set initial nav state
  updateNavState();

})();
