(() => {
  const productPage = new URL('DM-goods-top.html', document.currentScript.src);
  const form = document.getElementById('editor');
  const fields = form.elements;
  const selector = document.getElementById('existing');
  const preview = document.getElementById('preview');
  const download = document.getElementById('export');
  const upload = document.getElementById('import');
  const status = document.getElementById('status');
  const categories = {booster: 'ブースターパック', deck: '構築済みデッキ', pr: 'プロモーション'};
  const cardPattern = /<article\b[^>]*class="[^"]*\bproduct-card\b[^"]*"[^>]*>[\s\S]*?<\/article>/g;
  const sectionPattern = /(<!-- DM-PRODUCTS-START -->)([\s\S]*?)(<!-- DM-PRODUCTS-END -->)/;
  const text = (node, selector) => node.querySelector(selector)?.textContent.trim() || '';
  const rows = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const codeFor = value => String(value || '').normalize('NFKC').trim().replace(/^【(.*)】$/, '$1').toUpperCase();
  const setLines = (node, lines) => lines.forEach((line, index) => {
    if (index) node.append(document.createElement('br'));
    node.append(line);
  });
  const downloadName = 'DM-goods-top.html';
  const records = (operation, write = false) =>
    BrowserData.request('dm.productHtmlDrafts', 'products', operation, {keyPath: 'code', write});

  function readCard(card) {
    const heading = card.querySelector('h3');
    const marker = heading?.textContent.match(/【([^】]+)】/);
    const title = (heading?.innerHTML || '').replace(/<br\b[^>]*>/gi, '\n');
    const decoded = new DOMParser().parseFromString(title, 'text/html').body.textContent;
    const name = rows(decoded.replace(/【[^】]+】/, '')).join(' ');
    const image = card.querySelector('img');
    const releaseText = text(card, '.release-date');
    const date = releaseText.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
    const type = card.querySelector('.product-type');
    const price = card.querySelector('.price strong')?.cloneNode(true);
    price?.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    return {
      code: codeFor(marker?.[1]), name: image?.alt.trim() || card.dataset.productName || name,
      title: rows(decoded.replace(/【[^】]+】/, '')).join('\n'),
      image: image?.getAttribute('src') || '', link: card.querySelector('.product-link')?.getAttribute('href') || '',
      category: Object.keys(categories).find(key => type?.classList.contains(key)) || 'pr',
      date: date ? `${date[1]}-${date[2].padStart(2, '0')}-${date[3].padStart(2, '0')}` : '',
      releaseText, price: rows(price?.textContent).join('\n')
    };
  }

  function parse(html) {
    const page = new DOMParser().parseFromString(html, 'text/html');
    return [...page.querySelectorAll('#goodsList .product-card')].map(readCard);
  }

  function safeReference(value, image = false) {
    if (!value) return '';
    if (image && /^data:image\/(?:webp|jpeg|png|gif|avif);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (!['http:', 'https:'].includes(new URL(value, productPage).protocol)) {
      throw Error(image ? '画像はHTTP(S)のURLまたは相対パスで指定してください。' : 'リンク先はHTTP(S)のURLまたは相対パスで指定してください。');
    }
    return value;
  }

  function productMarkup(product) {
    const template = document.createElement('template');
    template.innerHTML = `<article class="product-card"><a class="product-link" target="_blank" rel="noopener noreferrer">
      <div class="product-image"></div><div class="product-type"></div>
      <div class="product-info"><h3></h3><div class="release-date"></div>
      <p class="price">希望小売価格<br><strong></strong></p></div></a></article>`;
    const card = template.content.firstElementChild;
    card.querySelector('a').setAttribute('href', product.link);
    const art = card.querySelector('.product-image');
    if (product.image) {
      const image = document.createElement('img');
      image.setAttribute('src', product.image);
      image.alt = product.name;
      art.append(image);
    } else {
      art.classList.add('product-image-placeholder');
      const mark = document.createElement('span');
      mark.className = 'placeholder-mark';
      mark.textContent = product.code;
      art.append(mark, document.createTextNode('商品画像未登録'));
      card.dataset.productName = product.name;
    }
    const type = card.querySelector('.product-type');
    type.classList.add(product.category);
    type.textContent = categories[product.category];
    setLines(card.querySelector('h3'), [`【${product.code}】`, ...rows(product.title || product.name)]);
    card.querySelector('.release-date').textContent = product.releaseText;
    if (product.price) setLines(card.querySelector('strong'), rows(product.price));
    else card.querySelector('.price').remove();
    return card.outerHTML;
  }

  async function init() {
    const response = await fetch(productPage, {cache: 'no-cache'});
    if (!response.ok) throw Error('商品一覧HTMLを読み込めませんでした。');
    const source = await response.text();
    if (!sectionPattern.test(source)) throw Error('商品一覧の書き出し位置がありません。');
    const published = new Map(parse(source).filter(row => row.code).map(row => [row.code, row]));
    const drafts = new Map((await records(store => store.getAll())).map(row => [row.code, row]));
    const all = () => new Map([...published, ...drafts]);
    let current = '';

    function showImage() {
      preview.replaceChildren();
      if (!fields.image.value) return;
      try {
        const image = document.createElement('img');
        image.src = new URL(safeReference(fields.image.value, true), productPage);
        image.alt = '表紙プレビュー';
        preview.append(image);
      } catch (error) {
        status.textContent = error.message;
      }
    }

    function refresh() {
      const products = [...all().values()].sort((a, b) => a.code.localeCompare(b.code, 'ja', {numeric: true}));
      selector.replaceChildren(new Option('新規登録', ''), ...products.map(row =>
        new Option(`${row.code} ${row.name}`, row.code)));
      selector.value = current;
      const category = fields.category.value;
      const presets = new Set(products.filter(row => row.category === category).map(row => row.price).filter(Boolean));
      fields.pricePreset.replaceChildren(new Option('選択してください', ''), ...[...presets].map(price =>
        new Option(rows(price).join(' ／ '), price)));
    }

    function edit(code) {
      current = code;
      const product = all().get(code);
      form.reset();
      for (const name of ['category', 'code', 'name', 'title', 'image', 'link', 'date', 'releaseText', 'price']) {
        if (product) fields[name].value = product[name];
      }
      fields.code.readOnly = Boolean(product);
      refresh();
      showImage();
    }

    async function perform(operation) {
      for (const control of [selector, fields.fields, upload, download]) control.disabled = true;
      try { await operation(); }
      catch (error) { status.textContent = error.message; }
      finally {
        for (const control of [selector, fields.fields, upload, download]) control.disabled = false;
      }
    }

    selector.addEventListener('change', () => edit(selector.value));
    fields.category.addEventListener('change', refresh);
    fields.image.addEventListener('change', showImage);
    document.getElementById('useDetailLink').addEventListener('click', () => {
      const code = codeFor(fields.code.value);
      if (!code) {
        fields.code.reportValidity();
        return;
      }
      fields.link.value = downloadName + '?' + new URLSearchParams({product: code});
    });
    fields.pricePreset.addEventListener('change', () => {
      if (fields.pricePreset.value) fields.price.value = fields.pricePreset.value;
    });
    fields.date.addEventListener('change', () => {
      const date = fields.date.value;
      const weekday = '日月火水木金土'[new Date(date).getUTCDay()];
      fields.releaseText.value = date ? `${date.replaceAll('-', '/')}(${weekday}) 発売` : '';
    });
    fields.cover.addEventListener('change', () => {
      const file = fields.cover.files[0];
      if (!file) return;
      perform(async () => {
        fields.image.value = await CardCatalog.readCardImage(file);
        fields.cover.value = '';
        showImage();
      });
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      perform(async () => {
        const product = Object.fromEntries(['category', 'code', 'name', 'title', 'image', 'link', 'date',
          'releaseText', 'price'].map(name => [name, fields[name].value.trim()]));
        product.code = codeFor(product.code);
        if (!product.code || !product.name) throw Error('商品番号と商品名を入力してください。');
        if (!current && published.has(product.code)) throw Error('同じ商品番号がすでに登録されています。');
        safeReference(product.link);
        safeReference(product.image, true);
        await records(store => current ? store.put(product) : store.add(product), true);
        drafts.set(product.code, product);
        edit(product.code);
        status.textContent = '下書きを保存しました。公開時は商品一覧HTMLを書き出してください。';
      });
    });
    upload.addEventListener('change', () => {
      const file = upload.files[0];
      if (!file) return;
      perform(async () => {
        try {
          const incoming = parse(await file.text());
          const codes = new Set();
          if (!incoming.length) throw Error('商品一覧HTMLに商品がありません。');
          for (const product of incoming) {
            if (!product.code || !product.name || codes.has(product.code)) throw Error('商品番号の空欄・重複を確認してください。');
            safeReference(product.link);
            safeReference(product.image, true);
            codes.add(product.code);
          }
          await records(store => {
            let request;
            for (const product of incoming) request = store.put(product);
            return request;
          }, true);
          for (const product of incoming) drafts.set(product.code, product);
          edit(current);
          status.textContent = `${incoming.length}件を下書きに取り込みました。`;
        } finally { upload.value = ''; }
      });
    });
    download.addEventListener('click', () => {
      perform(async () => {
        const saved = new Map((await records(store => store.getAll())).map(row => [row.code, row]));
        const html = source.replace(sectionPattern, (_, start, section, end) => {
          const updated = section.replace(cardPattern, markup => {
            const card = new DOMParser().parseFromString(markup, 'text/html').querySelector('article');
            const code = readCard(card).code;
            const edit = saved.get(code);
            if (!edit) return markup;
            saved.delete(code);
            return productMarkup(edit);
          });
          return start + updated + [...saved.values()].map(productMarkup).join('\n') + '\n' + end;
        });
        const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
        const link = document.createElement('a');
        link.href = url;
        link.download = downloadName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = '保存済みの商品一覧HTMLを書き出しました。';
      });
    });
    edit('');
    for (const control of [selector, fields.fields, upload, download]) control.disabled = false;
  }

  init().catch(error => { status.textContent = error.message; });
})();
