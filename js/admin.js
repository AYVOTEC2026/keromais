/* Admin do cardápio: lê e grava o menu.json no repositório do GitHub. */
(function () {
  'use strict';

  var DONO = 'AYVOTEC2026';
  var REPO = 'keromais';
  var ARQUIVO = 'menu.json';
  var RAMO = 'main';
  var API = 'https://api.github.com/repos/' + DONO + '/' + REPO + '/contents/' + ARQUIVO;
  var CHAVE_TOKEN = 'keromais-admin-token';

  var KM = window.KM;
  var el = KM.el, dinheiro = KM.dinheiro, icone = KM.icone, ICONES = KM.ICONES;

  var $ = function (id) { return document.getElementById(id); };
  var telaEntrar = $('tela-entrar');
  var formEntrar = $('form-entrar');
  var campoToken = $('campo-token');
  var btnEntrar = $('btn-entrar');
  var erroEntrar = $('erro-entrar');
  var telaEditor = $('tela-editor');
  var editor = $('editor');
  var barraSalvar = $('barra-salvar');
  var btnSalvar = $('btn-salvar');
  var statusEl = $('status');
  var btnSair = $('btn-sair');
  var carregando = $('carregando');

  var token = '';
  try { token = localStorage.getItem(CHAVE_TOKEN) || ''; } catch (e) { /* ignora */ }
  var menu = null;
  var sha = null;
  var alterado = false;

  /* ---------- GitHub ---------- */

  function base64ParaTexto(b64) {
    var bin = atob(String(b64).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function textoParaBase64(texto) {
    var bytes = new TextEncoder().encode(texto);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function chamarApi(metodo, corpo) {
    var cabecalhos = {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (corpo) cabecalhos['Content-Type'] = 'application/json';
    return fetch(API + (metodo === 'GET' ? '?ref=' + RAMO : ''), {
      method: metodo,
      headers: cabecalhos,
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (dados) {
        return { status: r.status, ok: r.ok, dados: dados };
      });
    });
  }

  /* ---------- Entrar e sair ---------- */

  function mostrarEntrar(mensagem) {
    carregando.hidden = true;
    telaEditor.hidden = true;
    barraSalvar.hidden = true;
    btnSair.hidden = true;
    telaEntrar.hidden = false;
    erroEntrar.hidden = !mensagem;
    erroEntrar.textContent = mensagem || '';
    btnEntrar.disabled = false;
    btnEntrar.textContent = 'Entrar';
  }

  function carregarDoGithub() {
    btnEntrar.disabled = true;
    btnEntrar.textContent = 'Conferindo…';
    return chamarApi('GET').then(function (r) {
      if (r.status === 401) {
        esquecerToken();
        return mostrarEntrar('Chave inválida ou expirada. Confira e cole de novo.');
      }
      if (!r.ok) {
        return mostrarEntrar('Não foi possível abrir o cardápio (erro ' + r.status + '). Confira se a chave tem acesso ao repositório "' + REPO + '".');
      }
      try { localStorage.setItem(CHAVE_TOKEN, token); } catch (e) { /* ignora */ }
      sha = r.dados.sha;
      menu = normalizar(JSON.parse(base64ParaTexto(r.dados.content)));
      alterado = false;
      mostrarEditor();
    }).catch(function () {
      mostrarEntrar('Sem conexão com a internet. Tente de novo.');
    });
  }

  function esquecerToken() {
    token = '';
    try { localStorage.removeItem(CHAVE_TOKEN); } catch (e) { /* ignora */ }
  }

  formEntrar.addEventListener('submit', function (e) {
    e.preventDefault();
    token = campoToken.value.trim();
    if (token) carregarDoGithub();
  });

  btnSair.addEventListener('click', function () {
    if (alterado && !window.confirm('Você tem alterações não salvas. Sair mesmo assim?')) return;
    alterado = false;
    esquecerToken();
    campoToken.value = '';
    mostrarEntrar();
  });

  /* ---------- Dados ---------- */

  function novoId(prefixo) {
    return prefixo + '-' + Math.random().toString(36).slice(2, 8);
  }

  function normalizar(m) {
    m = m || {};
    m.sabores = Array.isArray(m.sabores) ? m.sabores : [];
    m.secoes = Array.isArray(m.secoes) ? m.secoes : [];
    m.sabores.forEach(function (s) {
      s.id = s.id || novoId('sabor');
      s.estilo = KM.ESTILOS[s.estilo] ? s.estilo : 'chocolate';
      s.ativo = s.ativo !== false;
    });
    m.secoes.forEach(function (secao) {
      secao.id = secao.id || novoId('secao');
      secao.descricao = secao.descricao || '';
      secao.itens = Array.isArray(secao.itens) ? secao.itens : [];
      secao.itens.forEach(function (it) {
        it.id = it.id || novoId('item');
        it.detalhe = it.detalhe || '';
        it.sabor = !!it.sabor;
        it.ativo = it.ativo !== false;
      });
    });
    return m;
  }

  function paraSalvar() {
    return {
      sabores: menu.sabores.map(function (s) {
        return { id: s.id, nome: s.nome.trim(), estilo: s.estilo, ativo: s.ativo };
      }),
      secoes: menu.secoes.map(function (secao) {
        return {
          id: secao.id,
          titulo: secao.titulo.trim(),
          descricao: secao.descricao.trim(),
          itens: secao.itens.map(function (it) {
            return { id: it.id, nome: it.nome.trim(), detalhe: it.detalhe.trim(), preco: it.preco, sabor: it.sabor, ativo: it.ativo };
          })
        };
      })
    };
  }

  function lerPreco(texto) {
    var t = String(texto).replace(/R\$|\s/g, '');
    if (!t) return null;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    var n = Number(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  }

  /* ---------- Editor ---------- */

  function mostrarEditor() {
    carregando.hidden = true;
    telaEntrar.hidden = true;
    telaEditor.hidden = false;
    barraSalvar.hidden = false;
    btnSair.hidden = false;
    renderizar();
    status('Nenhuma alteração.');
    atualizarBotao();
  }

  function marcarAlterado() {
    alterado = true;
    atualizarBotao();
    status('Alterações não salvas.');
  }

  function atualizarBotao() {
    btnSalvar.disabled = !alterado;
  }

  function status(texto, tipo, acao) {
    statusEl.className = 'status' + (tipo ? ' ' + tipo : '');
    statusEl.replaceChildren(texto);
    if (acao) statusEl.append(' ', el('button', { type: 'button', onclick: acao.funcao }, acao.texto));
  }

  function renderizar(focarCaminho) {
    var filhos = [painelSabores()].concat(menu.secoes.map(function (s, i) { return painelSecao(s, i); }));
    filhos.push(el('button', {
        type: 'button',
        class: 'btn-sec adicionar-secao',
        onclick: function () {
          menu.secoes.push({ id: novoId('secao'), titulo: '', descricao: '', itens: [] });
          marcarAlterado();
          renderizar('secoes.' + (menu.secoes.length - 1) + '.titulo');
        }
      }, icone(ICONES.mais), 'Adicionar seção'));
    editor.replaceChildren.apply(editor, filhos);
    if (focarCaminho) {
      var alvo = editor.querySelector('[data-caminho="' + focarCaminho + '"]');
      if (alvo) { alvo.focus(); alvo.scrollIntoView({ block: 'center' }); }
    }
  }

  function campoTexto(rotulo, objeto, chave, caminho, extras) {
    var input = el('input', Object.assign({
      type: 'text',
      value: objeto[chave] || '',
      'data-caminho': caminho,
      oninput: function (e) {
        objeto[chave] = e.target.value;
        e.target.removeAttribute('aria-invalid');
        marcarAlterado();
        if (extras && extras.aoMudar) extras.aoMudar(e.target.value);
      }
    }, extras && extras.atributos));
    return el('label', { class: 'campo' }, rotulo, input);
  }

  function campoPreco(item, caminho) {
    var input = el('input', {
      type: 'text',
      inputmode: 'decimal',
      value: Number.isFinite(item.preco) ? dinheiro(item.preco) : '',
      placeholder: '0,00',
      'data-caminho': caminho,
      oninput: function (e) {
        var v = lerPreco(e.target.value);
        item.preco = v == null ? NaN : v;
        e.target.removeAttribute('aria-invalid');
        marcarAlterado();
      },
      onblur: function (e) {
        if (Number.isFinite(item.preco)) e.target.value = dinheiro(item.preco);
      }
    });
    return el('label', { class: 'campo' }, 'Preço (R$)', input);
  }

  function caixa(rotulo, valor, aoMudar) {
    return el('label', { class: 'check' },
      el('input', {
        type: 'checkbox',
        checked: valor,
        onchange: function (e) { aoMudar(e.target.checked); marcarAlterado(); }
      }),
      rotulo);
  }

  function acoes(lista, indice, descricao) {
    function mover(delta) {
      var destino = indice + delta;
      if (destino < 0 || destino >= lista.length) return;
      var x = lista.splice(indice, 1)[0];
      lista.splice(destino, 0, x);
      marcarAlterado();
      renderizar();
    }
    return el('div', { class: 'acoes' },
      el('button', { type: 'button', 'aria-label': 'Mover ' + descricao + ' para cima', disabled: indice === 0, onclick: function () { mover(-1); } }, icone(ICONES.subir)),
      el('button', { type: 'button', 'aria-label': 'Mover ' + descricao + ' para baixo', disabled: indice === lista.length - 1, onclick: function () { mover(1); } }, icone(ICONES.descer)),
      el('button', {
        type: 'button', class: 'remover', 'aria-label': 'Remover ' + descricao,
        onclick: function () {
          if (!window.confirm('Remover ' + descricao + '?')) return;
          lista.splice(indice, 1);
          marcarAlterado();
          renderizar();
        }
      }, icone(ICONES.lixo)));
  }

  function nomeOu(texto, padrao) {
    return texto && texto.trim() ? '"' + texto.trim() + '"' : padrao;
  }

  /* Sabores */

  function painelSabores() {
    return el('section', { class: 'painel' },
      el('div', { class: 'painel-topo' }, el('h2', null, 'Sabores')),
      el('p', { class: 'ajuda' }, 'Aparecem no topo do cardápio. Nos itens com "Escolher sabor" marcado, o cliente escolhe um destes sabores.'),
      el('ul', { class: 'lista' }, menu.sabores.map(linhaSabor)),
      el('button', {
        type: 'button',
        class: 'btn-sec',
        onclick: function () {
          menu.sabores.push({ id: novoId('sabor'), nome: '', estilo: 'chocolate', ativo: true });
          marcarAlterado();
          renderizar('sabores.' + (menu.sabores.length - 1) + '.nome');
        }
      }, icone(ICONES.mais), 'Adicionar sabor'));
  }

  function linhaSabor(sabor, i) {
    var desenho = el('span', { class: 'mini-bolo', 'aria-hidden': 'true' });
    desenho.innerHTML = KM.boloSVG();
    KM.aplicarEstilo(desenho, sabor.estilo);

    var seletor = el('select', {
      onchange: function (e) {
        sabor.estilo = e.target.value;
        KM.aplicarEstilo(desenho, sabor.estilo);
        marcarAlterado();
      }
    }, Object.keys(KM.ESTILOS).map(function (k) {
      return el('option', { value: k, selected: k === sabor.estilo }, KM.ESTILOS[k].rotulo);
    }));

    var li = el('li', { class: 'ed ed-sabor' + (sabor.ativo ? '' : ' oculto') },
      desenho,
      el('div', { class: 'campos-sabor' },
        campoTexto('Nome do sabor', sabor, 'nome', 'sabores.' + i + '.nome'),
        el('label', { class: 'campo' }, 'Cor do desenho', seletor)),
      el('div', { class: 'rodape-ed' },
        el('div', { class: 'opcoes' },
          caixa('Mostrar no site', sabor.ativo, function (v) { sabor.ativo = v; li.classList.toggle('oculto', !v); })),
        acoes(menu.sabores, i, 'o sabor ' + nomeOu(sabor.nome, 'sem nome'))));
    return li;
  }

  /* Seções e itens */

  function painelSecao(secao, i) {
    var titulo = el('h2', null, secao.titulo || 'Nova seção');
    return el('section', { class: 'painel' },
      el('div', { class: 'painel-topo' }, titulo, acoes(menu.secoes, i, 'a seção ' + nomeOu(secao.titulo, 'sem título'))),
      el('div', { class: 'campos-secao' },
        campoTexto('Título da seção', secao, 'titulo', 'secoes.' + i + '.titulo', {
          aoMudar: function (v) { titulo.textContent = v || 'Nova seção'; }
        }),
        campoTexto('Descrição (opcional)', secao, 'descricao', 'secoes.' + i + '.descricao')),
      el('ul', { class: 'lista' }, secao.itens.map(function (item, j) { return linhaItem(secao, i, item, j); })),
      el('button', {
        type: 'button',
        class: 'btn-sec',
        onclick: function () {
          secao.itens.push({ id: novoId('item'), nome: '', detalhe: '', preco: NaN, sabor: false, ativo: true });
          marcarAlterado();
          renderizar('secoes.' + i + '.itens.' + (secao.itens.length - 1) + '.nome');
        }
      }, icone(ICONES.mais), 'Adicionar item'));
  }

  function linhaItem(secao, i, item, j) {
    var base = 'secoes.' + i + '.itens.' + j;
    var li = el('li', { class: 'ed' + (item.ativo ? '' : ' oculto') },
      el('div', { class: 'campos-item' },
        campoTexto('Nome', item, 'nome', base + '.nome'),
        campoTexto('Detalhe (opcional)', item, 'detalhe', base + '.detalhe', { atributos: { placeholder: 'Ex.: 4 unidades' } }),
        campoPreco(item, base + '.preco')),
      el('div', { class: 'rodape-ed' },
        el('div', { class: 'opcoes' },
          caixa('Escolher sabor', item.sabor, function (v) { item.sabor = v; }),
          caixa('Mostrar no site', item.ativo, function (v) { item.ativo = v; li.classList.toggle('oculto', !v); })),
        acoes(secao.itens, j, 'o item ' + nomeOu(item.nome, 'sem nome'))));
    return li;
  }

  /* ---------- Salvar ---------- */

  function validar() {
    for (var i = 0; i < menu.sabores.length; i++) {
      if (!String(menu.sabores[i].nome || '').trim()) return { caminho: 'sabores.' + i + '.nome', msg: 'Falta o nome de um sabor.' };
    }
    for (var s = 0; s < menu.secoes.length; s++) {
      var secao = menu.secoes[s];
      if (!String(secao.titulo || '').trim()) return { caminho: 'secoes.' + s + '.titulo', msg: 'Falta o título de uma seção.' };
      for (var j = 0; j < secao.itens.length; j++) {
        var it = secao.itens[j];
        if (!String(it.nome || '').trim()) return { caminho: 'secoes.' + s + '.itens.' + j + '.nome', msg: 'Falta o nome de um item em "' + secao.titulo + '".' };
        if (!Number.isFinite(it.preco) || it.preco <= 0) return { caminho: 'secoes.' + s + '.itens.' + j + '.preco', msg: 'Confira o preço de "' + it.nome + '".' };
      }
    }
    return null;
  }

  function recarregar() {
    if (alterado && !window.confirm('Recarregar vai descartar as alterações daqui. Continuar?')) return;
    alterado = false;
    carregando.hidden = false;
    telaEditor.hidden = true;
    carregarDoGithub();
  }

  btnSalvar.addEventListener('click', function () {
    var problema = validar();
    if (problema) {
      status(problema.msg, 'erro');
      var campo = editor.querySelector('[data-caminho="' + problema.caminho + '"]');
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); campo.scrollIntoView({ block: 'center' }); }
      return;
    }

    btnSalvar.disabled = true;
    status('Salvando…');
    var conteudo = JSON.stringify(paraSalvar(), null, 2) + '\n';

    chamarApi('PUT', {
      message: 'Atualiza cardápio pelo admin',
      content: textoParaBase64(conteudo),
      sha: sha,
      branch: RAMO
    }).then(function (r) {
      if (r.ok) {
        sha = r.dados.content.sha;
        alterado = false;
        atualizarBotao();
        status('Publicado! O site atualiza em cerca de 1 minuto.', 'ok');
        return;
      }
      atualizarBotao();
      if (r.status === 409 || r.status === 422) {
        status('O cardápio foi alterado em outro aparelho.', 'erro', { texto: 'Recarregar', funcao: recarregar });
      } else if (r.status === 401) {
        status('A chave expirou. Toque em Sair e entre com uma chave nova.', 'erro');
      } else if (r.status === 403 || r.status === 404) {
        status('Esta chave não tem permissão para salvar.', 'erro');
      } else {
        status('Não foi possível salvar (erro ' + r.status + '). Tente de novo.', 'erro');
      }
    }).catch(function () {
      atualizarBotao();
      status('Sem conexão. Nada foi salvo; tente de novo.', 'erro');
    });
  });

  window.addEventListener('beforeunload', function (e) {
    if (!alterado) return;
    e.preventDefault();
    e.returnValue = '';
  });

  /* ---------- Início ---------- */

  if (token) carregarDoGithub();
  else mostrarEntrar();
})();
