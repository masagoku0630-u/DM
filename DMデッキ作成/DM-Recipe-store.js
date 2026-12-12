const DMRecipeStore=(()=>{
 const key='duelmasters.registeredRecipes.v1',file='DM-registered-recipes.json';const sourceURL=new URL(file,document.currentScript.src).href;let bundled=[],fallback=[];
 function validate(data){if(!Array.isArray(data?.recipes))throw Error('DM再現デッキJSONを選択してください');const ids=new Set();for(const r of data.recipes){if(!r||typeof r.recipeId!=='string'||ids.has(r.recipeId)||typeof r.title!=='string'||!r.title.trim()||typeof r.character!=='string'||!['original','advance'].includes(r.format)||['main','hyper','gr'].some(k=>!Array.isArray(r[k])||r[k].some(c=>typeof c.cardNumber!=='string'||!Number.isInteger(c.quantity)||c.quantity<1)))throw Error('レシピの形式が不正です');ids.add(r.recipeId);}return data.recipes;}
 function merge(...lists){const map=new Map();for(const list of lists)for(const r of list){const old=map.get(r.recipeId);if(!old||!old.updatedAt||(r.updatedAt&&r.updatedAt>=old.updatedAt))map.set(r.recipeId,r);}return [...map.values()];}
 function read(){return structuredClone(merge(bundled,validate(JSON.parse(localStorage.getItem(key)||'{"recipes":[]}')),fallback));}
 async function load(legacy=[], {fresh = true} = {}){const response=await CardCatalog.fetch(sourceURL,fresh ? {cache:'no-store'} : undefined);if(!response.ok)throw Error(file+'を読み込めません');bundled=merge(legacy.map(r=>({...r,format:r.format||'advance',character:r.character||'',main:r.main||[],hyper:r.hyper||[],gr:r.gr||[]})),validate(await response.json()));const stored=await BrowserData.fallback(key);fallback=stored?validate(stored):[];return read();}
 async function save(recipe) {
  const saved = {...recipe, recipeId: recipe.recipeId || 'dm-' + crypto.randomUUID(), updatedAt: new Date().toISOString()};
  validate({recipes: [saved]});
  const data = await JsonPublisher.publish('DMデッキ作成/' + file, disk => {
   const recipes = merge(validate(disk), read(), [saved]);
   const next = {...disk, recipes};
   validate(next);
   return next;
  });
  bundled = data.recipes;
  let message = '再現デッキの公開用JSONを上書きしました。';
  try { await BrowserData.save(key, data); }
  catch { message += ' ブラウザ内の控えは更新できませんでした。'; }
  return {recipe: saved, message};
 }
 async function importFile(file){const incoming=validate(JSON.parse(await file.text())),all=merge(read(),incoming);await BrowserData.save(key,{recipes:all});bundled=all;return read();}
 return {load,read,save,importFile,validate};
})();
