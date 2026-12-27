/* ═══ Печатные мелочи: кандидаты, палатки инициативы и НПС ═══ */
const PrintKitTents = {
  create(ctx){
    const { selected, initCandidates, npcCandidates, npcNote } = ctx;

    function pcBlocks(){
      return (typeof blocks !== 'undefined' && Array.isArray(blocks))
        ? blocks.filter(b => b && b.type === 'pc')
        : [];
    }
    function initBlankCount(){
      const el = document.getElementById('pkInitBlank');
      const n = Number(el && el.value);
      return Number.isFinite(n) ? Math.max(0, Math.min(12, n)) : 0;
    }
    function initTents(){
      const stats = document.getElementById('pkInitStats');
      const showStats = !stats || stats.checked;
      const out = initCandidates().filter(x => selected.init.has(x.id)).map((x, i) => ({
        variant:'init',
        number:i + 1,
        name:x.name,
        init:x.init,
        ac:showStats ? x.ac : '',
        hp:showStats ? x.hp : ''
      }));
      const blanks = initBlankCount();
      for(let i = 0; i < blanks; i++){
        out.push({ variant:'init', number:out.length + 1, name:'', init:'', ac:'', hp:'' });
      }
      return out;
    }
    function npcTents(){
      return npcCandidates().filter(b => selected.npc.has(b.id)).map(b => ({
        name:b.title || 'НПС',
        meta:'НПС',
        note:npcNote(b)
      }));
    }

    return { pcBlocks, initBlankCount, initTents, npcTents };
  }
};
export { PrintKitTents };
