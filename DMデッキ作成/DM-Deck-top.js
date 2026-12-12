(() => {
  const $=id=>document.getElementById(id),colors={火:"#ef7777",水:"#83c8ee",自然:"#8bd693",光:"#ffe67a",闇:"#c49be1",ゼロ:"#ddd"};
  function linkFor(deck,recipe=false){
    const a=document.createElement("a"),title=document.createElement("strong"),detail=document.createElement("span");a.className="saved-deck";a.target="_blank";a.rel="noopener noreferrer";a.href=`DM-Deck-menu.html?${recipe?"recipeId":deck.purpose?"preset":"deck"}=${encodeURIComponent(recipe?deck.recipeId:deck.id)}`;title.textContent=recipe?deck.title:deck.name;
    if(!recipe){const civs=(deck.civilizations||[]).filter(c=>colors[c]),palette=civs.map(c=>colors[c]);a.style.background=palette.length>1?`linear-gradient(120deg,${palette.join(",")})`:palette[0]||"#eee";detail.textContent=`${civs.join("/")||"文明なし"} ｜ 作成日 ${new Date(deck.createdAt||deck.updatedAt).toLocaleDateString("ja-JP")}`;}
    else detail.textContent=deck.character||"再現デッキの内容を確認";
    if(recipe)detail.textContent=`${DMDeckRules.formats[DMDeckRules.format(deck)] || "形式不明"} ｜ `+detail.textContent;
    a.append(title,detail);a.addEventListener('click',e=>{e.preventDefault();openDeck(deck,recipe).catch(error=>$('deckJsonStatus').textContent=error.message);});return a;
  }
  let cardMap;
  function openPreviewCard(card, id) {
    const face = card?.sideA || card || {};
    const detail = document.createElement('dialog');
    detail.className = 'dm-preview-card-detail';
    detail.setAttribute('aria-label', face.name || id);
    if (face.image) {
      const image = new Image();
      image.src = face.image;
      image.alt = face.name || id;
      detail.append(image);
    }
    const info = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = face.name || id;
    info.append(title);
    const fields = [
      ['収録パック', DMCardSort.getCardSet(id)], ['カード番号', id],
      ['カードの種類', face.cardTypes || face.cardType], ['コスト', face.cost],
      ['パワー', face.power], ['文明', face.civilization], ['種族', face.race], ['レアリティ', face.rarity],
    ];
    for (const [label, value] of fields) {
      const content = Array.isArray(value) ? value.join(' / ') : String(value ?? '');
      if (!content) continue;
      const row = document.createElement('p');
      const heading = document.createElement('strong');
      heading.textContent = label + '：';
      row.append(heading, content);
      info.append(row);
    }
    detail.append(info);
    const effects = [];
    if (face.effect) effects.push(['効果テキスト', face.effect]);
    if (card?.sideB) effects.push([card.sideB.name || 'B面', card.sideB.effect || '']);
    for (const [label, value] of effects) {
      const section = document.createElement('section');
      section.className = 'dm-preview-card-effect';
      const heading = document.createElement('h3');
      const text = document.createElement('p');
      heading.textContent = label;
      text.textContent = value;
      section.append(heading, text);
      detail.append(section);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '閉じる';
    close.onclick = () => detail.close();
    detail.prepend(close);
    detail.addEventListener('close', () => detail.remove(), {once:true});
    document.body.append(detail);
    detail.showModal();
  }
  async function openDeck(deck,recipe){
    if(!cardMap){const response=await CardCatalog.fetch('../DMカードリスト/DM-cards_data.json');if(!response.ok)throw Error('カードJSONを読み込めません');cardMap=new Map((await CardCatalog.withLocal(await response.json(),'dmCardsDB')).map(c=>[c.cardId,c]));}
    const dialog=document.createElement('dialog');dialog.className='dm-deck-preview';const title=document.createElement('h2');title.textContent=recipe?deck.title:deck.name;const close=document.createElement('button');close.textContent='閉じる';close.onclick=()=>dialog.close();dialog.append(title,close);
    for(const [zone,name] of Object.entries(DMDeckRules.zones)){
      const entries=recipe?(deck[zone]||[]).map(e=>[e.cardNumber,e.quantity]):Object.entries(deck[zone]||{});if(!entries.length)continue;
      const heading=document.createElement('h3');heading.textContent=name+' '+entries.reduce((n,[,q])=>n+q,0)+'枚';dialog.append(heading);const grid=document.createElement('div');grid.className='dm-preview-grid';
      entries.sort(([a],[b])=>Number((cardMap.get(b)?.sideA||cardMap.get(b))?.cost||0)-Number((cardMap.get(a)?.sideA||cardMap.get(a))?.cost||0)||DMCardSort.compare(cardMap.get(a)||{cardId:a},cardMap.get(b)||{cardId:b}));
      for(const [id,n] of entries){
        const card=cardMap.get(id),face=card?.sideA||card||{},button=document.createElement('button'),img=new Image(),count=document.createElement('span');
        img.src=face.image||'';img.alt=face.name||id;img.loading='lazy';count.textContent=n+'枚';
        button.append(img,count);
        button.onclick=()=>openPreviewCard(card,id);
        grid.append(button);
      }
      dialog.append(grid);
    }
    const edit=document.createElement('a');edit.textContent=recipe?'このレシピから作成':deck.purpose?'この構成で作成':'このデッキを編集';edit.href='DM-Deck-menu.html?'+(recipe?'recipeId='+encodeURIComponent(deck.recipeId):(deck.purpose?'preset=':'deck=')+encodeURIComponent(deck.id));edit.target='_blank';edit.rel='noopener noreferrer';dialog.append(edit);
    if(recipe){
      if(deck.photos?.length){const viewport=document.createElement('div'),track=document.createElement('div');viewport.className='dm-recipe-photos';track.className='dm-recipe-photo-track';for(let n=0;n<2;n++){const group=document.createElement('div');group.className='dm-recipe-photo-group';for(const src of deck.photos){const img=new Image();img.src=src;img.alt=deck.title+'の写真';group.append(img);}track.append(group);}viewport.append(track);dialog.append(viewport);}
      for(const video of deck.videos||[]){const b=document.createElement('button');b.textContent=video.title||'動画';if(video.thumbnail){const img=new Image();img.src=video.thumbnail;img.alt='';img.style.width='160px';b.prepend(img);}b.onclick=()=>{const d=document.createElement('dialog'),v=document.createElement('video'),close=document.createElement('button');v.src=video.src;v.poster=video.thumbnail||'';v.controls=true;v.playsInline=true;v.style.width='min(800px,75vw)';close.textContent='閉じる';close.onclick=()=>d.close();d.append(v,close);document.body.append(d);d.onclose=()=>{v.pause();d.remove();};d.showModal();};dialog.append(b);}
    }
    dialog.onclick=e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();};dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
  }
  function render(){
    try{
      const decks=DMDeckStore.read().sort((a,b)=>(a.createdAt||a.updatedAt).localeCompare(b.createdAt||b.updatedAt));
      const normal = decks.filter(d => !d.purpose);
      const matches=normal.filter(d=>(!$("savedFormat").value||DMDeckRules.format(d)===$("savedFormat").value)
        &&(!$("savedCiv").value||(d.civilizations||[]).includes($("savedCiv").value)));
      const list=$("savedDeckList");
      list.replaceChildren(...matches.map(d=>linkFor(d)));
      if(!matches.length)list.textContent=normal.length?"絞り込みに一致するデッキはありません。":"保存したデッキはまだありません。";
      for (const purpose of ['template', 'constructed']) {
        const target = $(purpose + 'DeckList');
        const entries = decks.filter(deck => deck.purpose === purpose);
        target.replaceChildren(...entries.map(deck => linkFor(deck)));
        if (!entries.length) target.textContent = '登録済みのデッキはありません。';
      }
    }catch(e){$("deckJsonStatus").textContent=e.message;}
  }
  for(const id of ["savedFormat","savedCiv"])$(id).addEventListener("change",render);
  let loading=false;
  async function refresh(){if(loading)return;loading=true;try{await DMDeckStore.load();$("deckJsonStatus").textContent="";render();}catch(e){$("deckJsonStatus").textContent=e.message;render();}finally{loading=false;}}
  window.addEventListener("pageshow",refresh);window.addEventListener("storage",render);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
  $("importDeckJson").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{await DMDeckStore.importFile(file);render();$("deckJsonStatus").textContent="デッキJSONを読み込みました。";}catch(error){$("deckJsonStatus").textContent=error.message;}finally{e.target.value="";}});
  if ($("recipeList") && $("recipeStatus")) {
    DMDeckRecipes.load({fresh: false}).then(recipes=>{$("recipeList").replaceChildren(...recipes.map(r=>linkFor(r,true)));$("recipeStatus").textContent=recipes.length?"レシピを選ぶと画像付きの内容確認を開きます。":"再現デッキはまだ登録されていません。";}).catch(e=>$("recipeStatus").textContent=e.message);
  }
  refresh();
})();
