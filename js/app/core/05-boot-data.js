/* ═══ Загрузка блоков и миграция медиа без привязки к DOM ═══ */
  function loadBlocks(deps){
    const read = deps.readBlocks();
    let list;
    if(read.ok){
      list = read.blocks;
    } else {
      list = (deps.samples || []).map(s => deps.makeBlock(s.type, s.title, {
        title:s.title, links:s.links, stats:s.stats || [10,10,10,10,10,10],
        props:s.props || {}, res:deps.sanitizeRes(s.res), text:s.text || ''
      }));
    }
    const bgChanged = !!deps.ensureBgProp(list);
    return {
      ok:read.ok,
      blocks:list,
      bgChanged,
      collapsed:new Set(list.map(b => b.id))
    };
  }

  function migrateMedia(deps){
    return deps.loadAllMedia().then(() => {
      let migrated = false;
      (deps.blocks || []).forEach(b => {
        if(b.data && (b.kind === 'image' || b.kind === 'doc') && !b.dataKey){
          const key = 'media_' + b.id;
          deps.mediaCache[key] = b.data;
          deps.idbPut(key, b.data);
          b.dataKey = key;
          b.data = '';
          migrated = true;
        }
      });
      (deps.maps || []).forEach(m => {
        if(m.bg && !m.bgKey){
          const key = 'mapbg_' + m.id;
          deps.mediaCache[key] = m.bg;
          deps.idbPut(key, m.bg);
          m.bgKey = key;
          m.bg = '';
          migrated = true;
        }
      });
      if(migrated){ deps.persistBlocks(); deps.saveMap(); }
      return migrated;
    });
  }

  window.ShiraBootData = { loadBlocks, migrateMedia };

export { loadBlocks, migrateMedia };
