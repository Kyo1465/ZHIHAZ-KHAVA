/* ==========================================================================
   ZHIHAZ KHAVA — интерактивная логика сайта
   Чистый JavaScript без внешних библиотек и сетевых запросов.
   Все тексты в DOM вставляются через textContent / createElement (без innerHTML).
   ========================================================================== */
(function () {
  'use strict';

  document.documentElement.classList.add('js-loaded');

  var PHONE_WA = '77778830073';
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(pointer: fine)');

  function on(el, event, handler, options) {
    if (el) el.addEventListener(event, handler, options);
  }

  function buildWhatsAppUrl(message) {
    return 'https://wa.me/' + PHONE_WA + '?text=' + encodeURIComponent(message);
  }

  function createSvgIcon(symbolId, extraClass) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', extraClass ? 'ico ' + extraClass : 'ico');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + symbolId);
    svg.appendChild(use);
    return svg;
  }

  /* ------------------------------------------------------------------------
     1. График работы и живой статус (часовой пояс Астаны, UTC+5)
     Пн–Чт и Сб–Вс: 10:00–19:00; Пт — выходной (по данным карточки магазина).
     ------------------------------------------------------------------------ */
  var WORKING_DAYS = [1, 2, 3, 4, 6, 0]; // дни недели в порядке списка на сайте
  var DAY_NAMES_GEN = {
    1: 'понедельник',
    2: 'вторник',
    3: 'среду',
    4: 'четверг',
    5: 'пятницу',
    6: 'субботу',
    0: 'воскресенье'
  };
  var DAY_SHORT = {
    mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0
  };

  function getAstanaParts() {
    try {
      var fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Almaty',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      var parts = fmt.formatToParts(new Date());
      var out = {};
      for (var i = 0; i < parts.length; i++) {
        out[parts[i].type] = parts[i].value;
      }
      var dayIndex = DAY_SHORT[String(out.weekday || '').toLowerCase()];
      var hour = parseInt(out.hour, 10) % 24;
      var minute = parseInt(out.minute, 10);
      if (typeof dayIndex === 'number' && !isNaN(hour) && !isNaN(minute)) {
        return { day: dayIndex, minutes: hour * 60 + minute, hour: hour, minute: minute };
      }
    } catch (e) {
      // Резервный вариант, если Intl не знает часовой пояс
    }
    var fallback = new Date(Date.now() + 5 * 3600 * 1000);
    return {
      day: fallback.getUTCDay(),
      minutes: fallback.getUTCHours() * 60 + fallback.getUTCMinutes(),
      hour: fallback.getUTCHours(),
      minute: fallback.getUTCMinutes()
    };
  }

  function isWorkingDay(day) {
    return day !== 5;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function updateScheduleStatus() {
    var now = getAstanaParts();
    var openMinutes = 10 * 60;
    var closeMinutes = 19 * 60;
    var openToday = isWorkingDay(now.day);
    var isOpen = openToday && now.minutes >= openMinutes && now.minutes < closeMinutes;

    var label = '';
    if (isOpen) {
      label = 'Открыто сейчас · до 19:00';
    } else if (openToday && now.minutes < openMinutes) {
      label = 'Откроется сегодня в 10:00';
    } else {
      // Ищем следующий рабочий день
      var offset = 1;
      while (offset <= 7) {
        var nextDay = (now.day + offset) % 7;
        if (isWorkingDay(nextDay)) {
          if (offset === 1) {
            label = 'Откроется завтра в 10:00';
          } else {
            label = 'Откроется в ' + DAY_NAMES_GEN[nextDay] + ' в 10:00';
          }
          break;
        }
        offset++;
      }
    }

    var pills = document.querySelectorAll('[data-live-status]');
    for (var i = 0; i < pills.length; i++) {
      pills[i].classList.toggle('is-closed', !isOpen);
      var textEl = pills[i].querySelector('[data-status-text]');
      if (textEl) textEl.textContent = label;
    }

    var items = document.querySelectorAll('#schedule-list li[data-day]');
    for (var j = 0; j < items.length; j++) {
      var d = parseInt(items[j].getAttribute('data-day'), 10);
      items[j].classList.toggle('is-today', d === now.day);
      if (d === now.day) {
        items[j].setAttribute('aria-current', 'date');
      } else {
        items[j].removeAttribute('aria-current');
      }
    }

    var clock = document.getElementById('astana-clock');
    if (clock) {
      clock.textContent = 'в Астане ' + pad2(now.hour) + ':' + pad2(now.minute);
    }
  }
  updateScheduleStatus();
  window.setInterval(updateScheduleStatus, 30000);

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     2. Шапка, мобильное меню, полоса прокрутки, плавающие кнопки
     ------------------------------------------------------------------------ */
  var header = document.getElementById('header');
  var burger = document.getElementById('burger');
  var mobileMenu = document.getElementById('mobile-menu');
  var progressBar = document.getElementById('scroll-progress-bar');
  var toTop = document.getElementById('to-top');
  var mobileCta = document.getElementById('mobile-cta');
  var floatWa = document.getElementById('float-wa');
  var footer = document.querySelector('.footer');

  function closeMobileMenu() {
    if (!mobileMenu || !burger) return;
    mobileMenu.hidden = true;
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
  }

  on(burger, 'click', function () {
    var expanded = burger.getAttribute('aria-expanded') === 'true';
    if (expanded) {
      closeMobileMenu();
    } else {
      mobileMenu.hidden = false;
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Закрыть меню');
    }
  });

  if (mobileMenu) {
    var mmLinks = mobileMenu.querySelectorAll('a');
    for (var i = 0; i < mmLinks.length; i++) {
      on(mmLinks[i], 'click', closeMobileMenu);
    }
  }

  on(document, 'keydown', function (e) {
    if (e.key === 'Escape' && mobileMenu && !mobileMenu.hidden) {
      closeMobileMenu();
      if (burger) burger.focus();
    }
  });

  on(document, 'click', function (e) {
    if (!mobileMenu || mobileMenu.hidden || !header) return;
    if (!header.contains(e.target)) closeMobileMenu();
  });

  on(window, 'resize', function () {
    if (window.innerWidth > 1060 && mobileMenu && !mobileMenu.hidden) {
      closeMobileMenu();
    }
  });

  var ticking = false;
  function updateOnScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;

    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (progressBar) progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    if (toTop) toTop.classList.toggle('is-visible', y > 700);
    if (mobileCta) mobileCta.classList.toggle('is-visible', y > 420);
    if (floatWa && footer) {
      var fr = footer.getBoundingClientRect();
      floatWa.classList.toggle('is-hidden', fr.top < window.innerHeight - 60);
    }
    ticking = false;
  }
  on(window, 'scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });
  updateOnScroll();

  on(toTop, 'click', function () {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
  });

  // Подсветка активного пункта меню
  (function initActiveNav() {
    if (!('IntersectionObserver' in window)) return;
    var navLinks = document.querySelectorAll('.nav .nav__link');
    if (!navLinks.length) return;
    var linkById = {};
    for (var i = 0; i < navLinks.length; i++) {
      var href = navLinks[i].getAttribute('href') || '';
      if (href.charAt(0) === '#') linkById[href.slice(1)] = navLinks[i];
    }
    var ids = Object.keys(linkById);
    var observer = new IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].isIntersecting) {
          for (var k = 0; k < ids.length; k++) {
            linkById[ids[k]].classList.toggle('is-active', ids[k] === entries[j].target.id);
          }
        }
      }
    }, { rootMargin: '-25% 0px -60% 0px', threshold: 0 });

    for (var m = 0; m < ids.length; m++) {
      var sec = document.getElementById(ids[m]);
      if (sec) observer.observe(sec);
    }
  })();

  /* ------------------------------------------------------------------------
     3. Анимации появления при прокрутке
     ------------------------------------------------------------------------ */
  (function initReveals() {
    var items = document.querySelectorAll('.reveal, .reveal-img');
    if (!items.length) return;

    function makeVisible(el) {
      var delay = parseInt(el.getAttribute('data-reveal-delay') || '0', 10);
      if (delay > 0 && !prefersReducedMotion.matches) {
        el.style.transitionDelay = delay + 'ms';
      }
      el.classList.add('is-visible');
    }

    if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) {
      for (var i = 0; i < items.length; i++) makeVisible(items[i]);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].isIntersecting) {
          makeVisible(entries[j].target);
          io.unobserve(entries[j].target);
        }
      }
    }, { threshold: 0.1, rootMargin: '0px 0px -24px 0px' });

    for (var k = 0; k < items.length; k++) {
      io.observe(items[k]);
    }
  })();

  /* ------------------------------------------------------------------------
     4. Каталог: фильтры и «Показать ещё»
     ------------------------------------------------------------------------ */
  (function initCatalog() {
    var grid = document.getElementById('catalog-grid');
    var moreBtn = document.getElementById('catalog-more');
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.product-card'));
    var filterBtns = Array.prototype.slice.call(document.querySelectorAll('.filter[data-filter]'));
    var moreWrap = moreBtn ? moreBtn.parentElement : null;
    var currentFilter = 'all';
    var expanded = false;

    function updateCounts() {
      var counts = { all: cards.length, tables: 0, sofas: 0, cabinet: 0 };
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i].getAttribute('data-category');
        if (counts[c] !== undefined) counts[c]++;
      }
      var badges = document.querySelectorAll('[data-count-for]');
      for (var j = 0; j < badges.length; j++) {
        var key = badges[j].getAttribute('data-count-for');
        if (counts[key] !== undefined) badges[j].textContent = String(counts[key]);
      }
    }

    function animateCardIn(card) {
      card.classList.add('is-visible');
      if (!prefersReducedMotion.matches && typeof card.animate === 'function') {
        card.animate(
          [
            { opacity: 0, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ],
          { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }
        );
      }
    }

    function applyFilter(animate) {
      var visibleCount = 0;
      var hasExtrasHidden = false;

      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var category = card.getAttribute('data-category');
        var isExtra = card.hasAttribute('data-extra');
        var show;

        if (currentFilter === 'all') {
          show = !isExtra || expanded;
          if (isExtra && !expanded) hasExtrasHidden = true;
        } else {
          show = category === currentFilter;
        }

        var wasHidden = card.hidden;
        card.hidden = !show;
        if (show) {
          visibleCount++;
          if (animate && wasHidden) animateCardIn(card);
        }
      }

      if (moreWrap && moreBtn) {
        var showMore = currentFilter === 'all' && (hasExtrasHidden || expanded);
        moreWrap.hidden = !showMore;
        moreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        var label = moreBtn.querySelector('span');
        if (label) label.textContent = expanded ? 'Скрыть дополнительные фото' : 'Показать ещё фото';
      }

      if (visibleCount === 0) {
        // На случай пустой категории (не должно происходить при текущих данных)
        if (moreWrap) moreWrap.hidden = true;
      }
    }

    for (var i = 0; i < filterBtns.length; i++) {
      on(filterBtns[i], 'click', function (e) {
        var btn = e.currentTarget;
        var value = btn.getAttribute('data-filter') || 'all';
        currentFilter = value;
        for (var j = 0; j < filterBtns.length; j++) {
          var active = filterBtns[j] === btn;
          filterBtns[j].classList.toggle('is-active', active);
          filterBtns[j].setAttribute('aria-pressed', active ? 'true' : 'false');
        }
        applyFilter(true);
      });
    }

    on(moreBtn, 'click', function () {
      expanded = !expanded;
      applyFilter(true);
      if (!expanded && grid.getBoundingClientRect().top < 0) {
        grid.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      }
    });

    updateCounts();
    applyFilter(false);
  })();

  /* ------------------------------------------------------------------------
     5. Ссылки «Уточнить цену» в карточках (готовое сообщение по позиции)
     ------------------------------------------------------------------------ */
  (function initAskLinks() {
    var links = document.querySelectorAll('[data-whatsapp-ask]');
    for (var i = 0; i < links.length; i++) {
      var ask = links[i].getAttribute('data-whatsapp-ask') || '';
      if (!ask) continue;
      // Ограничиваем длину и убираем управляющие символы — ссылка формируется только через encodeURIComponent
      var clean = ask.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 200);
      var msg = 'Здравствуйте! Пишу с сайта. ' + clean + '. Подскажите, пожалуйста, наличие и цену.';
      links[i].setAttribute('href', buildWhatsAppUrl(msg));
    }
  })();

  /* ------------------------------------------------------------------------
     6. Конструктор сообщения для WhatsApp
     ------------------------------------------------------------------------ */
  (function initBuilder() {
    var builder = document.querySelector('.builder');
    var commentInput = document.getElementById('builder-comment');
    var preview = document.getElementById('builder-preview');
    var sendBtn = document.getElementById('builder-send');
    if (!builder || !preview || !sendBtn) return;

    var state = {
      item: 'Стол',
      format: 'в розницу',
      delivery: 'нужна доставка по Астане'
    };

    function composeMessage() {
      var deliverySentence = state.delivery.charAt(0).toUpperCase() + state.delivery.slice(1);
      var lines = [
        'Здравствуйте! Пишу с сайта ZHIHAZ KHAVA.',
        'Интересует: ' + state.item + ' (' + state.format + ').',
        deliverySentence + '.'
      ];
      if (commentInput) {
        var raw = commentInput.value || '';
        var cleanComment = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 180);
        if (cleanComment.length > 0) {
          // Убираем потенциальные разрывы строк — получается аккуратная однострочная фраза
          lines.push('Пожелания: ' + cleanComment.replace(/[.!?]+$/, '') + '.');
        }
      }
      lines.push('Подскажите, пожалуйста, наличие и цену.');
      return lines.join('\n');
    }

    function refresh() {
      var msg = composeMessage();
      preview.textContent = msg;
      sendBtn.setAttribute('href', buildWhatsAppUrl(msg));
    }

    var groups = builder.querySelectorAll('[data-builder-group]');
    for (var g = 0; g < groups.length; g++) {
      (function (groupEl) {
        var key = groupEl.getAttribute('data-builder-group');
        if (key !== 'item' && key !== 'format' && key !== 'delivery') return;
        var buttons = groupEl.querySelectorAll('.chip-btn[data-value]');
        for (var b = 0; b < buttons.length; b++) {
          on(buttons[b], 'click', function () {
            var val = this.getAttribute('data-value');
            if (!val) return;
            state[key] = val;
            for (var k = 0; k < buttons.length; k++) {
              var active = buttons[k] === this;
              buttons[k].classList.toggle('is-active', active);
              buttons[k].setAttribute('aria-pressed', active ? 'true' : 'false');
            }
            refresh();
          });
        }
      })(groups[g]);
    }

    on(commentInput, 'input', refresh);
    on(commentInput, 'keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var url = buildWhatsAppUrl(composeMessage());
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    });

    refresh();
  })();

  /* ------------------------------------------------------------------------
     7. Слайдер реальных отзывов 2ГИС
     ------------------------------------------------------------------------ */
  (function initReviews() {
    var track = document.getElementById('review-track');
    var viewport = document.getElementById('review-viewport');
    var slider = document.getElementById('review-slider');
    var prevBtn = document.getElementById('review-prev');
    var nextBtn = document.getElementById('review-next');
    var counter = document.getElementById('review-counter');
    var authorsWrap = document.getElementById('review-authors');
    if (!track || !slider) return;

    var REVIEWS = [
      {
        name: 'Assemgul Mukhtarova',
        shortName: 'Assemgul',
        date: '11 августа 2026',
        rating: 5,
        text: 'Долго искала надежную и качественную фирму по изготовлению мебели. Очень понравилась работа, качество, цена 👍🔥 Теперь буду вас рекомендовать своим знакомым. Заказала диван в проходную комнату.'
      },
      {
        name: 'Кашка Овсяная',
        shortName: 'Кашка',
        date: '11 августа 2026',
        rating: 5,
        text: 'Приобрела стол, стулья и диваны. Очень хорошее качество. Хозяйка Хава весьма доброжелательная женщина. Все рассказала , обьяснила. У таких людей хочется приобретать. Клиенториентированность на высшем уровне! Ставлю 10 из 10 баллов!'
      },
      {
        name: 'Назым Омарова-Баймолдина',
        shortName: 'Назым',
        date: '10 августа 2026',
        rating: 5,
        text: 'Вчера купили диван для гостиной.качество очень понравилось.до этого покупали стулья тоже отличного качество.я думаю ещё будем на связи С Хавой.очень приятная,добрая.Желаю клиентов побольше!!!удачи Вам!!!'
      },
      {
        name: 'Майра Батталова',
        shortName: 'Майра',
        date: '12 августа 2026',
        rating: 5,
        text: 'Спасибо за красоту. Хороший магазин, большой выбор товара и доброжелательная обстановка.'
      },
      {
        name: 'Рита Марченко',
        shortName: 'Рита',
        date: '11 августа 2026',
        rating: 5,
        text: 'Очень довольны покупкой, спасибо что вы есть'
      }
    ];

    function makeStars(count) {
      var wrap = document.createElement('div');
      wrap.className = 'stars';
      wrap.setAttribute('aria-label', 'Оценка ' + count + ' из 5');
      for (var i = 0; i < count; i++) {
        wrap.appendChild(createSvgIcon('i-star'));
      }
      return wrap;
    }

    function buildCard(item) {
      var card = document.createElement('article');
      card.className = 'review-card';

      var top = document.createElement('div');
      top.className = 'review-card__top';
      top.appendChild(makeStars(item.rating));
      var src = document.createElement('span');
      src.className = 'review-card__source';
      src.textContent = 'Отзыв с 2ГИС';
      top.appendChild(src);

      var quote = document.createElement('blockquote');
      quote.className = 'review-card__text';
      quote.textContent = '«' + item.text + '»';

      var footerEl = document.createElement('footer');
      footerEl.className = 'review-card__author';
      var strong = document.createElement('strong');
      strong.textContent = item.name;
      var dateSpan = document.createElement('span');
      dateSpan.textContent = item.date;
      footerEl.appendChild(strong);
      footerEl.appendChild(dateSpan);

      card.appendChild(top);
      card.appendChild(quote);
      card.appendChild(footerEl);
      return card;
    }

    var cards = [];
    for (var i = 0; i < REVIEWS.length; i++) {
      cards.push(buildCard(REVIEWS[i]));
    }
    track.replaceChildren.apply(track, cards);

    var authorBtns = [];
    if (authorsWrap) {
      for (var a = 0; a < REVIEWS.length; a++) {
        (function (idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'review-author-btn';
          btn.textContent = REVIEWS[idx].shortName;
          btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
          if (idx === 0) btn.classList.add('is-active');
          on(btn, 'click', function () {
            goTo(idx);
            pauseAuto();
          });
          authorsWrap.appendChild(btn);
          authorBtns.push(btn);
        })(a);
      }
    }

    var current = 0;
    var timer = null;
    var userPaused = false;

    function goTo(index) {
      var n = REVIEWS.length;
      current = ((index % n) + n) % n;
      track.style.transform = 'translate3d(' + (-current * 100) + '%, 0, 0)';
      if (counter) counter.textContent = (current + 1) + ' / ' + n;
      for (var i = 0; i < authorBtns.length; i++) {
        var active = i === current;
        authorBtns[i].classList.toggle('is-active', active);
        authorBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      for (var c = 0; c < cards.length; c++) {
        cards[c].setAttribute('aria-hidden', c === current ? 'false' : 'true');
      }
    }

    function startAuto() {
      if (timer || prefersReducedMotion.matches || userPaused) return;
      timer = window.setInterval(function () {
        if (!document.hidden) goTo(current + 1);
      }, 7500);
    }

    function stopTimer() {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function pauseAuto() {
      userPaused = true;
      stopTimer();
    }

    on(prevBtn, 'click', function () {
      goTo(current - 1);
      pauseAuto();
    });
    on(nextBtn, 'click', function () {
      goTo(current + 1);
      pauseAuto();
    });

    on(viewport, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(current - 1);
        pauseAuto();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(current + 1);
        pauseAuto();
      }
    });

    on(slider, 'mouseenter', stopTimer);
    on(slider, 'mouseleave', function () {
      if (!userPaused) startAuto();
    });
    on(slider, 'focusin', stopTimer);
    on(slider, 'focusout', function () {
      if (!userPaused) startAuto();
    });
    on(document, 'visibilitychange', function () {
      if (document.hidden) stopTimer();
      else if (!userPaused) startAuto();
    });

    // Свайп по отзывам
    var touchStartX = 0;
    var touchDeltaX = 0;
    var swiping = false;
    on(viewport, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      swiping = true;
      touchStartX = e.clientX;
      touchDeltaX = 0;
      stopTimer();
    }, { passive: true });
    on(viewport, 'pointermove', function (e) {
      if (!swiping) return;
      touchDeltaX = e.clientX - touchStartX;
    }, { passive: true });
    on(viewport, 'pointerup', function () {
      if (!swiping) return;
      if (Math.abs(touchDeltaX) > 48) {
        goTo(touchDeltaX < 0 ? current + 1 : current - 1);
        pauseAuto();
      }
      swiping = false;
    });
    on(viewport, 'pointercancel', function () {
      swiping = false;
    });

    goTo(0);
    startAuto();
  })();

  /* ------------------------------------------------------------------------
     8. Анимированные счётчики Instagram
     ------------------------------------------------------------------------ */
  (function initCounters() {
    var counters = document.querySelectorAll('[data-counter]');
    if (!counters.length) return;

    function formatVal(num) {
      try {
        return new Intl.NumberFormat('ru-RU').format(num);
      } catch (e) {
        return String(num);
      }
    }

    function runCounter(el) {
      var target = parseInt(el.getAttribute('data-counter') || '0', 10);
      var suffix = el.getAttribute('data-suffix') || '';
      if (isNaN(target) || target <= 0) return;
      if (prefersReducedMotion.matches) {
        el.textContent = formatVal(target) + suffix;
        return;
      }
      var duration = 1300;
      var start = null;
      function step(ts) {
        if (start === null) start = ts;
        var t = Math.min(1, (ts - start) / duration);
        var eased = 1 - Math.pow(1 - t, 3);
        el.textContent = formatVal(Math.round(target * eased)) + suffix;
        if (t < 1) window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    }

    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          runCounter(entries[i].target);
          io.unobserve(entries[i].target);
        }
      }
    }, { threshold: 0.4 });
    for (var i = 0; i < counters.length; i++) io.observe(counters[i]);
  })();

  /* ------------------------------------------------------------------------
     9. Копирование адреса и телефона с уведомлением
     ------------------------------------------------------------------------ */
  (function initCopy() {
    var toast = document.getElementById('toast');
    var toastTimer = null;

    function showToast(message) {
      if (!toast) return;
      toast.textContent = message;
      toast.classList.add('is-visible');
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        toast.classList.remove('is-visible');
      }, 2600);
    }

    function fallbackCopy(text) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.left = '-9999px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      return ok;
    }

    var btns = document.querySelectorAll('[data-copy]');
    for (var i = 0; i < btns.length; i++) {
      on(btns[i], 'click', function (e) {
        var btn = e.currentTarget;
        var text = btn.getAttribute('data-copy') || '';
        if (!text) return;
        var isPhone = /^\+\d/.test(text);
        var doneMsg = isPhone ? 'Номер телефона скопирован' : 'Адрес скопирован';

        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function () {
            showToast(doneMsg);
          }, function () {
            showToast(fallbackCopy(text) ? doneMsg : text);
          });
        } else {
          showToast(fallbackCopy(text) ? doneMsg : text);
        }
      });
    }
  })();

  /* ------------------------------------------------------------------------
     10. Лайтбокс (просмотр фотографий с клавиатуры и свайпом)
     ------------------------------------------------------------------------ */
  (function initLightbox() {
    var lightbox = document.getElementById('lightbox');
    var figure = document.getElementById('lightbox-figure');
    var captionEl = document.getElementById('lightbox-caption');
    var counterEl = document.getElementById('lightbox-counter');
    var closeBtn = document.getElementById('lightbox-close');
    var prevBtn = document.getElementById('lightbox-prev');
    var nextBtn = document.getElementById('lightbox-next');
    var bodyEl = document.getElementById('lightbox-body');
    if (!lightbox || !figure) return;

    // Белый список изображений: никаких внешних URL не принимается.
    var LIBRARY = {
      'sofa-hero': {
        base: 'sofa-hero', dims: [[768, 491], [1280, 819], [1920, 1228]],
        caption: 'Диван в магазине', alt: 'Диван в магазине мебели ZHIHAZ KHAVA в Астане'
      },
      'table-set': {
        base: 'table-set', dims: [[600, 800], [960, 1280]],
        caption: 'Столы и стулья', alt: 'Обеденный стол со стульями в магазине'
      },
      'table-dining': {
        base: 'table-dining', dims: [[600, 800], [960, 1280]],
        caption: 'Обеденный стол на кухню', alt: 'Обеденный стол со стульями в светлом интерьере'
      },
      'sofa-living': {
        base: 'sofa-living', dims: [[600, 450], [1000, 750], [1400, 1050]],
        caption: 'Диван для гостиной', alt: 'Светлый диван для гостиной'
      },
      'sofa-walnut': {
        base: 'sofa-walnut', dims: [[600, 401], [1000, 668], [1400, 936]],
        caption: 'Мягкая мебель в тёплых тонах', alt: 'Диван в тёплых коричневых оттенках'
      },
      'chair-brown': {
        base: 'chair-brown', dims: [[480, 480], [768, 768]],
        caption: 'Стулья со склада — опт и розница', alt: 'Стул из публикации магазина про стулья со склада'
      },
      'table-showroom': {
        base: 'table-showroom', dims: [[600, 800], [960, 1280]],
        caption: 'Выбор в торговом зале', alt: 'Столы и стулья в торговом зале магазина'
      },
      'sofa-cream': {
        base: 'sofa-cream', dims: [[600, 800], [960, 1280]],
        caption: 'Диван на заказ', alt: 'Диван с мягкой обивкой на заказ'
      },
      'wardrobe-slide': {
        base: 'wardrobe-slide', dims: [[600, 800], [1000, 1333]],
        caption: 'Шкаф-купе — корпусная мебель', alt: 'Шкаф-купе с раздвижными дверями'
      },
      'table-tall': {
        base: 'table-tall', dims: [[600, 1068], [900, 1601]],
        caption: 'Обеденный стол', alt: 'Обеденный стол с оформленной столешницей'
      },
      'table-graphite': {
        base: 'table-graphite', dims: [[600, 548], [1000, 914]],
        caption: 'Стол в тёмных оттенках', alt: 'Стол в графитовом интерьере'
      },
      'sofa-interior': {
        base: 'sofa-interior', dims: [[600, 800], [900, 1200]],
        caption: 'Диван в интерьере', alt: 'Диван в уютном интерьере'
      },
      'wardrobe-room': {
        base: 'wardrobe-room', dims: [[600, 600], [960, 960]],
        caption: 'Шкаф с раздвижными дверями', alt: 'Светлый шкаф-купе в интерьере'
      },
      'review-instagram': {
        base: 'review-instagram', dims: [[600, 800], [1080, 1440]],
        caption: 'Скриншот отзыва постоянной клиентки из Instagram', alt: 'Скриншот отзыва клиентки магазина'
      }
    };

    function lookup(id) {
      if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(LIBRARY, id)) return null;
      return LIBRARY[id];
    }

    var items = []; // { id: string, trigger: Element }
    var currentIndex = 0;
    var lastFocused = null;
    var isOpen = false;

    function buildContextList(clickedTrigger) {
      var result = [];
      var scope = clickedTrigger.closest('#catalog-grid');
      if (scope) {
        var cards = scope.querySelectorAll('.product-card');
        for (var i = 0; i < cards.length; i++) {
          if (cards[i].hidden) continue;
          var link = cards[i].querySelector('[data-lightbox-src]');
          if (link && lookup(link.getAttribute('data-lightbox-src'))) {
            result.push({ id: link.getAttribute('data-lightbox-src'), trigger: link });
          }
        }
      } else {
        var links = document.querySelectorAll('[data-lightbox-src]');
        for (var j = 0; j < links.length; j++) {
          if (links[j].closest('[hidden]')) continue;
          var id = links[j].getAttribute('data-lightbox-src');
          if (lookup(id)) result.push({ id: id, trigger: links[j] });
        }
      }
      // Если что-то пошло не так — открываем хотя бы нажатое фото
      if (!result.length) {
        result.push({ id: clickedTrigger.getAttribute('data-lightbox-src'), trigger: clickedTrigger });
      }
      return result;
    }

    function renderSlide(animate) {
      if (!items.length) return;
      var entry = items[currentIndex];
      var data = lookup(entry.id);
      if (!data) return;

      var srcsetAvif = [];
      var srcsetWebp = [];
      for (var i = 0; i < data.dims.length; i++) {
        var w = data.dims[i][0];
        srcsetAvif.push('assets/img/' + data.base + '-' + w + '.avif ' + w + 'w');
        srcsetWebp.push('assets/img/' + data.base + '-' + w + '.webp ' + w + 'w');
      }

      var picture = document.createElement('picture');
      var s1 = document.createElement('source');
      s1.setAttribute('type', 'image/avif');
      s1.setAttribute('srcset', srcsetAvif.join(', '));
      var s2 = document.createElement('source');
      s2.setAttribute('type', 'image/webp');
      s2.setAttribute('srcset', srcsetWebp.join(', '));

      var img = document.createElement('img');
      img.setAttribute('src', 'assets/img/' + data.base + '-' + data.dims[0][0] + '.jpg');
      img.setAttribute('alt', data.alt);
      img.setAttribute('width', String(data.dims[data.dims.length - 1][0]));
      img.setAttribute('height', String(data.dims[data.dims.length - 1][1]));
      img.setAttribute('decoding', 'async');

      picture.appendChild(s1);
      picture.appendChild(s2);
      picture.appendChild(img);
      figure.replaceChildren(picture);

      if (captionEl) captionEl.textContent = data.caption;
      if (counterEl) counterEl.textContent = (currentIndex + 1) + ' / ' + items.length;

      var single = items.length <= 1;
      if (prevBtn) prevBtn.hidden = single;
      if (nextBtn) nextBtn.hidden = single;

      if (animate && !prefersReducedMotion.matches && typeof figure.animate === 'function') {
        figure.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      }
    }

    function openLightbox(trigger) {
      var id = trigger.getAttribute('data-lightbox-src');
      if (!lookup(id)) return;
      items = buildContextList(trigger);
      currentIndex = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].trigger === trigger) {
          currentIndex = i;
          break;
        }
      }
      lastFocused = document.activeElement;
      isOpen = true;
      lightbox.hidden = false;
      document.body.classList.add('is-locked');
      renderSlide(false);
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (!isOpen) return;
      isOpen = false;
      lightbox.hidden = true;
      document.body.classList.remove('is-locked');
      figure.replaceChildren();
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    function stepSlide(delta) {
      if (!items.length) return;
      currentIndex = (currentIndex + delta + items.length) % items.length;
      renderSlide(true);
    }

    var allTriggers = document.querySelectorAll('[data-lightbox-src]');
    for (var t = 0; t < allTriggers.length; t++) {
      on(allTriggers[t], 'click', function (e) {
        e.preventDefault();
        openLightbox(e.currentTarget);
      });
    }

    on(closeBtn, 'click', closeLightbox);
    on(prevBtn, 'click', function () { stepSlide(-1); });
    on(nextBtn, 'click', function () { stepSlide(1); });

    var closers = lightbox.querySelectorAll('[data-lb-close]');
    for (var c = 0; c < closers.length; c++) {
      on(closers[c], 'click', closeLightbox);
    }

    on(document, 'keydown', function (e) {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === 'Tab') {
        // Удерживаем фокус внутри диалога
        var focusables = lightbox.querySelectorAll('button:not([hidden])');
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Свайп в лайтбоксе
    var startX = 0;
    var deltaX = 0;
    var activeSwipe = false;
    on(bodyEl, 'pointerdown', function (e) {
      if (e.target.closest('button')) return;
      activeSwipe = true;
      startX = e.clientX;
      deltaX = 0;
    }, { passive: true });
    on(bodyEl, 'pointermove', function (e) {
      if (activeSwipe) deltaX = e.clientX - startX;
    }, { passive: true });
    on(bodyEl, 'pointerup', function () {
      if (activeSwipe && Math.abs(deltaX) > 45) {
        stepSlide(deltaX < 0 ? 1 : -1);
      }
      activeSwipe = false;
    });
  })();

  /* ------------------------------------------------------------------------
     11. Лёгкий параллакс в первом экране и «магнитные» кнопки
     Используется CSS-свойство translate, поэтому не перезаписывает повороты/появление.
     ------------------------------------------------------------------------ */
  (function initPointerEffects() {
    if (!finePointer.matches || prefersReducedMotion.matches) return;

    var heroVisual = document.getElementById('hero-visual');
    if (heroVisual) {
      var layers = heroVisual.querySelectorAll('[data-parallax]');
      var targets = [];
      for (var i = 0; i < layers.length; i++) {
        targets.push({ el: layers[i], depth: parseFloat(layers[i].getAttribute('data-parallax')) || 0, cx: 0, cy: 0 });
      }
      var goalX = 0;
      var goalY = 0;
      var rafId = null;
      var running = false;
      var heroVisible = true;

      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          heroVisible = entries[0] ? entries[0].isIntersecting : true;
          if (!heroVisible) {
            goalX = 0;
            goalY = 0;
            schedule();
          }
        }, { threshold: 0.05 });
        io.observe(heroVisual);
      }

      function tick() {
        var settled = true;
        for (var k = 0; k < targets.length; k++) {
          var t = targets[k];
          var tx = heroVisible ? (goalX * t.depth) / 100 : 0;
          var ty = heroVisible ? (goalY * t.depth) / 100 : 0;
          t.cx += (tx - t.cx) * 0.09;
          t.cy += (ty - t.cy) * 0.09;
          if (Math.abs(tx - t.cx) > 0.05 || Math.abs(ty - t.cy) > 0.05) settled = false;
          t.el.style.translate = t.cx.toFixed(2) + 'px ' + t.cy.toFixed(2) + 'px';
        }
        if (!settled && running) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          running = false;
          rafId = null;
        }
      }

      function schedule() {
        if (!running) {
          running = true;
          rafId = window.requestAnimationFrame(tick);
        }
      }

      on(heroVisual, 'pointermove', function (e) {
        var r = heroVisual.getBoundingClientRect();
        goalX = ((e.clientX - r.left) / r.width - 0.5) * 2;
        goalY = ((e.clientY - r.top) / r.height - 0.5) * 2;
        schedule();
      });
      on(heroVisual, 'pointerleave', function () {
        goalX = 0;
        goalY = 0;
        schedule();
      });
      window.addEventListener('pagehide', function () {
        if (rafId) window.cancelAnimationFrame(rafId);
      });
    }

    var magnets = document.querySelectorAll('.magnetic');
    for (var m = 0; m < magnets.length; m++) {
      on(magnets[m], 'pointermove', function (e) {
        if (prefersReducedMotion.matches) return;
        var r = this.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.12;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        dx = Math.max(-5, Math.min(5, dx));
        dy = Math.max(-4, Math.min(4, dy));
        this.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
      });
      on(magnets[m], 'pointerleave', function () {
        this.style.translate = '';
      });
    }
  })();
})();
