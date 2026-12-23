/* Carrossel de fotos: desliza com o dedo; setas e pontinhos são um extra. */
(function () {
  'use strict';

  var galeria = document.getElementById('galeria');
  if (!galeria) return;
  var trilho = galeria.querySelector('.fotos');
  var fotos = Array.from(trilho.children);
  var pontos = galeria.querySelector('.pontos');
  var anterior = galeria.querySelector('.seta-anterior');
  var proxima = galeria.querySelector('.seta-proxima');
  var atual = 0;
  var agendado = false;

  function posicao(i) {
    var f = fotos[i];
    var alvo = f.offsetLeft - (trilho.clientWidth - f.offsetWidth) / 2;
    return Math.max(0, Math.min(alvo, trilho.scrollWidth - trilho.clientWidth));
  }

  function irPara(i) {
    var parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    i = Math.max(0, Math.min(i, fotos.length - 1));
    trilho.scrollTo({ left: posicao(i), behavior: parado ? 'auto' : 'smooth' });
  }

  function marcar() {
    agendado = false;
    var x = trilho.scrollLeft;
    atual = fotos.reduce(function (melhor, _, i) {
      return Math.abs(posicao(i) - x) < Math.abs(posicao(melhor) - x) ? i : melhor;
    }, 0);
    fotos.forEach(function (f, i) { f.classList.toggle('ativa', i === atual); });
    Array.from(pontos.children).forEach(function (p, i) {
      if (i === atual) p.setAttribute('aria-current', 'true');
      else p.removeAttribute('aria-current');
    });
    anterior.disabled = atual === 0;
    proxima.disabled = atual === fotos.length - 1;
  }

  function agendar() {
    if (agendado) return;
    agendado = true;
    window.requestAnimationFrame(marcar);
  }

  fotos.forEach(function (f, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'Ver foto ' + (i + 1) + ' de ' + fotos.length + ': ' + f.querySelector('strong').textContent);
    b.addEventListener('click', function () { irPara(i); });
    pontos.append(b);
  });
  anterior.addEventListener('click', function () { irPara(atual - 1); });
  proxima.addEventListener('click', function () { irPara(atual + 1); });
  trilho.addEventListener('scroll', agendar, { passive: true });
  window.addEventListener('resize', agendar);

  galeria.classList.add('pronta');
  marcar();
})();
