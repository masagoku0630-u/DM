const DMDeckStore = (() => {
  const purposes = {template: 'デッキテンプレート', constructed: '構築済みデッキ', practice: '練習対戦用デッキ'};
  const key = "duelmasters.savedDecks.v1", fileName = "DM-decks_data.json";
  const sourceURL = new URL(fileName, document.currentScript.src).href;
  let bundled = [], fallback = [];
  function validate(data) {
    const map = value => value && typeof value === "object" && !Array.isArray(value);
    if (!Array.isArray(data) || data.some(d => !map(d) || typeof d.id !== "string" || !d.id || typeof d.name !== "string" || d.game !== "DM" || (d.format !== undefined && !["original","advance"].includes(d.format)) || !Array.isArray(d.civilizations) || typeof d.updatedAt !== "string" || !Number.isFinite(Date.parse(d.updatedAt)) || !map(d.main) || !map(d.hyper) || !map(d.gr) || [d.main,d.hyper,d.gr].some(m => Object.values(m).some(q => !Number.isInteger(q) || q < 1)))) throw new Error("デュエル・マスターズのデッキJSONではありません。");
    if (new Set(data.map(d=>d.id)).size !== data.length) throw new Error("デッキIDが重複しています。");
    if (data.some(deck => deck.purpose !== undefined && !Object.hasOwn(purposes, deck.purpose))) {
      throw new Error("デッキの用途が正しくありません。");
    }
    return data;
  }
  function merge(a,b) {
    const result = new Map(a.map(d=>[d.id,d]));
    for (const d of b) if (!result.has(d.id) || Date.parse(d.updatedAt) > Date.parse(result.get(d.id).updatedAt)) result.set(d.id,d);
    return [...result.values()];
  }
  function read() { return structuredClone(merge(merge(bundled, fallback), validate(JSON.parse(localStorage.getItem(key) || "[]")))); }
  async function load() {
    const response = await fetch(sourceURL, { cache: "no-store" });
    if (!response.ok) throw new Error(fileName + "を読み込めませんでした。");
    bundled = validate(await response.json());
    fallback = validate((await BrowserData.fallback(key)) || []);
    return read();
  }
  async function publish(data) {
    return JsonPublisher.publish("DMデッキ作成/" + fileName, disk => validate(merge(validate(disk), validate(data))));
  }
  async function save(deck) {
    const all = read(), saved = {...deck,id:deck.id || crypto.randomUUID(),updatedAt:new Date().toISOString()};
    const index = all.findIndex(d=>d.id===saved.id);
    const previous=index<0?null:all[index];
    saved.createdAt=previous?.createdAt||previous?.updatedAt||saved.updatedAt;
    saved.editHistory=[...new Set([...(previous?.editHistory||[]),previous?.updatedAt,saved.updatedAt].filter(Boolean))];
    if(index<0) all.push(saved); else all[index]=saved;
    const updatePublic = deck.purpose || await JsonPublisher.useProjectFolder();
    const published = updatePublic ? await publish(all) : all;
    const message = updatePublic ? "公開用JSONを上書き保存しました。" : "このブラウザにデッキを保存しました。";
    // JSONへの書き出し完了後、同じブラウザでの画面移動用に控えを残す。
    if (updatePublic) bundled=published;
    try {
      await BrowserData.save(key,published);
      fallback = published;
    }
    catch (error) {
      if (!updatePublic) throw error;
      return {deck:structuredClone(saved),message:message+" ブラウザの控えは更新できませんでした。トップでJSONを読み込んでください。"};
    }
    return {deck:structuredClone(saved),message};
  }
  async function importFile(file) {
    const incoming=validate(JSON.parse(await file.text()));
    const all=merge(read(),incoming);
    await BrowserData.save(key,all); bundled=all;
    return all;
  }
  return {read,load,save,importFile,purposes,exportJson:()=>publish(read())};
})();

