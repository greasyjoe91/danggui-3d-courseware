/**
 * 主逻辑：导航、进度条、滚动动画、锚点
 */

(function () {
  const nav = document.getElementById('mainNav');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  const progressBar = document.getElementById('progressBar');
  const sections = document.querySelectorAll('.section, .hero');

  // 移动端导航切换
  navToggle?.addEventListener('click', () => {
    navLinks.classList.toggle('open');
    navToggle.textContent = navLinks.classList.contains('open') ? '✕' : '☰';
  });

  // 点击导航链接后关闭移动端菜单
  navLinks?.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      navToggle.textContent = '☰';
    });
  });

  // 滚动事件：导航阴影 + 进度条 + 导航高亮 + 淡入动画
  function onScroll() {
    const scrollY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (scrollY / docHeight) * 100 : 0;

    // 进度条
    progressBar.style.width = `${progress}%`;

    // 导航阴影与教学声明占位
    if (scrollY > 40) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }

    // 导航高亮
    let currentSection = '';
    sections.forEach(section => {
      const top = section.offsetTop - 100;
      const height = section.offsetHeight;
      if (scrollY >= top && scrollY < top + height) {
        currentSection = section.getAttribute('id');
      }
    });

    navLinks?.querySelectorAll('a').forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${currentSection}`) {
        link.classList.add('active');
      }
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 滚动淡入动画
  const fadeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        fadeObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  });

  // 为标题、卡片、来源卡片添加淡入
  document.querySelectorAll('.section-title, .intro-card, .feature-card, .source-card, .spec-card, .warn-card, .observe-steps, .slice-box, .video-placeholder, .quiz-app').forEach(el => {
    el.classList.add('fade-in');
    fadeObserver.observe(el);
  });
})();
