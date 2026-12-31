(() => {
  const originalRender = window.render;
  let revealObserver = null;
  let scrollHandler = null;

  window.render = function () {
    if (typeof page !== 'undefined' && page === 'home') {
      document.getElementById('app').innerHTML = `
        <div id="scrollProgress" class="scroll-progress" aria-hidden="true"></div>
        <section class="front-hero reveal-hero" aria-label="Friends Bakery introduction">
          <div class="hero-copy">
            <p class="hero-kicker hero-sequence">Premium bakery</p>
            <h1 class="hero-sequence">Friends <span>Bakery</span></h1>
            <h2 class="hero-sequence">Sales Analytics</h2>
            <div class="hero-divider hero-sequence"></div>
            <p class="hero-tagline hero-sequence">Fresh • Tasty • Trusted</p>
          </div>
          <div class="hero-media">
            <img src="images/bakery-celebration.jpg?v=645e09f" alt="Friends Bakery chocolate celebration cake" width="1600" height="900" fetchpriority="high" decoding="async">
          </div>
        </section>

        <div class="hero-actions hero-sequence">
          <button class="gold-glow" onclick="show('dashboard')">Open Dashboard</button>
          <button class="gold-outline" onclick="show('add-sale')">Add Today's Sale</button>
          <button class="gold-outline" onclick="show('pricing')">Pricing ₹299+</button>
        </div>

        <section class="contact-strip reveal reveal-up" aria-label="Contact Friends Bakery">
          <a class="call" href="tel:+919951846722">📞 Call: 9951846722</a>
          <a class="whatsapp" href="https://wa.me/919951846722?text=${encodeURIComponent('Hi Friends Bakery, I want to order a cake')}" target="_blank" rel="noopener">💬 WhatsApp Order</a>
          <button onclick="show('pricing')">🏷️ See Pricing</button>
        </section>

        <section class="experience-section reveal-section">
          <div class="experience-copy reveal reveal-left">
            <p class="section-kicker">Crafted daily</p>
            <h2>Made fresh for every celebration</h2>
            <p>From rich chocolate cakes to everyday bakery favourites, every order is prepared with care, quality and a warm Friends Bakery welcome.</p>
          </div>
          <div class="experience-image reveal reveal-right parallax-media">
            <img src="images/bakery-celebration.jpg?v=645e09f" alt="Chocolate celebration cake beside Made fresh for every celebration" width="1600" height="900" loading="lazy" decoding="async">
          </div>
        </section>

        <section class="quality-section reveal-section">
          <div class="quality-copy reveal reveal-left">
            <p class="section-kicker">Our promise</p>
            <h2>Fresh taste. Trusted service.</h2>
            <p>Good ingredients, thoughtful preparation and reliable service for family moments, celebrations and everyday cravings.</p>
          </div>
          <div class="quality-image reveal reveal-right parallax-media">
            <img src="images/bakery-fresh.jpg?v=645e09f" alt="Fresh chocolate bakery cake" width="1600" height="900" loading="lazy" decoding="async">
          </div>
        </section>

        <section class="visit-section reveal reveal-up">
          <div>
            <p class="visit-label">Visit us</p>
            <h2>Friends Bakery</h2>
            <p>Kodavalur, Andhra Pradesh</p>
          </div>
          <div>
            <p>📞 <a href="tel:+919951846722">9951846722</a></p>
            <p>🕖 Open Daily: 7:00 AM - 10:00 PM</p>
          </div>
        </section>

        <footer class="site-footer reveal reveal-up">
          <div><h3>Friends Bakery</h3><p>Fresh • Tasty • Trusted</p></div>
          <div><p>📞 9951846722</p><p>Kodavalur, Andhra Pradesh</p></div>
          <div><p>Birthday cakes • Puffs • Bread • Biscuits • Sweets</p></div>
        </footer>`;

      setupFrontAnimations();
    } else {
      originalRender();
    }
  };

  function setupFrontAnimations() {
    revealObserver?.disconnect();
    revealObserver = null;
    if (scrollHandler) window.removeEventListener('scroll', scrollHandler);
    scrollHandler = null;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('.category-section, .promo-banner, #categories').forEach(element => element.remove());
    document.querySelectorAll('button, h2').forEach(element => {
      if (element.textContent.trim() === 'Shop Now' || element.textContent.trim() === 'Find your favourite') {
        element.closest('.category-section, .promo-banner')?.remove();
      }
    });

    if (!reduceMotion) {
      requestAnimationFrame(() => document.querySelector('.front-hero')?.classList.add('is-loaded'));

      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
      revealObserver = observer;

      document.querySelectorAll('.reveal').forEach(element => observer.observe(element));

      let ticking = false;
      const updateScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const progress = max > 0 ? window.scrollY / max : 0;
        const bar = document.getElementById('scrollProgress');
        if (bar) bar.style.transform = `scaleX(${Math.min(1, progress)})`;

        document.querySelectorAll('.parallax-media').forEach(media => {
          const rect = media.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < window.innerHeight) {
            const offset = (rect.top + rect.height / 2 - window.innerHeight / 2) * -0.025;
            const image = media.querySelector('img');
            if (image) image.style.transform = `scale(1.06) translateY(${offset}px)`;
          }
        });

        const topbar = document.querySelector('.topbar');
        topbar?.classList.toggle('scrolled', window.scrollY > 20);
        ticking = false;
      };

      scrollHandler = () => {
        if (!ticking) {
          window.requestAnimationFrame(updateScroll);
          ticking = true;
        }
      };
      window.addEventListener('scroll', scrollHandler, { passive: true });
      updateScroll();
    } else {
      document.querySelectorAll('.reveal').forEach(element => element.classList.add('is-visible'));
      document.querySelector('.front-hero')?.classList.add('is-loaded');
    }
  }

  window.render();
})();
