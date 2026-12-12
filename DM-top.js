(async () => {
  const goods = new URL('DM商品別フォルダ/DM-goods-top.html', document.baseURI);
  const response = await BrowserData.cachedFetch(goods);
  if (!response.ok) throw Error('商品情報を読み込めませんでした。');
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const products = [];
  for (const card of page.querySelectorAll('.product-card')) {
    const release = card.querySelector('.release-date')?.textContent;
    const match = release?.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
    if (!match) continue;
    const [, year, month, day] = match;
    const title = card.querySelector('h3')?.textContent.trim() || '';
    const image = card.querySelector('img');
    const src = image?.getAttribute('src')?.trim();
    products.push({
      date: year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0'),
      name: image?.alt.trim() || card.dataset.productName || title.replace(/^【[^】]+】\s*/, '').replace(/\s+/g, ' '),
      code: title.match(/^【([^】]+)】/)?.[1],
      image: src ? new URL(src, response.url || goods).href : '',
      category: card.querySelector('.product-type')?.textContent.trim()
    });
  }
  HomeProducts.render(products, goods);
})().catch(console.error);
