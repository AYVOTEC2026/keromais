/* Cardápio, carrinho e nota do pedido enviada pelo WhatsApp. */
(function () {
  'use strict';

  var TELEFONE = '5585996884421';
  var LARGURA_NOTA = 26;               // cabe sem quebrar na tela do WhatsApp
  var CHAVE = 'keromais-pedido-v1';

  var KM = window.KM;
  var el = KM.el, dinheiro = KM.dinheiro, icone = KM.icone, ICONES = KM.ICONES;

  var $ = function (id) { return document.getElementById(id); };
  var conteudo = $('cardapio-conteudo');
  var barra = $('barra');
  var btnPedido = $('btn-pedido');
  var pedidoQtd = $('pedido-qtd');
  var pedidoTotal = $('pedido-total');
  var linkWhatsapp = $('link-whatsapp');
  var dlgSabor = $('dlg-sabor');
  var dlgSaborItem = $('dlg-sabor-item');
  var listaEscolha = $('lista-escolha');
  var dlgPedido = $('dlg-pedido');
  var linhasEl = $('linhas');
  var totalEl = $('total');
  var nomeEl = $('cli-nome');
  var dataEl = $('cli-data');
  var obsEl = $('cli-obs');
  var erroNome = $('erro-nome');
  var notaEl = $('nota');
  var btnEnviar = $('btn-enviar');
  var btnEsvaziar = $('btn-esvaziar');
  var toast = $('toast');

  var menu = null;
  var itensPorId = new Map();    // id -> { item, secao }
  var saboresPorId = new Map();  // id -> sabor (só os visíveis)
  var estado = carregarEstado();

  /* ---------- Estado salvo no aparelho ---------- */

  function carregarEstado() {
    try {
      var s = JSON.parse(localStorage.getItem(CHAVE));
      if (s && Array.isArray(s.linhas)) return s;
    } catch (e) { /* ignora */ }
    return { linhas: [], nome: '', data: '', obs: '', numero: '' };
  }

  function salvarEstado() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
  }

  function novoNumero() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  /* ---------- Cardápio ---------- */

  function carregarMenu() {
    conteudo.setAttribute('aria-busy', 'true');
    var versao = Math.floor(Date.now() / 60000);
    fetch('menu.json?v=' + versao, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (dados) {
        menu = dados;
        indexar();
        descartarLinhasInvalidas();
        renderizarMenu();
        atualizarTudo();
      })
      .catch(renderizarErro)
      .then(function () { conteudo.removeAttribute('aria-busy'); });
  }

  function indexar() {
    itensPorId.clear();
    saboresPorId.clear();
    (menu.sabores || []).forEach(function (s) {
      if (s.ativo !== false) saboresPorId.set(s.id, s);
    });
    (menu.secoes || []).forEach(function (secao) {
      (secao.itens || []).forEach(function (item) {
        if (item.ativo !== false) itensPorId.set(item.id, { item: item, secao: secao });
      });
    });
  }

  function descartarLinhasInvalidas() {
    estado.linhas = estado.linhas.filter(function (l) {
      var info = itensPorId.get(l.id);
      if (!info || !(l.qtd > 0)) return false;
      if (l.sabor && !saboresPorId.has(l.sabor)) return false;
      return true;
    });
    salvarEstado();
  }

  function renderizarErro() {
    conteudo.replaceChildren(
      el('div', { class: 'aviso-erro' },
        el('p', null, 'Não foi possível carregar o cardápio. Confira sua internet ou peça direto pelo WhatsApp.'),
        el('button', { type: 'button', class: 'btn', onclick: carregarMenu }, 'Tentar de novo'))
    );
  }

  function renderizarMenu() {
    conteudo.replaceChildren();

    var sabores = Array.from(saboresPorId.values());
    if (sabores.length) {
      conteudo.append(
        el('section', { class: 'secao', 'aria-labelledby': 't-sabores' },
          el('h2', { id: 't-sabores' }, 'Sabores'),
          el('p', { class: 'secao-desc' }, 'Você escolhe o sabor ao adicionar o bolo ou a fatia no pedido.'),
          el('ul', { class: 'sabores' }, sabores.map(function (s) {
            var desenho = el('span', { class: 'sabor-desenho' });
            desenho.innerHTML = KM.boloSVG();
            KM.aplicarEstilo(desenho, s.estilo);
            return el('li', { class: 'sabor' }, desenho, el('span', null, s.nome));
          })))
      );
    }

    (menu.secoes || []).forEach(function (secao, i) {
      var itens = (secao.itens || []).filter(function (it) { return it.ativo !== false; });
      if (!itens.length) return;
      var tituloId = 't-secao-' + i;
      conteudo.append(
        el('section', { class: 'secao', 'aria-labelledby': tituloId },
          el('h2', { id: tituloId }, secao.titulo),
          secao.descricao ? el('p', { class: 'secao-desc' }, secao.descricao) : null,
          el('ul', { class: 'itens' }, itens.map(function (item) {
            return el('li', null, botaoItem(item, secao));
          })))
      );
    });
  }

  function botaoItem(item, secao) {
    var b = el('button', {
        type: 'button',
        class: 'item' + (item.detalhe ? ' item-com-detalhe' : ''),
        'data-id': item.id,
        onclick: function () { aoTocarItem(item, secao); }
      },
      el('span', { class: 'item-nome' },
        item.nome,
        item.detalhe ? el('span', { class: 'item-detalhe' }, item.detalhe) : null),
      el('span', { class: 'item-pontilhado', 'aria-hidden': 'true' }),
      el('span', { class: 'item-preco' }, el('small', null, 'R$'), dinheiro(item.preco)),
      el('span', { class: 'marca', 'aria-hidden': 'true' },
        icone(ICONES.mais),
        el('span', { class: 'marca-qtd' }))
    );
    return b;
  }

  function descricaoItem(item, secao) {
    return secao.titulo + ', ' + item.nome + (item.detalhe ? ' (' + item.detalhe + ')' : '');
  }

  /* ---------- Adicionar ao pedido ---------- */

  function aoTocarItem(item, secao) {
    if (item.sabor && saboresPorId.size) abrirEscolhaSabor(item, secao);
    else adicionar(item.id, null);
  }

  function abrirEscolhaSabor(item, secao) {
    dlgSaborItem.textContent = descricaoItem(item, secao) + ', R$ ' + dinheiro(item.preco);
    listaEscolha.replaceChildren.apply(listaEscolha, Array.from(saboresPorId.values()).map(function (s) {
      var desenho = el('span', { class: 'sabor-desenho' });
      desenho.innerHTML = KM.boloSVG();
      KM.aplicarEstilo(desenho, s.estilo);
      return el('li', null,
        el('button', {
          type: 'button',
          class: 'escolha',
          onclick: function () {
            dlgSabor.close();
            adicionar(item.id, s.id);
          }
        }, desenho, el('span', null, s.nome)));
    }));
    abrirDialogo(dlgSabor);
  }

  function adicionar(id, saborId) {
    var linha = estado.linhas.find(function (l) { return l.id === id && (l.sabor || null) === saborId; });
    if (linha) linha.qtd += 1;
    else estado.linhas.push({ id: id, sabor: saborId, qtd: 1 });
    if (!estado.numero) estado.numero = novoNumero();
    salvarEstado();
    atualizarTudo();

    var info = itensPorId.get(id);
    var sabor = saborId ? saboresPorId.get(saborId) : null;
    mostrarToast('Adicionado: ' + info.item.nome + (sabor ? ' de ' + sabor.nome : ''));

    var botao = conteudo.querySelector('.item[data-id="' + id + '"] .marca');
    if (botao) {
      botao.classList.remove('pulo');
      void botao.offsetWidth;
      botao.classList.add('pulo');
    }
  }

  function mudarQtd(indice, delta) {
    var linha = estado.linhas[indice];
    if (!linha) return;
    linha.qtd += delta;
    if (linha.qtd <= 0) estado.linhas.splice(indice, 1);
    if (!estado.linhas.length) estado.numero = '';
    salvarEstado();
    atualizarTudo();
  }

  /* ---------- Totais ---------- */

  function totalItens() {
    return estado.linhas.reduce(function (s, l) { return s + l.qtd; }, 0);
  }

  function totalValor() {
    return estado.linhas.reduce(function (s, l) {
      var info = itensPorId.get(l.id);
      return s + (info ? info.item.preco * l.qtd : 0);
    }, 0);
  }

  /* ---------- Atualizar a tela ---------- */

  function atualizarTudo() {
    atualizarMarcas();
    atualizarBarra();
    if (dlgPedido.open) renderizarPedido();
  }

  function atualizarMarcas() {
    var porItem = {};
    estado.linhas.forEach(function (l) { porItem[l.id] = (porItem[l.id] || 0) + l.qtd; });
    conteudo.querySelectorAll('.item').forEach(function (b) {
      var id = b.getAttribute('data-id');
      var info = itensPorId.get(id);
      var qtd = porItem[id] || 0;
      b.classList.toggle('tem', qtd > 0);
      b.querySelector('.marca-qtd').textContent = qtd > 0 ? String(qtd) : '';
      b.setAttribute('aria-label',
        'Adicionar ' + descricaoItem(info.item, info.secao) + ', R$ ' + dinheiro(info.item.preco) +
        (qtd > 0 ? '. ' + qtd + ' no pedido' : ''));
    });
  }

  var topoVisivel = true;
  var rodapeVisivel = false;

  function atualizarBarra() {
    var n = totalItens();
    btnPedido.hidden = n === 0;
    linkWhatsapp.hidden = n > 0;
    pedidoQtd.textContent = String(n);
    pedidoTotal.textContent = 'R$ ' + dinheiro(totalValor());
    btnPedido.setAttribute('aria-label', 'Ver pedido: ' + n + (n === 1 ? ' item' : ' itens') + ', total R$ ' + dinheiro(totalValor()));
    barra.classList.toggle('visivel', n > 0 || (!topoVisivel && !rodapeVisivel));
  }

  /* ---------- Tela do pedido ---------- */

  function abrirPedido() {
    nomeEl.value = estado.nome || '';
    dataEl.value = estado.data || '';
    obsEl.value = estado.obs || '';
    dataEl.min = hojeISO();
    erroNome.hidden = true;
    nomeEl.removeAttribute('aria-invalid');
    renderizarPedido();
    abrirDialogo(dlgPedido);
  }

  function renderizarPedido() {
    var foco = document.activeElement && document.activeElement.getAttribute('data-foco');

    if (!estado.linhas.length) {
      linhasEl.replaceChildren(el('li', { class: 'vazio' }, 'Seu pedido está vazio. Toque nos itens do cardápio para adicionar.'));
    } else {
      linhasEl.replaceChildren.apply(linhasEl, linhasNaOrdem().map(function (par) {
        var l = par.linha, i = par.indice;
        var info = itensPorId.get(l.id);
        var item = info.item;
        var sabor = l.sabor ? saboresPorId.get(l.sabor) : null;
        return el('li', { class: 'linha' },
          el('div', { class: 'linha-info' },
            el('span', { class: 'linha-secao' }, info.secao.titulo),
            el('span', { class: 'linha-nome' }, item.nome + (item.detalhe ? ' (' + item.detalhe + ')' : '')),
            sabor ? el('span', { class: 'linha-sabor' }, 'Sabor: ' + sabor.nome) : null),
          el('span', { class: 'linha-valor' }, 'R$ ' + dinheiro(item.preco * l.qtd)),
          el('div', { class: 'stepper' },
            el('button', {
              type: 'button', 'data-foco': i + '-menos',
              'aria-label': (l.qtd === 1 ? 'Remover ' : 'Diminuir ') + item.nome + (sabor ? ' de ' + sabor.nome : ''),
              onclick: function () { mudarQtd(i, -1); }
            }, icone(l.qtd === 1 ? ICONES.lixo : ICONES.menos)),
            el('span', { class: 'stepper-qtd' }, String(l.qtd)),
            el('button', {
              type: 'button', 'data-foco': i + '-mais',
              'aria-label': 'Aumentar ' + item.nome + (sabor ? ' de ' + sabor.nome : ''),
              onclick: function () { mudarQtd(i, 1); }
            }, icone(ICONES.mais)),
            el('span', { class: 'stepper-unit' }, 'R$ ' + dinheiro(item.preco) + ' cada'))
        );
      }));
    }

    totalEl.textContent = 'R$ ' + dinheiro(totalValor());
    btnEnviar.disabled = !estado.linhas.length;
    btnEsvaziar.hidden = !estado.linhas.length;
    notaEl.textContent = estado.linhas.length ? gerarNota() : '';

    if (foco) {
      var alvo = dlgPedido.querySelector('[data-foco="' + foco + '"]') || dlgPedido.querySelector('[data-foco]') || $('fechar-pedido');
      alvo.focus();
    }
  }

  // Mesma ordem do cardápio (e da nota), sem perder a posição original da linha.
  function linhasNaOrdem() {
    var ordem = {};
    var n = 0;
    (menu.secoes || []).forEach(function (secao) {
      (secao.itens || []).forEach(function (item) { ordem[item.id] = n++; });
    });
    return estado.linhas
      .map(function (linha, indice) { return { linha: linha, indice: indice }; })
      .sort(function (a, b) { return (ordem[a.linha.id] - ordem[b.linha.id]) || (a.indice - b.indice); });
  }

  /* ---------- Nota do pedido ---------- */

  function limparTexto(t) { return String(t || '').replace(/`/g, "'").trim(); }

  function centro(t) {
    return ' '.repeat(Math.max(0, Math.floor((LARGURA_NOTA - t.length) / 2))) + t;
  }

  function direita(esquerda, valor) {
    var espacos = LARGURA_NOTA - esquerda.length - valor.length;
    if (espacos < 1) return esquerda + '\n' + ' '.repeat(Math.max(0, LARGURA_NOTA - valor.length)) + valor;
    return esquerda + ' '.repeat(espacos) + valor;
  }

  function quebrar(texto, prefixo, recuo) {
    var linhas = [];
    var atual = prefixo;
    var vazia = true;
    String(texto).split(/\s+/).filter(Boolean).forEach(function (palavra) {
      var tentativa = vazia ? atual + palavra : atual + ' ' + palavra;
      if (tentativa.length <= LARGURA_NOTA || vazia) { atual = tentativa; vazia = false; }
      else { linhas.push(atual); atual = recuo + palavra; }
    });
    linhas.push(atual);
    return linhas;
  }

  function hojeISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function formatarData(iso) {
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var dia = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    return p[2] + '/' + p[1] + '/' + p[0] + ' (' + dia + ')';
  }

  function gerarNota() {
    var L = [];
    var tracos = '-'.repeat(LARGURA_NOTA);
    var agora = new Date();
    var dataHora = agora.toLocaleDateString('pt-BR') + ' ' +
      agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    L.push(centro('KERO MAIS'), centro('Mini bolos vulcão'), tracos);
    L.push('Pedido nº ' + (estado.numero || novoNumero()));
    L.push(dataHora);
    L.push.apply(L, quebrar(limparTexto(estado.nome) || '(sem nome)', 'Cliente: ', '   '));
    if (estado.data) L.push('Para: ' + formatarData(estado.data));
    L.push(tracos);

    var ordenadas = linhasNaOrdem().map(function (par) { return par.linha; });
    (menu.secoes || []).forEach(function (secao) {
      var linhas = ordenadas.filter(function (l) {
        var info = itensPorId.get(l.id);
        return info && info.secao === secao;
      });
      if (!linhas.length) return;
      L.push.apply(L, quebrar(secao.titulo.toUpperCase(), '', ''));
      linhas.forEach(function (l) {
        var item = itensPorId.get(l.id).item;
        var sabor = l.sabor ? saboresPorId.get(l.sabor) : null;
        L.push.apply(L, quebrar(item.nome, l.qtd + 'x ', '   '));
        if (item.detalhe) L.push.apply(L, quebrar(item.detalhe, '   ', '   '));
        if (sabor) L.push.apply(L, quebrar('Sabor: ' + sabor.nome, '   ', '   '));
        L.push(direita('   ' + l.qtd + ' x ' + dinheiro(item.preco), 'R$ ' + dinheiro(item.preco * l.qtd)));
      });
    });

    L.push(tracos);
    var n = totalItens();
    L.push(n + (n === 1 ? ' item' : ' itens'));
    L.push(direita('TOTAL', 'R$ ' + dinheiro(totalValor())));

    var obs = limparTexto(estado.obs);
    if (obs) {
      L.push(tracos);
      obs.split(/\n+/).forEach(function (paragrafo, i) {
        L.push.apply(L, quebrar(paragrafo, i === 0 ? 'Obs.: ' : '', ''));
      });
    }
    return L.join('\n');
  }

  function mensagemPedido() {
    return 'Olá! Quero fazer este pedido:\n\n```\n' + gerarNota() + '\n```\n\nPode confirmar, por favor?';
  }

  function enviarPedido() {
    if (!estado.linhas.length) return;
    if (!limparTexto(nomeEl.value)) {
      erroNome.hidden = false;
      nomeEl.setAttribute('aria-invalid', 'true');
      nomeEl.focus();
      return;
    }
    estado.nome = nomeEl.value;
    salvarEstado();
    window.location.href = 'https://wa.me/' + TELEFONE + '?text=' + encodeURIComponent(mensagemPedido());
  }

  /* ---------- Janelas, aviso rápido ---------- */

  function abrirDialogo(d) {
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
    document.documentElement.classList.add('travado');
  }

  [dlgSabor, dlgPedido].forEach(function (d) {
    d.addEventListener('close', function () {
      if (!dlgSabor.open && !dlgPedido.open) document.documentElement.classList.remove('travado');
    });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
  });

  document.querySelectorAll('[data-fechar]').forEach(function (b) {
    b.addEventListener('click', function () { b.closest('dialog').close(); });
  });

  var tempoToast;
  function mostrarToast(texto) {
    toast.textContent = texto;
    toast.classList.add('visivel');
    clearTimeout(tempoToast);
    tempoToast = setTimeout(function () { toast.classList.remove('visivel'); }, 2200);
  }

  /* ---------- Eventos ---------- */

  btnPedido.addEventListener('click', abrirPedido);
  btnEnviar.addEventListener('click', enviarPedido);
  btnEsvaziar.addEventListener('click', function () {
    if (!window.confirm('Tirar todos os itens do pedido?')) return;
    estado.linhas = [];
    estado.numero = '';
    salvarEstado();
    atualizarTudo();
  });

  nomeEl.addEventListener('input', function () {
    estado.nome = nomeEl.value;
    if (limparTexto(nomeEl.value)) { erroNome.hidden = true; nomeEl.removeAttribute('aria-invalid'); }
    salvarEstado();
    notaEl.textContent = gerarNota();
  });
  dataEl.addEventListener('change', function () {
    estado.data = dataEl.value;
    salvarEstado();
    notaEl.textContent = gerarNota();
  });
  obsEl.addEventListener('input', function () {
    estado.obs = obsEl.value;
    salvarEstado();
    notaEl.textContent = gerarNota();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { topoVisivel = e[0].isIntersecting; atualizarBarra(); })
      .observe($('acoes-topo'));
    new IntersectionObserver(function (e) { rodapeVisivel = e[0].isIntersecting; atualizarBarra(); }, { threshold: 0.2 })
      .observe($('contato'));
  } else {
    topoVisivel = false;
  }

  atualizarBarra();
  carregarMenu();
})();
