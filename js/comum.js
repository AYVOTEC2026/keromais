/* Código usado pelo site e pelo admin. */
window.KM = (function () {
  'use strict';

  // Cores do bolinho ilustrado de cada sabor.
  var ESTILOS = {
    chocolate:       { rotulo: 'Chocolate',             massa: '#6B3A2C', recheio: '#2B1213', cobertura: '#3D1A1B', granulado: '#C98B6B' },
    ninho:           { rotulo: 'Ninho (branco)',        massa: '#F4E2C6', recheio: '#FFFFFF', cobertura: '#FFFDF8', granulado: '#E8CFA8' },
    cenoura:         { rotulo: 'Cenoura com chocolate', massa: '#F29A4A', recheio: '#D9782E', cobertura: '#4B2324', granulado: '#F6C08A' },
    morango:         { rotulo: 'Morango',               massa: '#FBE3DD', recheio: '#E5484D', cobertura: '#F59FAB', granulado: '#E5484D' },
    'doce-de-leite': { rotulo: 'Doce de leite',         massa: '#F1D3A2', recheio: '#B8742F', cobertura: '#C98A4B', granulado: '#FFF1D6' },
    limao:           { rotulo: 'Limão ou maracujá',     massa: '#FAEDBF', recheio: '#F2C94C', cobertura: '#F6DA6A', granulado: '#7FA650' },
    'red-velvet':    { rotulo: 'Red velvet',            massa: '#A8323A', recheio: '#FFF8F0', cobertura: '#FFF8F0', granulado: '#A8323A' },
    duo:             { rotulo: 'Duo (Ninho e chocolate)', massa: '#6B3A2C', recheio: '#3D1A1B', cobertura: '#FFF3CF', granulado: '#3D1A1B' },
    coco:            { rotulo: 'Coco',                  massa: '#FFF8EE', recheio: '#EFE3CC', cobertura: '#FFFFFF', granulado: '#CDB892' }
  };

  function aplicarEstilo(elemento, estilo) {
    var e = ESTILOS[estilo] || ESTILOS.chocolate;
    elemento.style.setProperty('--massa', e.massa);
    elemento.style.setProperty('--recheio', e.recheio);
    elemento.style.setProperty('--cobertura', e.cobertura);
    elemento.style.setProperty('--granulado', e.granulado);
  }

  var BOLO_SVG =
    '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
      '<ellipse cx="32" cy="57" rx="25" ry="4" fill="#3D1A1B" opacity=".12"/>' +
      '<rect x="13" y="25" width="38" height="31" rx="6" style="fill:var(--massa)" stroke="#3D1A1B" stroke-opacity=".18" stroke-width="1.5"/>' +
      '<rect x="13" y="40" width="38" height="4" style="fill:var(--recheio)"/>' +
      '<rect x="11" y="18" width="42" height="12" rx="6" style="fill:var(--cobertura)" stroke="#3D1A1B" stroke-opacity=".18" stroke-width="1.5"/>' +
      '<rect x="17" y="24" width="6" height="14" rx="3" style="fill:var(--cobertura)"/>' +
      '<rect x="29" y="24" width="6" height="9" rx="3" style="fill:var(--cobertura)"/>' +
      '<rect x="41" y="24" width="6" height="17" rx="3" style="fill:var(--cobertura)"/>' +
      '<circle cx="22" cy="21" r="1.4" style="fill:var(--granulado)"/>' +
      '<circle cx="30" cy="20" r="1.4" style="fill:var(--granulado)"/>' +
      '<circle cx="38" cy="22" r="1.4" style="fill:var(--granulado)"/>' +
      '<circle cx="45" cy="20" r="1.4" style="fill:var(--granulado)"/>' +
      '<path d="M32 18c0-4 2.5-7 6-8-1 3-3 6-6 8z" fill="#6E9A4A"/>' +
      '<path d="M32 18c-1-4.5-4-6.5-7-6.5 1.2 3 3.6 5.5 7 6.5z" fill="#86B15C"/>' +
    '</svg>';

  function boloSVG() { return BOLO_SVG; }

  function dinheiro(valor) {
    return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Cria elementos sem usar innerHTML com texto vindo do cardápio.
  function el(tag, atributos) {
    var no = document.createElement(tag);
    if (atributos) {
      Object.keys(atributos).forEach(function (k) {
        var v = atributos[k];
        if (v == null || v === false) return;
        if (k.slice(0, 2) === 'on' && typeof v === 'function') no.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'selected') no[k] = v;
        else if (k === 'class') no.className = v;
        else no.setAttribute(k, v === true ? '' : v);
      });
    }
    function add(f) {
      if (f == null || f === false) return;
      if (Array.isArray(f)) f.forEach(add);
      else no.append(f instanceof Node ? f : String(f));
    }
    for (var i = 2; i < arguments.length; i++) add(arguments[i]);
    return no;
  }

  function icone(svg) {
    var s = document.createElement('span');
    s.className = 'icone';
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = svg;
    return s;
  }

  var ICONES = {
    mais: '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    menos: '<svg viewBox="0 0 16 16"><path d="M3 8h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    fechar: '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>',
    lixo: '<svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    subir: '<svg viewBox="0 0 16 16"><path d="M8 13V3M4 7l4-4 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    descer: '<svg viewBox="0 0 16 16"><path d="M8 3v10M4 9l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>'
  };

  return {
    ESTILOS: ESTILOS,
    aplicarEstilo: aplicarEstilo,
    boloSVG: boloSVG,
    dinheiro: dinheiro,
    el: el,
    icone: icone,
    ICONES: ICONES
  };
})();
